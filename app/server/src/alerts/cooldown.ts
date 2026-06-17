/**
 * Deduplication via a per-rule cooldown window.
 *
 * Keyed by `ruleId + source` so a source-agnostic rule (no source set) still
 * dedups independently per distinct event source. Cooldown state is derived from
 * the alerts table (persistent) rather than in-memory.
 */
import type { DatabaseSync } from "node:sqlite";

export class CooldownTracker {
  constructor(private readonly db: DatabaseSync) {}

  /**
   * Returns true if an alert for (ruleId, source) may fire now.
   * Queries the alerts table for the most recent matching alert to determine
   * if the cooldown period has elapsed.
   * `now` is injectable for testing.
   */
  shouldFire(ruleId: string, source: string, cooldownSeconds: number, now: number = Date.now()): boolean {
    if (cooldownSeconds <= 0) {
      return true;
    }

    const row = this.db
      .prepare("SELECT triggeredAt FROM alerts WHERE ruleId = ? AND source = ? ORDER BY triggeredAt DESC LIMIT 1")
      .get(ruleId, source) as { triggeredAt: string } | undefined;

    if (!row) {
      return true;
    }

    const lastFired = new Date(row.triggeredAt).getTime();
    return now - lastFired >= cooldownSeconds * 1000;
  }
}
