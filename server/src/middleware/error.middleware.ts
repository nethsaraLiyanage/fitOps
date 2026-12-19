import { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/ApiError.js";

/** Express middleware (body-parser especially) throws errors carrying an HTTP status. */
type StatusCarryingError = { status?: number; statusCode?: number; type?: string };

function describeClientError(err: StatusCarryingError, status: number) {
  if (err.type === "entity.too.large") return { code: "PAYLOAD_TOO_LARGE", message: "Request body is too large." };
  if (err.type === "entity.parse.failed") return { code: "INVALID_JSON", message: "Request body is not valid JSON." };
  return { code: status === 413 ? "PAYLOAD_TOO_LARGE" : "BAD_REQUEST", message: "The request could not be processed." };
}

/**
 * Database errors that are really the client's fault. Without this a malformed id, a schema violation or a
 * unique-index clash (often two requests racing past a check-then-insert) all surfaced as 500s.
 */
function fromDatabaseError(err: unknown): ApiError | null {
  const candidate = (err ?? {}) as {
    name?: string;
    code?: number;
    kind?: string;
    path?: string;
    keyValue?: Record<string, unknown>;
    errors?: Record<string, { message: string }>;
  };

  if (candidate.name === "CastError") {
    // An id that can't exist names nothing, so it's a 404 like any other unknown id.
    return candidate.kind === "ObjectId"
      ? ApiError.notFound("Not found")
      : ApiError.badRequest(`Invalid value for ${candidate.path ?? "a field"}.`);
  }
  if (candidate.name === "ValidationError") {
    const fields = Object.fromEntries(Object.entries(candidate.errors ?? {}).map(([field, e]) => [field, e.message]));
    return ApiError.badRequest("Some fields are invalid.", { fields });
  }
  if (candidate.code === 11000) {
    const fields = Object.keys(candidate.keyValue ?? {});
    return ApiError.conflict(
      fields.length ? `Another record already uses that ${fields.join(", ")}.` : "That record already exists.",
      { fields },
    );
  }
  return null;
}

export function errorMiddleware(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const apiError = err instanceof ApiError ? err : fromDatabaseError(err);
  if (apiError) {
    res.status(apiError.status).json({ error: { message: apiError.message, code: apiError.code, details: apiError.details } });
    return;
  }

  // Keep framework-level client errors in the same shape rather than masking them as 500s.
  const candidate = (err ?? {}) as StatusCarryingError;
  const status = candidate.status ?? candidate.statusCode;

  if (typeof status === "number" && status >= 400 && status < 500) {
    res.status(status).json({ error: describeClientError(candidate, status) });
    return;
  }

  console.error(err);
  res.status(500).json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } });
}
