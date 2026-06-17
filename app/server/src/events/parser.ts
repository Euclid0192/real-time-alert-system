import { z } from "zod";
import type { StreamEvent } from "../../../shared/types.js";

/**
 * Schema for an incoming upstream event. Strict about types so malformed or
 * partial payloads are rejected (and counted) rather than flowing downstream.
 */
export const streamEventSchema = z.object({
  id: z.string().min(1),
  timestamp: z.string().min(1),
  source: z.string().min(1),
  metric: z.string().min(1),
  value: z.number().finite(),
});

export interface ParseOk {
  ok: true;
  event: StreamEvent;
}
export interface ParseErr {
  ok: false;
  error: string;
}

/**
 * Parse a raw SSE `data:` payload (a JSON string) into a validated event.
 * Never throws - returns a discriminated result so the ingest loop can count
 * and skip bad input without crashing.
 */
export function parseEvent(rawData: string): ParseOk | ParseErr {
  let json: unknown;
  try {
    json = JSON.parse(rawData);
  } catch {
    return { ok: false, error: "invalid JSON" };
  }

  const result = streamEventSchema.safeParse(json);
  if (!result.success) {
    return { ok: false, error: result.error.issues.map((i) => i.message).join("; ") };
  }
  return { ok: true, event: result.data };
}
