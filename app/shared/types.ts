// Types shared between the server and the web frontend.
// Type-only — erased at build time, so a relative import works from both sides.

/** A raw event received from the upstream SSE stream. */
export interface StreamEvent {
  id: string;
  timestamp: string; // ISO 8601
  source: string;
  metric: string;
  value: number;
}

/** Comparison operators a rule can use against an event's numeric value. */
export type Operator = ">" | ">=" | "<" | "<=" | "==" | "!=";

export const OPERATORS: Operator[] = [">", ">=", "<", "<=", "==", "!="];

/** A configured alert rule. */
export interface Rule {
  id: string;
  name: string;
  /** Optional: when omitted, the rule matches events from any source. */
  source?: string;
  metric: string;
  operator: Operator;
  threshold: number;
  /** Suppress repeat alerts for the same rule+source within this many seconds. */
  cooldownSeconds: number;
  enabled: boolean;
  createdAt: string; // ISO 8601
}

/** Fields accepted when creating a rule (server assigns id/createdAt/enabled). */
export interface CreateRuleInput {
  name: string;
  source?: string;
  metric: string;
  operator: Operator;
  threshold: number;
  cooldownSeconds: number;
}

/** Fields accepted when updating a rule (all optional). */
export interface UpdateRuleInput {
  name?: string;
  source?: string;
  metric?: string;
  operator?: Operator;
  threshold?: number;
  cooldownSeconds?: number;
  enabled?: boolean;
}

/**
 * An alert produced when an event matched a rule and passed the cooldown gate.
 * Fields are flattened to the reportable shape: rule name, source, metric, the
 * actual value, the threshold condition that fired, the event's timestamp, and
 * the time the alert was triggered. `id`/`ruleId` are internal (keys + linkage).
 */
export interface Alert {
  id: string;
  ruleId: string;
  ruleName: string;
  source: string;
  metric: string;
  value: number; // actual value from the event
  operator: Operator; // together with `threshold`, the condition that fired
  threshold: number;
  eventTimestamp: string; // ISO 8601 — when the event occurred
  triggeredAt: string; // ISO 8601 — when the alert was raised
}

/** Upstream connection lifecycle states reported by the ingest client. */
export type ConnectionState = "connecting" | "connected" | "disconnected";

/** System status surfaced to the UI. */
export interface SystemStatus {
  upstreamUrl: string;
  connection: ConnectionState;
  eventsProcessed: number;
  badEventCount: number;
  alertsTriggered: number;
  lastEventAt: string | null;
}
