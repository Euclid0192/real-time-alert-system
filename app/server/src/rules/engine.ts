import type { Operator, Rule, StreamEvent } from "../../../shared/types.js";

/** Apply a comparison operator between an event value and a rule threshold. */
export function compare(value: number, operator: Operator, threshold: number): boolean {
  switch (operator) {
    case ">":
      return value > threshold;
    case ">=":
      return value >= threshold;
    case "<":
      return value < threshold;
    case "<=":
      return value <= threshold;
    case "==":
      return value === threshold;
    case "!=":
      return value !== threshold;
  }
}

/** Does a single rule match an event? (Disabled rules never match.) */
export function ruleMatches(rule: Rule, event: StreamEvent): boolean {
  if (!rule.enabled) return false;
  if (rule.source !== undefined && rule.source !== event.source) return false;
  if (rule.metric !== event.metric) return false;
  return compare(event.value, rule.operator, rule.threshold);
}

/** Return every rule that matches the event. Pure - no I/O, no side effects. */
export function evaluate(event: StreamEvent, rules: Rule[]): Rule[] {
  return rules.filter((rule) => ruleMatches(rule, event));
}
