import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { GYM_TIMEZONE } from "../utils/time.js";

/** Settings the client needs to agree with the server. Mounted at /api/config. */
export const configRouter = Router();

configRouter.use(requireAuth);

// The browser formats "today" and clock times in this zone, so a laptop elsewhere matches the server and CSVs.
configRouter.get("/", (_req, res) => {
  res.json({ timeZone: GYM_TIMEZONE });
});
