import { ClassSession, TrainingClass } from "../models/index.js";
import { ApiError } from "../utils/ApiError.js";
import { CompleteSessionInput, CreateClassInput } from "../schemas/class.schema.js";
import { toDayKey } from "../utils/time.js";
import { DAYS } from "../models/TrainingClass.js";
import { logActivity } from "./activity.service.js";

const toClientClass = (doc: any) => ({
  id: String(doc._id),
  title: doc.title,
  discipline: doc.discipline,
  coach: doc.coach,
  day: doc.day,
  startTime: doc.startTime,
  durationMin: doc.durationMin,
  level: doc.level,
  capacity: doc.capacity,
  ring: doc.ring,
  booked: doc.booked,
});

const toClientSession = (doc: any) => ({
  id: String(doc._id),
  classId: doc.classId ? String(doc.classId) : null,
  date: doc.date,
  title: doc.title,
  discipline: doc.discipline,
  coach: doc.coach,
  attended: doc.attended,
  capacity: doc.capacity,
  rounds: doc.rounds,
  status: doc.status,
});

function toMinutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** DAYS starts on Monday, getDay() starts on Sunday. */
const todayKey = (from = new Date()) => DAYS[(from.getDay() + 6) % 7];

const dayIndex = (day: string) => DAYS.indexOf(day as (typeof DAYS)[number]);

/** Monday first, then by start time. Sorting on the day name in Mongo gave Fri, Mon, Sat, Sun, Thu… */
export async function listClasses() {
  const classes = await TrainingClass.find();
  classes.sort((a, b) => dayIndex(a.day) - dayIndex(b.day) || a.startTime.localeCompare(b.startTime));
  return classes.map(toClientClass);
}

/**
 * Makes sure every class that recurs today has today's session. Sessions used to be created only when a class
 * was added on its own weekday, so a recurring class never got a session after its first week.
 */
async function ensureTodaysSessions(now = new Date()) {
  const date = toDayKey(now);
  const recurring = await TrainingClass.find({ day: todayKey(now) });
  if (recurring.length === 0) return;

  try {
    await ClassSession.bulkWrite(
      recurring.map((c) => ({
        updateOne: {
          filter: { classId: c._id, date },
          update: {
            $setOnInsert: {
              classId: c._id,
              date,
              title: c.title,
              discipline: c.discipline,
              coach: c.coach,
              attended: 0,
              capacity: c.capacity,
              rounds: 0,
              status: "Scheduled",
            },
          },
          upsert: true,
        },
      })),
      { ordered: false },
    );
  } catch (error) {
    // Two requests generating the same session at once: the unique index kept one, which is all we need.
    if ((error as { code?: number }).code !== 11000) throw error;
  }
}

export async function listSessions() {
  await ensureTodaysSessions();
  const sessions = await ClassSession.find().sort({ date: -1 });
  return sessions.map(toClientSession);
}

export async function createClass(input: CreateClassInput, actorId?: string) {
  const sameDay = await TrainingClass.find({ day: input.day });
  const conflict = sameDay.find(
    (c) =>
      c.ring.toLowerCase() === input.ring.toLowerCase() &&
      toMinutes(input.startTime) < toMinutes(c.startTime) + c.durationMin &&
      toMinutes(c.startTime) < toMinutes(input.startTime) + input.durationMin,
  );
  if (conflict) throw ApiError.conflict("This time slot overlaps an existing class in the same ring.", toClientClass(conflict));

  const created = await TrainingClass.create({ ...input, booked: 0 });

  await logActivity(
    "classes.class_scheduled",
    `${created.title} (${created.discipline}) scheduled on ${created.day} at ${created.startTime}`,
    actorId,
  );

  return toClientClass(created);
}

/** Records what happened. The head count comes from the request; it used to be filled in as 80% of capacity. */
export async function completeSession(id: string, input: CompleteSessionInput, actorId?: string) {
  const session = await ClassSession.findById(id);
  if (!session) throw ApiError.notFound("Session not found");
  if (session.status !== "Scheduled") throw ApiError.conflict(`This session is already ${session.status.toLowerCase()}.`);

  session.status = "Completed";
  session.attended = input.attended;
  session.rounds = input.rounds;
  await session.save();
  await logActivity("classes.session_completed", `${session.title} session completed (${session.attended} attended)`, actorId);

  return toClientSession(session);
}
