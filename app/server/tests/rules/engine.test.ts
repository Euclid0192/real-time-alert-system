import { describe, it, expect } from "vitest";
import { compare, ruleMatches, evaluate } from "../../src/rules/engine.js";
import type { Rule, StreamEvent } from "../../../shared/types.js";

const baseRule: Rule = {
  id: "r1",
  name: "high error rate",
  source: "checkout-api",
  metric: "error_rate",
  operator: ">",
  threshold: 5,
  cooldownSeconds: 10,
  enabled: true,
  createdAt: "2026-01-01T00:00:00.000Z",
};

const event = (over: Partial<StreamEvent> = {}): StreamEvent => ({
  id: "evt-1",
  timestamp: "2026-01-01T00:00:00.000Z",
  source: "checkout-api",
  metric: "error_rate",
  value: 7.5,
  ...over,
});

describe("compare", () => {
  it("evaluates every operator", () => {
    expect(compare(7, ">", 5)).toBe(true);
    expect(compare(5, ">", 5)).toBe(false);
    expect(compare(5, ">=", 5)).toBe(true);
    expect(compare(3, "<", 5)).toBe(true);
    expect(compare(5, "<=", 5)).toBe(true);
    expect(compare(5, "==", 5)).toBe(true);
    expect(compare(5, "!=", 5)).toBe(false);
    expect(compare(4, "!=", 5)).toBe(true);
  });
});

describe("ruleMatches", () => {
  it("matches when source, metric and threshold all satisfy", () => {
    expect(ruleMatches(baseRule, event())).toBe(true);
  });

  it("does not match a disabled rule", () => {
    expect(ruleMatches({ ...baseRule, enabled: false }, event())).toBe(false);
  });

  it("does not match a different source", () => {
    expect(ruleMatches(baseRule, event({ source: "payment-worker" }))).toBe(false);
  });

  it("matches any source when rule.source is undefined", () => {
    const anySource = { ...baseRule, source: undefined };
    expect(ruleMatches(anySource, event({ source: "payment-worker", metric: "error_rate" }))).toBe(true);
  });

  it("does not match a different metric", () => {
    expect(ruleMatches(baseRule, event({ metric: "latency_ms" }))).toBe(false);
  });

  it("does not match when threshold not crossed", () => {
    expect(ruleMatches(baseRule, event({ value: 2.1 }))).toBe(false);
  });
});

describe("evaluate", () => {
  it("returns all matching rules", () => {
    const rules: Rule[] = [
      baseRule,
      { ...baseRule, id: "r2", name: "any error", source: undefined },
      { ...baseRule, id: "r3", metric: "latency_ms" }, // wrong metric
      { ...baseRule, id: "r4", enabled: false }, // disabled
    ];
    const matched = evaluate(event(), rules).map((r) => r.id);
    expect(matched).toEqual(["r1", "r2"]);
  });

  it("returns empty when nothing matches", () => {
    expect(evaluate(event({ value: 1 }), [baseRule])).toEqual([]);
  });
});
