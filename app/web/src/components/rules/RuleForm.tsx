import { useEffect, useState } from "react";
import type { CreateRuleInput, Operator, Rule, UpdateRuleInput } from "../../../../shared/types";
import { OPERATORS } from "../../../../shared/types";

interface CreateProps {
  mode: "create";
  onCreate: (input: CreateRuleInput) => Promise<void>;
}

interface EditProps {
  mode: "edit";
  initialRule: Rule;
  onUpdate: (input: UpdateRuleInput) => Promise<void>;
}

type Props = CreateProps | EditProps;

const initialEmpty = {
  name: "",
  source: "",
  metric: "",
  operator: ">" as Operator,
  threshold: "",
  cooldownSeconds: "30",
};

function ruleToForm(rule: Rule) {
  return {
    name: rule.name,
    source: rule.source ?? "",
    metric: rule.metric,
    operator: rule.operator,
    threshold: String(rule.threshold),
    cooldownSeconds: String(rule.cooldownSeconds),
  };
}

export function RuleForm(props: Props) {
  const isEdit = props.mode === "edit";
  const initialRule = isEdit ? props.initialRule : null;
  const [form, setForm] = useState(initialEmpty);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Populate form when editing a different rule
  useEffect(() => {
    if (initialRule) {
      setForm(ruleToForm(initialRule));
    } else {
      setForm(initialEmpty);
    }
  }, [initialRule?.id]);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const threshold = Number(form.threshold);
    const cooldownSeconds = Number(form.cooldownSeconds);
    if (!form.name.trim()) return setError("Name is required");
    if (!form.metric.trim()) return setError("Metric is required");
    if (Number.isNaN(threshold)) return setError("Threshold must be a number");
    if (Number.isNaN(cooldownSeconds) || cooldownSeconds < 0)
      return setError("Cooldown must be a non-negative number");

    setSubmitting(true);
    try {
      if (isEdit) {
        const updateData: UpdateRuleInput = {};
        if (form.name.trim() !== initialRule!.name) updateData.name = form.name.trim();
        if ((form.source.trim() || undefined) !== initialRule!.source) updateData.source = form.source.trim() || undefined;
        if (form.metric.trim() !== initialRule!.metric) updateData.metric = form.metric.trim();
        if (form.operator !== initialRule!.operator) updateData.operator = form.operator;
        if (threshold !== initialRule!.threshold) updateData.threshold = threshold;
        if (cooldownSeconds !== initialRule!.cooldownSeconds) updateData.cooldownSeconds = cooldownSeconds;

        await props.onUpdate(updateData);
      } else {
        await props.onCreate({
          name: form.name.trim(),
          source: form.source.trim() || undefined,
          metric: form.metric.trim(),
          operator: form.operator,
          threshold,
          cooldownSeconds,
        });
        setForm(initialEmpty);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${isEdit ? "update" : "create"} rule`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="rule-form" onSubmit={submit}>
      <h2>{isEdit ? "Edit rule" : "New rule"}</h2>

      <label>
        Name
        <input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="High error rate" />
      </label>

      <label>
        Source <span className="optional">(optional — blank = any)</span>
        <input value={form.source} onChange={(e) => set("source", e.target.value)} placeholder="checkout-api" />
      </label>

      <label>
        Metric
        <input value={form.metric} onChange={(e) => set("metric", e.target.value)} placeholder="error_rate" />
      </label>

      <div className="row">
        <label>
          Operator
          <select value={form.operator} onChange={(e) => set("operator", e.target.value as Operator)}>
            {OPERATORS.map((op) => (
              <option key={op} value={op}>
                {op}
              </option>
            ))}
          </select>
        </label>

        <label>
          Threshold
          <input value={form.threshold} onChange={(e) => set("threshold", e.target.value)} placeholder="5" />
        </label>

        <label>
          Cooldown (s)
          <input
            value={form.cooldownSeconds}
            onChange={(e) => set("cooldownSeconds", e.target.value)}
            placeholder="30"
          />
        </label>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="form-actions">
        <button type="submit" disabled={submitting}>
          {submitting ? (isEdit ? "Saving…" : "Creating…") : (isEdit ? "Save changes" : "Create rule")}
        </button>
        {isEdit && (
          <button type="button" className="secondary" onClick={() => setForm(ruleToForm(initialRule!))}>
            Reset
          </button>
        )}
      </div>
    </form>
  );
}
