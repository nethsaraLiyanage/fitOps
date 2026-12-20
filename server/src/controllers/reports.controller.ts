import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import * as reportsService from "../services/reports.service.js";
import { toDayKey } from "../utils/time.js";
import { ApiError } from "../utils/ApiError.js";
import { attendanceExportQuerySchema } from "../schemas/reports.schema.js";

export const summaryHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await reportsService.summary());
});

/** Sends a CSV as a download rather than letting the browser render it inline. */
function sendCsv(res: Response, basename: string, csv: string) {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${basename}-${toDayKey(new Date())}.csv"`);
  res.send(csv);
}

export const membersCsvHandler = asyncHandler(async (_req: Request, res: Response) => {
  sendCsv(res, "fitops-members", await reportsService.membersCsv());
});

/** ?days= picks the window (1–365, default 90). It used to be a fixed, unlabelled 90 days. */
export const attendanceCsvHandler = asyncHandler(async (req: Request, res: Response) => {
  const parsed = attendanceExportQuerySchema.safeParse(req.query);
  if (!parsed.success) throw ApiError.badRequest("Invalid query parameters", parsed.error.flatten());
  sendCsv(res, `fitops-attendance-${parsed.data.days}d`, await reportsService.attendanceCsv(parsed.data.days));
});

export const equipmentCsvHandler = asyncHandler(async (_req: Request, res: Response) => {
  sendCsv(res, "fitops-equipment", await reportsService.equipmentCsv());
});
