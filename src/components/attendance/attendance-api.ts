import { apiFetch } from "@/lib/api-client";
import { AttendanceRecord, HeatmapCell } from "./attendance-data";

export function fetchTodayAttendance() {
  return apiFetch<AttendanceRecord[]>("/attendance/today");
}

export function fetchAttendanceHeatmap() {
  return apiFetch<HeatmapCell[]>("/attendance/heatmap");
}

/** `override` confirms checking in a member whose membership has expired (the server answers 409 otherwise). */
export function checkInRequest(memberId: string, override = false) {
  return apiFetch<AttendanceRecord>("/attendance/check-in", {
    method: "POST",
    body: override ? { memberId, override } : { memberId },
  });
}

export function checkOutRequest(id: string) {
  return apiFetch<AttendanceRecord>(`/attendance/${id}/check-out`, { method: "PATCH" });
}
