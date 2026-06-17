import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { Alert, Operator, Rule, StreamEvent } from "../../../shared/types.js";

type Subscriber = (alert: Alert) => void;

interface AlertRow {
  id: string;
  ruleId: string;
  ruleName: string;
  source: string;
  metric: string;
  value: number;
  operator: string;
  threshold: number;
  eventTimestamp: string;
  triggeredAt: string;
}

function toAlert(row: AlertRow): Alert {
  return { ...row, operator: row.operator as Operator };
}

/**
 * Builds alerts, persists them to SQLite, and broadcasts each new alert to live
 * subscribers (the browser SSE connections). All alerts are stored; `history()`
 * returns the most recent `historyLimit` for the UI.
 */
export class AlertService {
  private readonly subscribers = new Set<Subscriber>();

  constructor(
    private readonly db: DatabaseSync,
    private readonly historyLimit: number,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  history(): Alert[] {
    const rows = this.db
      .prepare("SELECT * FROM alerts ORDER BY triggeredAt DESC, rowid DESC LIMIT ?")
      .all(this.historyLimit) as unknown as AlertRow[];
    return rows.map(toAlert);
  }

  /** Create, persist, and broadcast an alert for a matched rule + event. */
  fire(rule: Rule, event: StreamEvent): Alert {
    const alert: Alert = {
      id: randomUUID(),
      ruleId: rule.id,
      ruleName: rule.name,
      source: event.source,
      metric: event.metric,
      value: event.value,
      operator: rule.operator,
      threshold: rule.threshold,
      eventTimestamp: event.timestamp,
      triggeredAt: this.now(),
    };

    this.db
      .prepare(
        `INSERT INTO alerts (id, ruleId, ruleName, source, metric, value, operator, threshold, eventTimestamp, triggeredAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        alert.id,
        alert.ruleId,
        alert.ruleName,
        alert.source,
        alert.metric,
        alert.value,
        alert.operator,
        alert.threshold,
        alert.eventTimestamp,
        alert.triggeredAt,
      );

    for (const sub of this.subscribers) {
      try {
        sub(alert);
      } catch (err) {
        console.warn("[alerts] subscriber threw:", err);
      }
    }
    return alert;
  }

  /** Register a live-alert listener; returns an unsubscribe function. */
  subscribe(fn: Subscriber): () => void {
    this.subscribers.add(fn);
    return () => this.subscribers.delete(fn);
  }

  /** Get total count of all alerts in the database. */
  count(): number {
    const row = this.db.prepare("SELECT COUNT(*) as count FROM alerts").get() as { count: number };
    return row.count;
  }
}
