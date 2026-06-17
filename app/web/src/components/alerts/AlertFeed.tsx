import type { Alert } from "../../../../shared/types";
import { timeOf } from "../../utils/time";

interface Props {
  alerts: Alert[];
}

export function AlertFeed({ alerts }: Props) {
  if (alerts.length === 0) {
    return <p className="empty">No alerts yet. Matching events will appear here in real time.</p>;
  }

  // Sort by triggeredAt descending (newest first)
  const sortedAlerts = [...alerts].sort(
    (a, b) => new Date(b.triggeredAt).getTime() - new Date(a.triggeredAt).getTime()
  );

  return (
    <ul className="alert-feed">
      {sortedAlerts.map((alert) => (
        <li key={(alert as any)._seq || alert.id} className="alert">
          <div className="alert-top">
            <span className="alert-rule">{alert.ruleName}</span>
            <span className="alert-time">{timeOf(alert.triggeredAt)}</span>
          </div>
          <div className="alert-detail">
            {alert.source} · {alert.metric} = <strong>{alert.value}</strong>
            <span className="alert-cond">
              {" "}
              (condition: {alert.operator} {alert.threshold})
            </span>
          </div>
          <div className="alert-evt-id">event at {timeOf(alert.eventTimestamp)}</div>
        </li>
      ))}
    </ul>
  );
}
