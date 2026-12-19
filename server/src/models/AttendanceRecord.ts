import { InferSchemaType, Schema, model } from "mongoose";

const attendanceRecordSchema = new Schema(
  {
    memberId: { type: Schema.Types.ObjectId, ref: "Member", required: true },
    checkIn: { type: Date, required: true },
    checkOut: { type: Date, default: null },
    source: { type: String, enum: ["manual", "biometric"], required: true, default: "manual" },
    /** The device that opened the record; null for a manual check-in. */
    deviceId: { type: Schema.Types.ObjectId, ref: "Device", default: null },
    /**
     * Set when a visit was left open past MAX_VISIT_MS and closed by the system. Its checkOut equals its checkIn
     * and records no real exit time, so durations skip it.
     */
    autoClosed: { type: Boolean, default: false },
  },
  { timestamps: true },
);

attendanceRecordSchema.index({ checkIn: 1 });
attendanceRecordSchema.index({ memberId: 1, checkIn: -1 });
// At most one open visit per member. Two check-ins racing past the "already checked in?" read (a double click,
// or two scanners) can't both land: the second insert fails with a duplicate key.
attendanceRecordSchema.index(
  { memberId: 1 },
  { unique: true, name: "one_open_visit_per_member", partialFilterExpression: { checkOut: { $type: "null" } } },
);

export type AttendanceRecordDoc = InferSchemaType<typeof attendanceRecordSchema>;
export const AttendanceRecord = model("AttendanceRecord", attendanceRecordSchema);
