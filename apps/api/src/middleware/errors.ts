import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export const handleError: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  next,
) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  if (error instanceof ZodError) {
    response.status(400).json({
      error: {
        code: "INVALID_REQUEST",
        message: "Provjerite poslane podatke.",
        details: error.issues.map((issue) => ({
          field: issue.path.join("."),
          code: issue.code,
        })),
      },
    });
    return;
  }
  if (error instanceof ApiError) {
    response.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
    });
    return;
  }
  if (
    error instanceof SyntaxError &&
    "type" in error &&
    error.type === "entity.parse.failed"
  ) {
    response.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "Tijelo zahtjeva nije valjani JSON.",
      },
    });
    return;
  }
  if (
    error instanceof Error &&
    "type" in error &&
    error.type === "entity.too.large"
  ) {
    response.status(413).json({
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "Tijelo zahtjeva je preveliko.",
      },
    });
    return;
  }

  console.error(error);
  response.status(500).json({
    error: {
      code: "SERVER_ERROR",
      message: "Došlo je do pogreške na poslužitelju.",
    },
  });
};
