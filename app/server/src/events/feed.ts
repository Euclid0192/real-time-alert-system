import type { DatabaseSync } from "node:sqlite";
import type { StreamEvent } from "../../../shared/types.js";

type Subscriber = (event: StreamEvent) => void;

/**
 * Persists every received event to SQLite and broadcasts it live to the UI.
 * All events are stored; `recent()` returns the most recent `limit` to seed a
 * newly opened UI - everything after that arrives over the live SSE subscription.
 */
export class EventFeed {
  private readonly subscribers = new Set<Subscriber>();

  constructor(
    private readonly db: DatabaseSync,
    private readonly limit: number,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  /** Most recent events, newest first. */
  recent(): StreamEvent[] {
    return this.db
      .prepare("SELECT id, source, metric, value, timestamp FROM events ORDER BY seq DESC LIMIT ?")
      .all(this.limit) as unknown as StreamEvent[];
  }

  /** Persist an event and broadcast it to live subscribers. */
  publish(event: StreamEvent): void {
    this.db
      .prepare("INSERT INTO events (id, source, metric, value, timestamp, receivedAt) VALUES (?, ?, ?, ?, ?, ?)")
      .run(event.id, event.source, event.metric, event.value, event.timestamp, this.now());

    for (const sub of this.subscribers) {
      try {
        sub(event);
      } catch (err) {
        console.warn("[events] subscriber threw:", err);
      }
    }
  }

  /** Register a live-event listener; returns an unsubscribe function. */
  subscribe(fn: Subscriber): () => void {
    this.subscribers.add(fn);
    return () => this.subscribers.delete(fn);
  }

  /** Get total count of all events in the database. */
  count(): number {
    const row = this.db.prepare("SELECT COUNT(*) as count FROM events").get() as { count: number };
    return row.count;
  }
}
