import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { CreateRuleInput, Operator, Rule, UpdateRuleInput } from "../../../shared/types.js";

/** Raw row shape as stored in SQLite (enabled as 0/1, source nullable). */
interface RuleRow {
  id: string;
  name: string;
  source: string | null;
  metric: string;
  operator: string;
  threshold: number;
  cooldownSeconds: number;
  enabled: number;
  createdAt: string;
}

function toRule(row: RuleRow): Rule {
  return {
    id: row.id,
    name: row.name,
    source: row.source ?? undefined,
    metric: row.metric,
    operator: row.operator as Operator,
    threshold: row.threshold,
    cooldownSeconds: row.cooldownSeconds,
    enabled: Boolean(row.enabled),
    createdAt: row.createdAt,
  };
}

/**
 * Manages the lifecycle of rules in SQLite. Supports create, read, update, delete,
 * and enable/disable operations.
 */
export class RuleStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  list(): Rule[] {
    const rows = this.db.prepare("SELECT * FROM rules ORDER BY createdAt").all() as unknown as RuleRow[];
    return rows.map(toRule);
  }

  get(id: string): Rule | undefined {
    const row = this.db.prepare("SELECT * FROM rules WHERE id = ?").get(id) as unknown as RuleRow | undefined;
    return row ? toRule(row) : undefined;
  }

  create(input: CreateRuleInput): Rule {
    const rule: Rule = {
      id: randomUUID(),
      name: input.name,
      // Normalize empty/whitespace source to "match any source".
      source: input.source?.trim() ? input.source.trim() : undefined,
      metric: input.metric,
      operator: input.operator,
      threshold: input.threshold,
      cooldownSeconds: input.cooldownSeconds,
      enabled: true,
      createdAt: this.now(),
    };
    this.db
      .prepare(
        `INSERT INTO rules (id, name, source, metric, operator, threshold, cooldownSeconds, enabled, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        rule.id,
        rule.name,
        rule.source ?? null,
        rule.metric,
        rule.operator,
        rule.threshold,
        rule.cooldownSeconds,
        rule.enabled ? 1 : 0,
        rule.createdAt,
      );
    return rule;
  }

  /** Enable or disable a rule. Returns the updated rule, or undefined if absent. */
  setEnabled(id: string, enabled: boolean): Rule | undefined {
    const info = this.db.prepare("UPDATE rules SET enabled = ? WHERE id = ?").run(enabled ? 1 : 0, id);
    if (Number(info.changes) === 0) return undefined;
    return this.get(id);
  }

  /** Remove a rule. Returns true if a rule was removed. */
  remove(id: string): boolean {
    const info = this.db.prepare("DELETE FROM rules WHERE id = ?").run(id);
    return Number(info.changes) > 0;
  }

  /**
   * Update a rule with partial fields. Returns the updated rule, or undefined if absent.
   * Only provided fields are updated; omitted fields retain their current values.
   */
  update(id: string, input: UpdateRuleInput): Rule | undefined {
    const existing = this.get(id);
    if (!existing) return undefined;

    const updates: string[] = [];
    const values: (string | number | null)[] = [];

    if (input.name !== undefined) {
      updates.push("name = ?");
      values.push(input.name);
    }
    if (input.source !== undefined) {
      updates.push("source = ?");
      values.push(input.source?.trim() ? input.source.trim() : null);
    }
    if (input.metric !== undefined) {
      updates.push("metric = ?");
      values.push(input.metric);
    }
    if (input.operator !== undefined) {
      updates.push("operator = ?");
      values.push(input.operator);
    }
    if (input.threshold !== undefined) {
      updates.push("threshold = ?");
      values.push(input.threshold);
    }
    if (input.cooldownSeconds !== undefined) {
      updates.push("cooldownSeconds = ?");
      values.push(input.cooldownSeconds);
    }
    if (input.enabled !== undefined) {
      updates.push("enabled = ?");
      values.push(input.enabled ? 1 : 0);
    }

    if (updates.length === 0) {
      return existing; // Nothing to update
    }

    values.push(id);
    const sql = `UPDATE rules SET ${updates.join(", ")} WHERE id = ?`;
    this.db.prepare(sql).run(...values);

    return this.get(id);
  }
}
