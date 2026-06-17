import type { StreamEvent } from "../../../../shared/types";
import { timeOf } from "../../utils/time";

interface Props {
  events: StreamEvent[];
}

export function EventFeed({ events }: Props) {
  if (events.length === 0) {
    return <p className="empty">No events yet. Connect to an SSE source to start receiving events.</p>;
  }

  return (
    <div className="event-table-wrap">
      <table className="event-table">
        <thead>
          <tr>
            <th>Time</th>
            <th>ID</th>
            <th>Source</th>
            <th>Metric</th>
            <th className="num">Value</th>
          </tr>
        </thead>
        <tbody>
          {events.map((e) => (
            <tr key={(e as any)._seq || `${e.id}|${e.timestamp}`}>
              <td>{timeOf(e.timestamp)}</td>
              <td className="muted">{e.id}</td>
              <td>{e.source}</td>
              <td>{e.metric}</td>
              <td className="num">{e.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
