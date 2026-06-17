import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Runtime configuration, overridable via environment variables. */
export const config = {
  /** Upstream SSE endpoint to ingest events from (the mock server by default). */
  upstreamUrl: process.env.UPSTREAM_URL ?? "http://localhost:4000/events",
  /** Port this backend listens on (4001 to avoid colliding with the mock's 4000). */
  port: Number(process.env.PORT ?? 4001),
  /** SQLite file where rules, alerts, and events are persisted. */
  dataFile: process.env.DATA_FILE ?? path.join(__dirname, "..", "data", "alert-system.db"),
  /** Max alerts returned to the UI as history (all are stored). */
  alertHistoryLimit: Number(process.env.ALERT_HISTORY_LIMIT ?? 500),
  /** Max recent events returned to seed a newly opened UI (all are stored). */
  eventBufferLimit: Number(process.env.EVENT_BUFFER_LIMIT ?? 100),
  /** Reconnect backoff bounds (ms) for the upstream SSE client. */
  reconnectMinMs: 1000,
  reconnectMaxMs: 30000,
};
