import type { SystemStatus } from "../../../../shared/types";

interface Props {
  status: SystemStatus | null;
  streamState: "connecting" | "open" | "closed";
}

export function ConnectionStatus({ status, streamState }: Props) {
  const upstream = status?.connection ?? "connecting";

  return (
    <div className="status-bar">
      <span className={`dot ${upstream}`} title="Upstream SSE ingest" />
      <span className="status-label">Upstream: {upstream}</span>

      <span className={`dot ${streamState === "open" ? "connected" : "connecting"}`} title="Browser alert stream" />
      <span className="status-label">Alert stream: {streamState}</span>

      {status && (
        <span className="status-counts">
          {status.eventsProcessed} events · {status.alertsTriggered} alerts · {status.badEventCount} bad
        </span>
      )}
    </div>
  );
}
