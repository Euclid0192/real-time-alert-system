import { describe, it, expect, beforeEach } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { RuleStore } from "../../src/rules/store.js";
import type { CreateRuleInput, UpdateRuleInput } from "../../../shared/types.js";

function createTestDb(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE rules (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      source TEXT,
      metric TEXT NOT NULL,
      operator TEXT NOT NULL,
      threshold REAL NOT NULL,
      cooldownSeconds REAL NOT NULL,
      enabled INTEGER NOT NULL,
      createdAt TEXT NOT NULL
    );
  `);
  return db;
}

function createSampleRuleInput(): CreateRuleInput {
  return {
    name: "Test Rule",
    source: "test-source",
    metric: "test-metric",
    operator: ">",
    threshold: 100,
    cooldownSeconds: 60,
  };
}

describe("RuleStore", () => {
  let db: DatabaseSync;
  let store: RuleStore;

  beforeEach(() => {
    db = createTestDb();
    store = new RuleStore(db);
  });

  describe("update", () => {
    it("returns undefined when updating non-existent rule", () => {
      const input: UpdateRuleInput = { name: "New Name" };
      const result = store.update("non-existent-id", input);
      expect(result).toBeUndefined();
    });

    it("updates only the name field when provided", () => {
      const created = store.create(createSampleRuleInput());
      
      const updated = store.update(created.id, { name: "Updated Name" });
      
      expect(updated).toBeDefined();
      expect(updated!.name).toBe("Updated Name");
      expect(updated!.metric).toBe(created.metric);
      expect(updated!.threshold).toBe(created.threshold);
    });

    it("updates only the threshold field when provided", () => {
      const created = store.create(createSampleRuleInput());
      
      const updated = store.update(created.id, { threshold: 200 });
      
      expect(updated).toBeDefined();
      expect(updated!.threshold).toBe(200);
      expect(updated!.name).toBe(created.name);
    });

    it("updates only the enabled field when provided", () => {
      const created = store.create(createSampleRuleInput());
      expect(created.enabled).toBe(true);
      
      const updated = store.update(created.id, { enabled: false });
      
      expect(updated).toBeDefined();
      expect(updated!.enabled).toBe(false);
      expect(updated!.name).toBe(created.name);
    });

    it("updates multiple fields at once", () => {
      const created = store.create(createSampleRuleInput());
      
      const updated = store.update(created.id, {
        name: "New Name",
        metric: "new-metric",
        operator: "<",
        threshold: 50,
        cooldownSeconds: 30,
        enabled: false,
      });
      
      expect(updated).toBeDefined();
      expect(updated!.name).toBe("New Name");
      expect(updated!.metric).toBe("new-metric");
      expect(updated!.operator).toBe("<");
      expect(updated!.threshold).toBe(50);
      expect(updated!.cooldownSeconds).toBe(30);
      expect(updated!.enabled).toBe(false);
    });

    it("clears source when empty string is provided", () => {
      const created = store.create(createSampleRuleInput());
      expect(created.source).toBe("test-source");
      
      const updated = store.update(created.id, { source: "" });
      
      expect(updated).toBeDefined();
      expect(updated!.source).toBeUndefined();
    });

    it("sets source when non-empty string is provided", () => {
      const input = createSampleRuleInput();
      input.source = undefined;
      const created = store.create(input);
      expect(created.source).toBeUndefined();
      
      const updated = store.update(created.id, { source: "new-source" });
      
      expect(updated).toBeDefined();
      expect(updated!.source).toBe("new-source");
    });

    it("returns existing rule unchanged when no fields provided", () => {
      const created = store.create(createSampleRuleInput());
      
      const updated = store.update(created.id, {});
      
      expect(updated).toBeDefined();
      expect(updated!.name).toBe(created.name);
      expect(updated!.metric).toBe(created.metric);
      expect(updated!.threshold).toBe(created.threshold);
    });

    it("normalizes source by trimming whitespace", () => {
      const created = store.create(createSampleRuleInput());
      
      const updated = store.update(created.id, { source: "  new-source  " });
      
      expect(updated).toBeDefined();
      expect(updated!.source).toBe("new-source");
    });

    it("preserves other rules when updating one", () => {
      const rule1 = store.create(createSampleRuleInput());
      const rule2 = store.create({
        ...createSampleRuleInput(),
        name: "Second Rule",
      });
      
      store.update(rule1.id, { name: "Updated First Rule" });
      
      const allRules = store.list();
      expect(allRules).toHaveLength(2);
      
      const updatedRule1 = allRules.find(r => r.id === rule1.id);
      const unchangedRule2 = allRules.find(r => r.id === rule2.id);
      
      expect(updatedRule1!.name).toBe("Updated First Rule");
      expect(unchangedRule2!.name).toBe("Second Rule");
    });
  });
});
