import { isValidObjectId } from "mongoose";
import { AttendanceRecord, DevicePunch, Member } from "../models/index.js";
import { PUNCH_OUTCOMES, PUNCH_PROCESSING } from "../models/DevicePunch.js";
import { ApiError } from "../utils/ApiError.js";
import { CheckInInput } from "../schemas/attendance.schema.js";
import { PunchBatchInput } from "../schemas/device.schema.js";
import { GYM_TIMEZONE, daysAgo, startOfToday, startOfTomorrow } from "../utils/time.js";
import { logActivity } from "./activity.service.js";

const toClientRecord = (doc: any) => {
  const member = doc.memberId;
  const populated = member && typeof member === "object" && "name" in member;

  return {
    id: String(doc._id),
    memberId: String(populated ? member._id : member),
    memberName: populated ? member.name : "Unknown member",
    membershipId: populated ? member.membershipId : null,
    checkIn: doc.checkIn.toISOString(),
    checkOut: doc.checkOut ? doc.checkOut.toISOString() : null,
    source: doc.source ?? "manual",
    autoClosed: !!doc.autoClosed,
  };
};

const withMember = (query: any) => query.populate("memberId", "name membershipId");

/**
 * No real visit lasts longer than this. A visit still open after it was abandoned (the member left without a
 * check-out), and is closed by the system rather than left blocking the member's next check-in forever.
 */
export const MAX_VISIT_MS = 6 * 60 * 60 * 1000;

const isDuplicateKey = (error: unknown) => (error as { code?: number }).code === 11000;

/** Closes a member's visits that were left open longer than MAX_VISIT_MS before `now`. */
async function closeAbandonedVisits(memberId: unknown, now: Date) {
  const cutoff = new Date(now.getTime() - MAX_VISIT_MS);
  await AttendanceRecord.updateMany({ memberId, checkOut: null, checkIn: { $lt: cutoff } }, [
    { $set: { checkOut: "$checkIn", autoClosed: true } },
  ]);
}

/**
 * Today's visits, plus any still in progress from before midnight, so a member who arrived at 23:30 still shows
 * as in the gym (and can be checked out) after the date rolls over.
 */
export async function listToday() {
  const now = new Date();
  const records = await withMember(
    AttendanceRecord.find({
      $or: [
        { checkIn: { $gte: startOfToday(), $lt: startOfTomorrow() } },
        { checkOut: null, checkIn: { $gte: new Date(now.getTime() - MAX_VISIT_MS) } },
      ],
    }).sort({ checkIn: -1 }),
  );
  return records.map(toClientRecord);
}

export async function checkIn(input: CheckInInput, actorId?: string) {
  const member = await Member.findById(input.memberId);
  if (!member) throw ApiError.notFound("Member not found");
  if (member.status === "expired" && !input.override) {
    // The front desk decides: the UI asks for confirmation and resends with override.
    throw new ApiError(409, "MEMBERSHIP_EXPIRED", `${member.name}'s membership has expired.`);
  }

  const now = new Date();
  // A forgotten check-out from hours ago shouldn't lock the member out.
  await closeAbandonedVisits(member._id, now);

  let record;
  try {
    record = await AttendanceRecord.create({ memberId: member._id, checkIn: now, checkOut: null });
  } catch (error) {
    // The one-open-visit index: either a visit in progress, or a concurrent check-in that won the race.
    if (isDuplicateKey(error)) throw ApiError.conflict(`${member.name} is already checked in.`);
    throw error;
  }
  await logActivity("attendance.checked_in", `${member.name} checked in`, actorId);

  await record.populate("memberId", "name membershipId");
  return toClientRecord(record);
}

export async function checkOut(id: string, actorId?: string) {
  if (!isValidObjectId(id)) throw ApiError.notFound("Attendance record not found");

  // Conditional on still being open, so two check-outs can't both succeed and overwrite each other's time.
  const record = await AttendanceRecord.findOneAndUpdate({ _id: id, checkOut: null }, { checkOut: new Date() }, { new: true });
  if (!record) {
    if (await AttendanceRecord.exists({ _id: id })) throw ApiError.conflict("This member has already checked out.");
    throw ApiError.notFound("Attendance record not found");
  }

  await record.populate("memberId", "name membershipId");
  const client = toClientRecord(record);
  await logActivity("attendance.checked_out", `${client.memberName} checked out`, actorId);
  return client;
}

