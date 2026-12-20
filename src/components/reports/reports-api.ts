import { apiFetch, downloadFile } from "@/lib/api-client";
import { ExportKind, ReportsSummary, exportFilename } from "./reports-data";

export function fetchReportsSummary() {
  return apiFetch<ReportsSummary>("/reports/summary");
}

/** The attendance export covers this many days; the button says so. */
export const ATTENDANCE_EXPORT_DAYS = 90;

export function downloadReport(kind: ExportKind) {
  const query = kind === "attendance" ? `?days=${ATTENDANCE_EXPORT_DAYS}` : "";
  return downloadFile(`/reports/export/${kind}.csv${query}`, exportFilename(kind));
}
