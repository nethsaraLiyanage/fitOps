import { Router } from "express";
import {
  attendanceCsvHandler,
  equipmentCsvHandler,
  membersCsvHandler,
  summaryHandler,
} from "../controllers/reports.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.middleware.js";

export const reportsRouter = Router();

reportsRouter.use(requireAuth);

reportsRouter.get("/summary", summaryHandler);
reportsRouter.get("/export/members.csv", requireRole("Administrator"), membersCsvHandler);
reportsRouter.get("/export/attendance.csv", requireRole("Administrator"), attendanceCsvHandler);
reportsRouter.get("/export/equipment.csv", requireRole("Administrator"), equipmentCsvHandler);
