import { describe, it, expect } from "vitest";
import { parseEvent } from "../../src/events/parser.js";

const valid = {
  id: "evt-001",
  timestamp: "2026-01-01T00:00:00.000Z",
  source: "checkout-api",
  metric: "error_rate",
  value: 7.5,
};

describe("parseEvent", () => {
  it("accepts a well-formed event", () => {
    const r = parseEvent(JSON.stringify(valid));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.event).toEqual(valid);
  });

  it("rejects invalid JSON", () => {
    const r = parseEvent("{not json");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/invalid JSON/);
  });

  it("rejects a missing metric field", () => {
    const { metric, ...missingMetric } = valid;
    expect(parseEvent(JSON.stringify(missingMetric)).ok).toBe(false);
  });

  it("rejects a missing value field", () => {
    const { value, ...missingValue } = valid;
    expect(parseEvent(JSON.stringify(missingValue)).ok).toBe(false);
  });

  it("rejects a missing source field", () => {
    const { source, ...missingSource } = valid;
    expect(parseEvent(JSON.stringify(missingSource)).ok).toBe(false);
  });

  it("rejects a missing timestamp field", () => {
    const { timestamp, ...missingTimestamp } = valid;
    expect(parseEvent(JSON.stringify(missingTimestamp)).ok).toBe(false);
  });

  it("rejects a missing id field", () => {
    const { id, ...missingId } = valid;
    expect(parseEvent(JSON.stringify(missingId)).ok).toBe(false);
  });

  it("rejects a wrong type (value as string)", () => {
    expect(parseEvent(JSON.stringify({ ...valid, value: "high" })).ok).toBe(false);
  });

  it("rejects a wrong type (value as boolean)", () => {
    expect(parseEvent(JSON.stringify({ ...valid, value: true })).ok).toBe(false);
  });

  it("rejects a non-finite value (null)", () => {
    expect(parseEvent(JSON.stringify({ ...valid, value: null })).ok).toBe(false);
  });

  it("rejects an empty source", () => {
    expect(parseEvent(JSON.stringify({ ...valid, source: "" })).ok).toBe(false);
  });

  it("rejects an empty metric", () => {
    expect(parseEvent(JSON.stringify({ ...valid, metric: "" })).ok).toBe(false);
  });

  it("accepts extra fields (they are ignored)", () => {
    const withExtra = { ...valid, extraField: "ignored", anotherExtra: 123 };
    const r = parseEvent(JSON.stringify(withExtra));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.event).toEqual(valid);
      expect((r.event as any).extraField).toBeUndefined();
    }
  });

  it("accepts zero as a valid value", () => {
    const r = parseEvent(JSON.stringify({ ...valid, value: 0 }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.event.value).toBe(0);
  });

  it("accepts negative numbers as valid values", () => {
    const r = parseEvent(JSON.stringify({ ...valid, value: -5.5 }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.event.value).toBe(-5.5);
  });
});