/** Two punches this close together are one press repeated, not an exit followed by a re-entry. */
export const REPEAT_PUNCH_WINDOW_MS = 2 * 60 * 1000;

/** Device clocks drift; a punch further ahead of the server than this means a misconfigured clock, not a visit. */
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

/** Older than this is a reset device clock or a replayed dump, not a backlog worth turning into visits. */
const MAX_PUNCH_AGE_MS = 90 * 24 * 60 * 60 * 1000;

type PunchOutcome = (typeof PUNCH_OUTCOMES)[number];
type Punch = PunchBatchInput["punches"][number];

export type PunchResult = {
  biometricId: string;
  punchedAt: string;
  /** "duplicate" means this exact punch was already processed — safe for the bridge to drop. */
  outcome: PunchOutcome | "duplicate";
  memberName?: string;
  /** Present for matched members, so the bridge (or a display beside it) can flag an expired membership. */
  membershipStatus?: string;
};

/**
 * Fingerprint devices report a bare "punch" with no notion of in or out, so the
 * direction is inferred: a punch while the member has a visit open (started within
 * MAX_VISIT_MS, so a 23:50 → 00:10 visit closes normally) closes it, any other punch
 * opens a new one. A punch within the repeat window
 * of an existing check-in or check-out is a double press and changes nothing,
 * which also makes re-applying the same punch harmless.
 */
async function applyPunch(punch: Punch, deviceId: string) {
  const age = Date.now() - punch.punchedAt.getTime();
  if (age < -MAX_CLOCK_SKEW_MS || age > MAX_PUNCH_AGE_MS) {
    return { outcome: "invalid_time" as const, member: null, record: null };
  }

  const member = await Member.findOne({ biometricId: punch.biometricId });
  if (!member) return { outcome: "unknown_member" as const, member: null, record: null };

  const at = punch.punchedAt.getTime();
  await closeAbandonedVisits(member._id, punch.punchedAt);

  // Every visit this punch could belong to: one that started up to MAX_VISIT_MS earlier, or a double press just after.
  const visits = await AttendanceRecord.find({
    memberId: member._id,
    checkIn: { $gte: new Date(at - MAX_VISIT_MS), $lt: new Date(at + REPEAT_PUNCH_WINDOW_MS) },
  }).sort({ checkIn: 1 });

  const near = (date: Date | null | undefined) => !!date && Math.abs(date.getTime() - at) < REPEAT_PUNCH_WINDOW_MS;
  if (visits.some((v) => near(v.checkIn) || near(v.checkOut))) {
    return { outcome: "repeat" as const, member, record: null };
  }

  const latest = visits.filter((v) => v.checkIn.getTime() <= at).at(-1);

  if (latest && !latest.checkOut) {
    // Conditional, so a punch on a second scanner racing this one can't close the same visit twice.
    const closed = await AttendanceRecord.findOneAndUpdate(
      { _id: latest._id, checkOut: null },
      { checkOut: punch.punchedAt },
      { new: true },
    );
    if (!closed) return { outcome: "repeat" as const, member, record: null };
    await logActivity("attendance.checked_out", `${member.name} checked out (fingerprint)`, null, punch.punchedAt);
    return { outcome: "checked_out" as const, member, record: closed };
  }

  // Falls inside a visit that already has both ends — neither an entry nor an exit.
  if (latest?.checkOut && latest.checkOut.getTime() > at) {
    return { outcome: "repeat" as const, member, record: null };
  }

  let record;
  try {
    record = await AttendanceRecord.create({
      memberId: member._id,
      checkIn: punch.punchedAt,
      checkOut: null,
      source: "biometric",
      deviceId,
    });
  } catch (error) {
    // Another scanner (or a manual check-in) opened a visit for this member a moment ago.
    if (isDuplicateKey(error)) return { outcome: "repeat" as const, member, record: null };
    throw error;
  }
  await logActivity("attendance.checked_in", `${member.name} checked in (fingerprint)`, null, punch.punchedAt);
  return { outcome: "checked_in" as const, member, record };
}

