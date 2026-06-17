import type { Alert, CreateRuleInput, Rule, StreamEvent, SystemStatus, UpdateRuleInput } from "../../shared/types";

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      if (body?.error) detail = body.error;
    } catch {
      /* ignore non-JSON error bodies */
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  listRules: () => fetch("/api/rules").then((r) => json<Rule[]>(r)),

  createRule: (input: CreateRuleInput) =>
    fetch("/api/rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }).then((r) => json<Rule>(r)),

  setRuleEnabled: (id: string, enabled: boolean) =>
    fetch(`/api/rules/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    }).then((r) => json<Rule>(r)),

  deleteRule: (id: string) =>
    fetch(`/api/rules/${id}`, { method: "DELETE" }).then((r) => {
      if (!r.ok) throw new Error("failed to delete rule");
    }),

  listAlerts: () => fetch("/api/alerts").then((r) => json<Alert[]>(r)),

  listEvents: () => fetch("/api/events").then((r) => json<StreamEvent[]>(r)),

  updateRule: (id: string, input: UpdateRuleInput) =>
    fetch(`/api/rules/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }).then((r) => json<Rule>(r)),

  getStatus: () => fetch("/api/status").then((r) => json<SystemStatus>(r)),

  connect: (url: string) =>
    fetch("/api/connection", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    }).then((r) => json<SystemStatus>(r)),

  disconnect: () => fetch("/api/connection", { method: "DELETE" }).then((r) => json<SystemStatus>(r)),
};
