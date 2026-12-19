import { NextFunction, Request, Response } from "express";
import { isValidObjectId } from "mongoose";
import { User } from "../models/index.js";
import { ApiError } from "../utils/ApiError.js";
import { verifyToken } from "../services/token.service.js";

export type AuthenticatedRequest = Request & { userId: string; userRole: string };

/**
 * Verifies the bearer token, then checks the account still exists and the password hasn't changed since the
 * token was issued (its tokenVersion still matches). The role comes from the database, not the token, so a demotion takes effect immediately.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    next(ApiError.unauthorized("Missing bearer token"));
    return;
  }

  let payload: ReturnType<typeof verifyToken>;
  try {
    payload = verifyToken(header.slice("Bearer ".length));
  } catch {
    next(ApiError.unauthorized("Invalid or expired token"));
    return;
  }

  try {
    const user = isValidObjectId(payload.sub) ? await User.findById(payload.sub, { role: 1, tokenVersion: 1 }).lean() : null;
    if (!user) {
      next(ApiError.unauthorized("Account no longer exists"));
      return;
    }
    if ((payload.ver ?? 0) !== (user.tokenVersion ?? 0)) {
      next(ApiError.unauthorized("Session ended because the password was changed"));
      return;
    }

    (req as AuthenticatedRequest).userId = payload.sub;
    (req as AuthenticatedRequest).userRole = user.role;
    next();
  } catch (err) {
    next(err);
  }
}

/** Run after requireAuth. Restricts a route to the given user roles. */
export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!roles.includes((req as AuthenticatedRequest).userRole)) {
      next(ApiError.forbidden("You don't have permission to do this"));
      return;
    }
    next();
  };
}
