import { NextResponse } from "next/server";
import { isAppError } from "./errors";

export const fail = (status: number, error: string, message: string) =>
  NextResponse.json({ error, message }, { status });

/** Turn any thrown value into the standard error shape. */
export function toErrorResponse(e: unknown) {
  if (isAppError(e)) return fail(e.status, e.code, e.message);
  const message = e instanceof Error ? e.message : "Unexpected error";
  console.error("[api]", e);
  return fail(500, "internal_error", message);
}

export function badRequest(message: string) {
  return fail(400, "validation", message);
}
