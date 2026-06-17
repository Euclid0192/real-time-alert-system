import type { Rule } from "../../../../shared/types";

interface Props {
  rules: Rule[];
  onToggle: (id: string, enabled: boolean) => void;
  onEdit: (rule: Rule) => void;
  onDelete: (id: string) => void;
}

export function RulesList({ rules, onToggle, onEdit, onDelete }: Props) {
  if (rules.length === 0) {
    return <p className="empty">No rules yet. Create one to start evaluating events.</p>;
  }

  return (
    <ul className="rules-list">
      {rules.map((rule) => (
        <li key={rule.id} className={rule.enabled ? "rule" : "rule disabled"}>
          <div className="rule-main">
            <span className="rule-name">{rule.name}</span>
            <span className="rule-cond">
              {rule.source ?? "any"} · {rule.metric} {rule.operator} {rule.threshold}
            </span>
            <span className="rule-meta">cooldown {rule.cooldownSeconds}s</span>
          </div>
          <div className="rule-actions">
            <label className="switch" title={rule.enabled ? "Enabled" : "Disabled"}>
              <input
                type="checkbox"
                checked={rule.enabled}
                onChange={(e) => onToggle(rule.id, e.target.checked)}
              />
              <span>{rule.enabled ? "Enabled" : "Disabled"}</span>
            </label>
            <button className="link" onClick={() => onEdit(rule)}>
              Edit
            </button>
            <button className="link-danger" onClick={() => onDelete(rule.id)}>
              Delete
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
