import { z } from "zod";

export const attendanceExportQuerySchema = z.object({
  days: z.coerce.number().int("Must be a whole number").min(1, "Must be at least 1").max(365, "Max 365 days").default(90),
});

export type AttendanceExportQuery = z.infer<typeof attendanceExportQuerySchema>;
