import { z } from "zod";
import { DAYS, LEVELS } from "../models/TrainingClass.js";

export const createClassSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(60, "Max 60 characters"),
  discipline: z.string().trim().min(1, "Discipline is required").max(60, "Max 60 characters"),
  coach: z.string().trim().min(1, "Coach is required").max(60, "Max 60 characters"),
  day: z.enum(DAYS),
  // 24-hour HH:MM. Anything looser ("9:00", "abc") broke the overlap check and the time ordering.
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:MM, like 18:30"),
  durationMin: z.coerce.number().int().min(15, "Min 15 minutes").max(240, "Max 240 minutes"),
  level: z.enum(LEVELS),
  capacity: z.coerce.number().int().min(1, "Min 1").max(60, "Max 60"),
  ring: z.string().trim().min(1, "Ring/area is required").max(30, "Max 30 characters"),
});

export type CreateClassInput = z.infer<typeof createClassSchema>;

/** What actually happened in the session: the coach's head count and how many rounds ran. */
export const completeSessionSchema = z.object({
  attended: z.coerce.number().int("Must be a whole number").min(0, "Cannot be negative").max(500, "Too large"),
  rounds: z.coerce.number().int("Must be a whole number").min(0, "Cannot be negative").max(100, "Too large").default(0),
});

export type CompleteSessionInput = z.infer<typeof completeSessionSchema>;
