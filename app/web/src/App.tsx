import { useCallback, useEffect, useState } from "react";
import type { Alert, CreateRuleInput, Rule, StreamEvent, SystemStatus, UpdateRuleInput } from "../../shared/types";
import { api } from "./api/client";
import { useLiveFeed } from "./hooks/useLiveFeed";
import { RuleForm } from "./components/rules/RuleForm";
import { RulesList } from "./components/rules/RulesList";
import { AlertFeed } from "./components/alerts/AlertFeed";
import { EventFeed } from "./components/events/EventFeed";
import { ConnectionStatus } from "./components/layout/ConnectionStatus";
import { UpstreamControl } from "./components/layout/UpstreamControl";

export default function App() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [editingRule, setEditingRule] = useState<Rule | null>(null);
  const [initialEvents, setInitialEvents] = useState<StreamEvent[]>([]);
  const [initialAlerts, setInitialAlerts] = useState<Alert[]>([]);
  const { events, alerts, streamState } = useLiveFeed({ initialEvents, initialAlerts });

  const refreshRules = useCallback(() => {
    api.listRules().then(setRules).catch(() => undefined);
  }, []);

  useEffect(() => {
    refreshRules();
    // Load persisted events and alerts from SQLite on mount
    api.listEvents().then(setInitialEvents).catch(() => undefined);
    api.listAlerts().then(setInitialAlerts).catch(() => undefined);
  }, [refreshRules]);

  // Poll status for live counters + upstream connection state.
  useEffect(() => {
    let active = true;
    const tick = () => api.getStatus().then((s) => active && setStatus(s)).catch(() => undefined);
    tick();
    const id = setInterval(tick, 2000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const createRule = async (input: CreateRuleInput) => {
    const rule = await api.createRule(input);
    setRules((prev) => [...prev, rule]);
  };

  const toggleRule = async (id: string, enabled: boolean) => {
    const updated = await api.setRuleEnabled(id, enabled);
    setRules((prev) => prev.map((r) => (r.id === id ? updated : r)));
  };

  const updateRule = async (id: string, input: UpdateRuleInput) => {
    const updated = await api.updateRule(id, input);
    setRules((prev) => prev.map((r) => (r.id === id ? updated : r)));
    setEditingRule(null);
  };

  const deleteRule = async (id: string) => {
    await api.deleteRule(id);
    setRules((prev) => prev.filter((r) => r.id !== id));
    if (editingRule?.id === id) {
      setEditingRule(null);
    }
  };

  const connectUpstream = async (url: string) => {
    setStatus(await api.connect(url));
  };

  const disconnectUpstream = async () => {
    setStatus(await api.disconnect());
  };

  return (
    <div className="app">
      <header>
        <h1>Real-Time Alert System</h1>
        <ConnectionStatus status={status} streamState={streamState} />
      </header>

      <section className="panel upstream-panel">
        <UpstreamControl
          url={status?.upstreamUrl ?? ""}
          connection={status?.connection ?? "disconnected"}
          onConnect={connectUpstream}
          onDisconnect={disconnectUpstream}
        />
      </section>

      <main>
        <section className="panel">
          <RuleForm mode="create" onCreate={createRule} />
          <h2>Rules</h2>
          <RulesList rules={rules} onToggle={toggleRule} onEdit={setEditingRule} onDelete={deleteRule} />
        </section>

        {editingRule && (
          <div className="modal-overlay" onClick={() => setEditingRule(null)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <button className="modal-close" onClick={() => setEditingRule(null)}>×</button>
              <RuleForm
                mode="edit"
                initialRule={editingRule}
                onUpdate={(input) => updateRule(editingRule.id, input)}
              />
            </div>
          </div>
        )}

        <section className="panel">
          <h2>Live alerts</h2>
          <AlertFeed alerts={alerts} />
        </section>
      </main>

      <section className="panel events-panel">
        <h2>Events received {events.length > 0 && <span className="count">({events.length})</span>}</h2>
        <EventFeed events={events} />
      </section>
    </div>
  );
}