async function recordPunch(punch: Punch, deviceId: string): Promise<PunchResult> {
  const base = { biometricId: punch.biometricId, punchedAt: punch.punchedAt.toISOString() };
  const eventId = `${deviceId}:${punch.biometricId}:${base.punchedAt}`;

  // Claim the punch before applying it. Checking for the row and inserting it afterwards left a gap in which a
  // bridge retrying the same batch could apply the punch twice; the unique eventId makes the claim atomic.
  let claim;
  try {
    claim = await DevicePunch.create({
      eventId,
      deviceId,
      biometricId: punch.biometricId,
      punchedAt: punch.punchedAt,
      outcome: PUNCH_PROCESSING,
    });
  } catch (error) {
    if (isDuplicateKey(error)) return { ...base, outcome: "duplicate" };
    throw error;
  }

  let applied;
  try {
    applied = await applyPunch(punch, deviceId);
  } catch (error) {
    // Release the claim so the bridge's retry can process the punch.
    await DevicePunch.deleteOne({ _id: claim._id });
    throw error;
  }
  const { outcome, member, record } = applied;

  await DevicePunch.updateOne(
    { _id: claim._id },
    { outcome, memberId: member?._id ?? null, attendanceRecordId: record?._id ?? null },
  );

  return member ? { ...base, outcome, memberName: member.name, membershipStatus: member.status } : { ...base, outcome };
}

/** How far back linking a fingerprint reaches to apply that finger's earlier, unmatched punches. */
const UNMATCHED_REPLAY_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Applies the punches a biometric ID made before it was linked to a member. They were recorded as
 * unknown_member and would otherwise sit in the unmatched queue forever with the visits never counted.
 * Returns how many were applied.
 */
export async function replayUnmatchedPunches(biometricId: string): Promise<number> {
  const pending = await DevicePunch.find({
    biometricId,
    outcome: "unknown_member",
    punchedAt: { $gte: new Date(Date.now() - UNMATCHED_REPLAY_MS) },
  }).sort({ punchedAt: 1 });

  let applied = 0;
  for (const stored of pending) {
    // Claim it, so a second link request racing this one can't apply it too.
    const claimed = await DevicePunch.findOneAndUpdate(
      { _id: stored._id, outcome: "unknown_member" },
      { outcome: PUNCH_PROCESSING },
    );
    if (!claimed) continue;

    try {
      const { outcome, member, record } = await applyPunch(
        { biometricId, punchedAt: stored.punchedAt },
        String(stored.deviceId),
      );
      await DevicePunch.updateOne(
        { _id: stored._id },
        { outcome, memberId: member?._id ?? null, attendanceRecordId: record?._id ?? null },
      );
      if (outcome === "checked_in" || outcome === "checked_out") applied++;
    } catch (error) {
      await DevicePunch.updateOne({ _id: stored._id }, { outcome: "unknown_member" });
      throw error;
    }
  }
  return applied;
}

/**
 * Applies a batch of device punches. They're processed oldest first — a bridge
 * flushing a backlog may send them in any order, and in/out inference depends on
 * sequence — but results come back in the order they were sent.
 */
export async function recordPunches(input: PunchBatchInput, deviceId: string): Promise<PunchResult[]> {
  const order = input.punches
    .map((punch, index) => ({ punch, index }))
    .sort((a, b) => a.punch.punchedAt.getTime() - b.punch.punchedAt.getTime());

  const results: PunchResult[] = new Array(input.punches.length);
  for (const { punch, index } of order) {
    results[index] = await recordPunch(punch, deviceId);
  }
  return results;
}

export type HeatmapCell = { weekday: number; hour: number; count: number };

/** Check-in counts bucketed by weekday × hour over the last `days` days. Only non-empty buckets are returned. */
export async function heatmap(days: number): Promise<HeatmapCell[]> {
  const since = daysAgo(days - 1);

  const rows = await AttendanceRecord.aggregate([
    { $match: { checkIn: { $gte: since } } },
    {
      $group: {
        _id: {
          weekday: { $dayOfWeek: { date: "$checkIn", timezone: GYM_TIMEZONE } },
          hour: { $hour: { date: "$checkIn", timezone: GYM_TIMEZONE } },
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { "_id.hour": 1, "_id.weekday": 1 } },
  ]);

  // Mongo's $dayOfWeek is 1=Sunday..7=Saturday; the UI grid is Monday-first 0..6.
  return rows.map((row) => ({
    weekday: (row._id.weekday + 5) % 7,
    hour: row._id.hour,
    count: row.count,
  }));
}
