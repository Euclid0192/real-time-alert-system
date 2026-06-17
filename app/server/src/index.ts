import type { ConnectionState, SystemStatus } from "../../shared/types.js";
import { config } from "./config.js";
import { createDb } from "./db.js";
import { RuleStore } from "./rules/store.js";
import { AlertService } from "./alerts/service.js";
import { EventFeed } from "./events/feed.js";
import { CooldownTracker } from "./alerts/cooldown.js";
import { parseEvent } from "./events/parser.js";
import { evaluate } from "./rules/engine.js";
import { SseClient } from "./sse/client.js";
import { createApi } from "./api.js";

// --- Wiring ---------------------------------------------------------------
const db = createDb();
const ruleStore = new RuleStore(db);
const alertService = new AlertService(db, config.alertHistoryLimit);
const eventFeed = new EventFeed(db, config.eventBufferLimit);
const cooldown = new CooldownTracker(db);

// Mutable status, surfaced via GET /api/status.
const status = {
  connection: "connecting" as ConnectionState,
  eventsProcessed: 0,
  badEventCount: 0,
  alertsTriggered: 0,
  lastEventAt: null as string | null,
};

// The upstream URL is now runtime-controllable from the UI, so it lives here
// (seeded from config) rather than being read straight from config.
let currentUrl = config.upstreamUrl;

const getStatus = (): SystemStatus => ({
  upstreamUrl: currentUrl,
  connection: status.connection,
  eventsProcessed: status.eventsProcessed,
  badEventCount: status.badEventCount,
  alertsTriggered: status.alertsTriggered,
  lastEventAt: status.lastEventAt,
});

const getBadEventCount = (): number => status.badEventCount;

// --- Ingest pipeline: validate -> evaluate -> cooldown -> fire ------------
function handleData(raw: string): void {
  const parsed = parseEvent(raw);
  if (!parsed.ok) {
    status.badEventCount += 1;
    console.warn(`[ingest] skipping bad event: ${parsed.error} | raw=${raw.slice(0, 200)}`);
    return;
  }

  const event = parsed.event;
  status.eventsProcessed += 1;
  status.lastEventAt = new Date().toISOString();
  eventFeed.publish(event); // surface every received event to the UI

  for (const rule of evaluate(event, ruleStore.list())) {
    if (cooldown.shouldFire(rule.id, event.source, rule.cooldownSeconds)) {
      const alert = alertService.fire(rule, event);
      status.alertsTriggered += 1;
      console.log(
        `[alert] ${alert.ruleName}: ${alert.source} ${alert.metric}=${alert.value} ${alert.operator} ${alert.threshold}`,
      );
    }
  }
}

// --- Upstream connection management (driven by the UI) --------------------
const handlers = {
  onData: handleData,
  onStateChange: (state: ConnectionState) => {
    status.connection = state;
  },
};
const reconnect = { reconnectMinMs: config.reconnectMinMs, reconnectMaxMs: config.reconnectMaxMs };

let sseClient: SseClient | null = null;

/** Connect (or reconnect) the upstream SSE ingest to the given URL. */
function connectUpstream(url: string): void {
  sseClient?.stop();
  currentUrl = url;
  console.log(`[server] connecting upstream SSE: ${url}`);
  sseClient = new SseClient(url, handlers, reconnect);
  sseClient.start();
}

/** Stop ingesting from the upstream source. */
function disconnectUpstream(): void {
  sseClient?.stop();
  sseClient = null;
  status.connection = "disconnected";
  console.log("[server] upstream SSE disconnected");
}

// --- Start ----------------------------------------------------------------
const app = createApi({
  ruleStore,
  alertService,
  eventFeed,
  cooldown,
  getStatus,
  getBadEventCount,
  connectUpstream,
  disconnectUpstream,
});
const httpServer = app.listen(config.port, () => {
  console.log(`[server] API listening on http://localhost:${config.port}`);
  connectUpstream(currentUrl); // auto-connect to the default; UI can change it
});

function shutdown(): void {
  console.log("\n[server] shutting down...");
  disconnectUpstream();
  httpServer.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
