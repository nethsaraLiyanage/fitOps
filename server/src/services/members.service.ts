import { isValidObjectId } from "mongoose";
import { nextSequence } from "../models/Counter.js";
import { Member } from "../models/index.js";
import { ApiError } from "../utils/ApiError.js";
import {
  CreateMemberInput,
  UpdateBiometricIdInput,
  UpdateMemberInput,
  UpdateMemberStatusInput,
  UpdatePaymentInput,
} from "../schemas/member.schema.js";
import { PLAN_FEES, currentPeriod, feeFor, todayISO } from "./planFees.service.js";
import { logActivity } from "./activity.service.js";
import { replayUnmatchedPunches } from "./attendance.service.js";

const toClientMember = (doc: any) => ({
  id: String(doc._id),
  membershipId: doc.membershipId,
  name: doc.name,
  nic: doc.nic,
  email: doc.email,
  phone: doc.phone,
  status: doc.status,
  joined: doc.joined,
  plan: doc.plan,
  paymentMethod: doc.paymentMethod,
  biometricId: doc.biometricId ?? null,
  payments: doc.payments.map((p: any) => ({
    period: p.period,
    amount: p.amount,
    status: p.status,
    verified: p.verified,
    paidOn: p.paidOn,
  })),
});

/** Search text is matched literally, so "(" or "a+" can't break or slow the regex. */
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function listMembers(search?: string) {
  const pattern = search ? escapeRegex(search) : "";
  const query = pattern
    ? {
        $or: [
          { name: { $regex: pattern, $options: "i" } },
          { email: { $regex: pattern, $options: "i" } },
          { nic: { $regex: pattern, $options: "i" } },
          { membershipId: { $regex: pattern, $options: "i" } },
        ],
      }
    : {};

  const members = await Member.find(query).sort({ createdAt: -1 });
  return members.map(toClientMember);
}

export async function createMember(input: CreateMemberInput, actorId?: string) {
  const seq = await nextSequence("member");
  const membershipId = `GYM-${String(seq).padStart(4, "0")}`;

  const firstPayment = {
    period: currentPeriod(input.paymentMethod),
    amount: feeFor(input.plan, input.paymentMethod),
    status: "pending" as const,
    verified: false,
    paidOn: null,
  };

  const member = await Member.create({ ...input, membershipId, payments: [firstPayment] });
  await logActivity("member.joined", `${member.name} joined as a new member`, actorId);
  return toClientMember(member);
}

const findMember = async (memberId: string) => {
  const member = isValidObjectId(memberId) ? await Member.findById(memberId) : null;
  if (!member) throw ApiError.notFound("Member not found");
  return member;
};

export async function updateMember(memberId: string, input: UpdateMemberInput, actorId?: string) {
  const member = await findMember(memberId);
  member.set(input);
  await member.save(); // a NIC or email clash surfaces as a 409 from the unique index
  await logActivity("member.updated", `${member.name}'s details updated`, actorId);
  return toClientMember(member);
}

/** Suspends (expired) or reactivates (active) a membership by hand. */
export async function setMemberStatus(memberId: string, input: UpdateMemberStatusInput, actorId?: string) {
  const member = await findMember(memberId);
  if (member.status !== input.status) {
    member.status = input.status;
    await member.save();
    await logActivity(
      "member.status_changed",
      `${member.name}'s membership ${input.status === "active" ? "reactivated" : "suspended"}`,
      actorId,
    );
  }
  return toClientMember(member);
}

/** "2026-07" for a monthly member, "2026" for an annual one — anything else would create a junk payment row. */
const isPeriodFor = (method: string, period: string) =>
  method === "Monthly" ? /^\d{4}-(0[1-9]|1[0-2])$/.test(period) : /^\d{4}$/.test(period);

/**
 * Manual payment edit. A period with no record yet (an untouched month in the
 * three-month history) gets one created on the fly. Changing the status drops
 * the verification, so an edited payment has to be verified again.
 */
export async function updatePayment(memberId: string, period: string, patch: UpdatePaymentInput, actorId?: string) {
  const member = await findMember(memberId);
  if (!isPeriodFor(member.paymentMethod, period)) {
    throw ApiError.badRequest(
      member.paymentMethod === "Monthly" ? "Period must be a month, like 2026-07." : "Period must be a year, like 2026.",
    );
  }

  const existing = member.payments.find((p) => p.period === period);
  const base = existing
    ? { period: existing.period, amount: existing.amount, status: existing.status, verified: existing.verified, paidOn: existing.paidOn }
    : { period, amount: feeFor(member.plan, member.paymentMethod), status: "pending" as const, verified: false, paidOn: null as string | null };

  const updated = { ...base, ...patch };

  if (patch.status && patch.status !== base.status) {
    updated.verified = false;
    updated.paidOn = patch.status === "paid" ? (base.paidOn ?? todayISO()) : null;
  }

  if (existing) {
    existing.period = updated.period;
    existing.amount = updated.amount;
    existing.status = updated.status;
    existing.verified = updated.verified;
    existing.paidOn = updated.paidOn;
  } else {
    member.payments.push(updated);
  }

  // The current period decides whether the membership is in good standing: an overdue bill lapses it and
  // settling the bill restores it. Older periods don't, so correcting history can't flip today's status.
  const statusBefore = member.status;
  if (period === currentPeriod(member.paymentMethod) && patch.status) {
    if (updated.status === "overdue") member.status = "expired";
    if (updated.status === "paid") member.status = "active";
  }

  await member.save();

  const detail = updated.verified !== base.verified && updated.status === base.status
    ? `${updated.verified ? "verified" : "unverified"}`
    : `marked ${updated.status}`;
  await logActivity("payment.updated", `${member.name}'s ${period} payment ${detail}`, actorId);
  if (member.status !== statusBefore) {
    await logActivity(
      "member.status_changed",
      `${member.name}'s membership ${member.status === "active" ? "reactivated" : "lapsed"} (${period} ${updated.status})`,
      actorId,
    );
  }

  return toClientMember(member);
}

/** Links (or with null, unlinks) the member to the user number their finger is enrolled under on the device. */
export async function setBiometricId(memberId: string, input: UpdateBiometricIdInput, actorId?: string) {
  const member = await findMember(memberId);

  if (input.biometricId !== null) {
    const holder = await Member.findOne({ biometricId: input.biometricId, _id: { $ne: member._id } });
    if (holder) throw ApiError.conflict(`Biometric ID ${input.biometricId} is already linked to ${holder.name}.`);
    member.biometricId = input.biometricId;
  } else {
    member.biometricId = undefined;
  }

  await member.save();

  if (input.biometricId !== null) {
    const replayed = await replayUnmatchedPunches(input.biometricId);
    await logActivity(
      "member.biometric_linked",
      `${member.name} linked to fingerprint ID ${input.biometricId}${replayed ? ` (${replayed} earlier scan${replayed === 1 ? "" : "s"} applied)` : ""}`,
      actorId,
    );
  } else {
    await logActivity("member.biometric_linked", `${member.name}'s fingerprint unlinked`, actorId);
  }
  return toClientMember(member);
}

export function getPlanFeesTable() {
  return PLAN_FEES;
}
