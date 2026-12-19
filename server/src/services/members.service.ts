import { isValidObjectId } from "mongoose";
import { nextSequence } from "../models/Counter.js";
import { Member } from "../models/index.js";
import { ApiError } from "../utils/ApiError.js";
import { CreateMemberInput, UpdateBiometricIdInput, UpdatePaymentInput } from "../schemas/member.schema.js";
import { PLAN_FEES, currentPeriod, feeFor, todayISO } from "./planFees.service.js";
import { logActivity } from "./activity.service.js";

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

/**
 * Manual payment edit. A period with no record yet (an untouched month in the
 * three-month history) gets one created on the fly. Changing the status drops
 * the verification, so an edited payment has to be verified again.
 */
export async function updatePayment(memberId: string, period: string, patch: UpdatePaymentInput, actorId?: string) {
  const member = await Member.findById(memberId);
  if (!member) throw ApiError.notFound("Member not found");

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

  await member.save();

  const detail = updated.verified !== base.verified && updated.status === base.status
    ? `${updated.verified ? "verified" : "unverified"}`
    : `marked ${updated.status}`;
  await logActivity("payment.updated", `${member.name}'s ${period} payment ${detail}`, actorId);

  return toClientMember(member);
}

/** Links (or with null, unlinks) the member to the user number their finger is enrolled under on the device. */
export async function setBiometricId(memberId: string, input: UpdateBiometricIdInput) {
  const member = isValidObjectId(memberId) ? await Member.findById(memberId) : null;
  if (!member) throw ApiError.notFound("Member not found");

  if (input.biometricId !== null) {
    const holder = await Member.findOne({ biometricId: input.biometricId, _id: { $ne: member._id } });
    if (holder) throw ApiError.conflict(`Biometric ID ${input.biometricId} is already linked to ${holder.name}.`);
    member.biometricId = input.biometricId;
  } else {
    member.biometricId = undefined;
  }

  await member.save();
  return toClientMember(member);
}

export function getPlanFeesTable() {
  return PLAN_FEES;
}
