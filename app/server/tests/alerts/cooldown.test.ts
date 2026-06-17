import { describe, it, expect, beforeEach } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { CooldownTracker } from "../../src/alerts/cooldown.js";

function createTestDb(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE alerts (
      id TEXT PRIMARY KEY,
      ruleId TEXT NOT NULL,
      ruleName TEXT NOT NULL,
      source TEXT NOT NULL,
      metric TEXT NOT NULL,
      value REAL NOT NULL,
      operator TEXT NOT NULL,
      threshold REAL NOT NULL,
      eventTimestamp TEXT NOT NULL,
      triggeredAt TEXT NOT NULL
    );
  `);
  return db;
}

function insertAlert(db: DatabaseSync, ruleId: string, source: string, triggeredAt: string): void {
  db.prepare(
    `INSERT INTO alerts (id, ruleId, ruleName, source, metric, value, operator, threshold, eventTimestamp, triggeredAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    `alert-${ruleId}-${source}-${triggeredAt}`,
    ruleId,
    `Rule ${ruleId}`,
    source,
    "metric",
    100,
    ">",
    50,
    triggeredAt,
    triggeredAt
  );
}

describe("CooldownTracker", () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = createTestDb();
  });

  it("allows the first fire when no previous alert exists", () => {
    const c = new CooldownTracker(db);
    expect(c.shouldFire("r1", "checkout-api", 10, 0)).toBe(true);
  });

  it("suppresses repeats within the cooldown window", () => {
    const c = new CooldownTracker(db);
    const baseTime = 1000000;
    
    // First alert at baseTime
    insertAlert(db, "r1", "checkout-api", new Date(baseTime).toISOString());
    
    // Should not fire 5 seconds later (within 10s cooldown)
    expect(c.shouldFire("r1", "checkout-api", 10, baseTime + 5000)).toBe(false);
    
    // Should not fire 9.9 seconds later (still within cooldown)
    expect(c.shouldFire("r1", "checkout-api", 10, baseTime + 9999)).toBe(false);
  });

  it("allows again once the cooldown window has elapsed", () => {
    const c = new CooldownTracker(db);
    const baseTime = 1000000;
    
    // First alert at baseTime
    insertAlert(db, "r1", "checkout-api", new Date(baseTime).toISOString());
    
    // Should fire exactly at cooldown end
    expect(c.shouldFire("r1", "checkout-api", 10, baseTime + 10000)).toBe(true);
  });

  it("tracks sources independently for the same rule", () => {
    const c = new CooldownTracker(db);
    const baseTime = 1000000;
    
    // Alert for checkout-api
    insertAlert(db, "r1", "checkout-api", new Date(baseTime).toISOString());
    
    // Different source should be allowed immediately
    expect(c.shouldFire("r1", "payment-worker", 10, baseTime + 1000)).toBe(true);
    
    // Original source should still be suppressed
    expect(c.shouldFire("r1", "checkout-api", 10, baseTime + 1000)).toBe(false);
  });

  it("treats a zero cooldown as never suppressing", () => {
    const c = new CooldownTracker(db);
    const baseTime = 1000000;
    
    // Insert an alert
    insertAlert(db, "r1", "s", new Date(baseTime).toISOString());
    
    // With 0 cooldown, should always fire
    expect(c.shouldFire("r1", "s", 0, baseTime)).toBe(true);
    expect(c.shouldFire("r1", "s", 0, baseTime + 1)).toBe(true);
    expect(c.shouldFire("r1", "s", 0, baseTime + 10000)).toBe(true);
  });

  it("uses the most recent alert for cooldown check", () => {
    const c = new CooldownTracker(db);
    const baseTime = 1000000;
    
    // Old alert
    insertAlert(db, "r1", "checkout-api", new Date(baseTime).toISOString());
    // Newer alert (5 seconds later)
    insertAlert(db, "r1", "checkout-api", new Date(baseTime + 5000).toISOString());
    
    // Should be suppressed 8 seconds after the first alert (3 seconds after second)
    expect(c.shouldFire("r1", "checkout-api", 10, baseTime + 8000)).toBe(false);
    
    // Should fire 15 seconds after base (10 seconds after the second alert)
    expect(c.shouldFire("r1", "checkout-api", 10, baseTime + 15000)).toBe(true);
  });

  it("tracks different rules independently", () => {
    const c = new CooldownTracker(db);
    const baseTime = 1000000;
    
    // Alert for rule r1
    insertAlert(db, "r1", "checkout-api", new Date(baseTime).toISOString());
    
    // Different rule with same source should be allowed
    expect(c.shouldFire("r2", "checkout-api", 10, baseTime + 1000)).toBe(true);
    
    // Original rule should be suppressed
    expect(c.shouldFire("r1", "checkout-api", 10, baseTime + 1000)).toBe(false);
  });
});
