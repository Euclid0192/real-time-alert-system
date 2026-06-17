import express from "express";
import cors from "cors";
import { z } from "zod";
import type { Operator, SystemStatus } from "../../shared/types.js";
import { OPERATORS } from "../../shared/types.js";
import type { RuleStore } from "./rules/store.js";
import type { AlertService } from "./alerts/service.js";
import type { EventFeed } from "./events/feed.js";
import type { CooldownTracker } from "./alerts/cooldown.js";

/** Validation for POST /api/rules. Rejects unknown/invalid config up front. */
const createRuleSchema = z.object({
  name: z.string().trim().min(1, "name is required"),
  source: z.string().trim().optional(),
  metric: z.string().trim().min(1, "metric is required"),
  operator: z.enum(OPERATORS as [Operator, ...Operator[]]),
  threshold: z.number().finite(),
  cooldownSeconds: z.number().min(0, "cooldownSeconds must be >= 0"),
});

const patchRuleSchema = z.object({
  name: z.string().trim().min(1, "name is required").optional(),
  source: z.string().trim().optional(),
  metric: z.string().trim().min(1, "metric is required").optional(),
  operator: z.enum(OPERATORS as [Operator, ...Operator[]]).optional(),
  threshold: z.number().finite().optional(),
  cooldownSeconds: z.number().min(0, "cooldownSeconds must be >= 0").optional(),
  enabled: z.boolean().optional(),
});

const connectSchema = z.object({
  url: z
    .string()
    .url("url must be a valid URL")
    .refine((u) => u.startsWith("http://") || u.startsWith("https://"), "url must be http(s)"),
});

export interface ApiDeps {
  ruleStore: RuleStore;
  alertService: AlertService;
  eventFeed: EventFeed;
  cooldown: CooldownTracker;
  getStatus: () => SystemStatus;
  getBadEventCount: () => number;
  connectUpstream: (url: string) => void;
  disconnectUpstream: () => void;
}

export function createApi(deps: ApiDeps) {
  const { ruleStore, alertService, eventFeed, cooldown, getStatus, getBadEventCount, connectUpstream, disconnectUpstream } = deps;
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/api/status", (_req, res) => {
    const baseStatus = getStatus();
    // Get counts from database to reflect persisted state
    res.json({
      ...baseStatus,
      eventsProcessed: eventFeed.count(),
      alertsTriggered: alertService.count(),
      badEventCount: getBadEventCount(),
    });
  });

  // Connect / reconnect the upstream SSE ingest to a given URL.
  app.post("/api/connection", (req, res) => {
    const parsed = connectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues.map((i) => i.message).join("; ") });
      return;
    }
    connectUpstream(parsed.data.url);
    res.json(getStatus());
  });

  // Stop ingesting from the upstream source.
  app.delete("/api/connection", (_req, res) => {
    disconnectUpstream();
    res.json(getStatus());
  });

  app.get("/api/rules", (_req, res) => {
    res.json(ruleStore.list());
  });

  app.post("/api/rules", (req, res) => {
    const parsed = createRuleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues.map((i) => i.message).join("; ") });
      return;
    }
    const rule = ruleStore.create(parsed.data);
    res.status(201).json(rule);
  });

  app.patch("/api/rules/:id", (req, res) => {
    const parsed = patchRuleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues.map((i) => i.message).join("; ") });
      return;
    }
    const updated = ruleStore.update(req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: "rule not found" });
      return;
    }
    res.json(updated);
  });

  app.delete("/api/rules/:id", (req, res) => {
    const removed = ruleStore.remove(req.params.id);
    if (!removed) {
      res.status(404).json({ error: "rule not found" });
      return;
    }
    res.status(204).end();
  });

  app.get("/api/alerts", (_req, res) => {
    res.json(alertService.history());
  });

  // Every received event (not just matches), for seeding the live event feed.
  app.get("/api/events", (_req, res) => {
    res.json(eventFeed.recent());
  });

  // Single live stream to the browser. Events and alerts are both derived from
  // the one upstream event stream, so they ride one SSE connection here,
  // distinguished by the SSE event name (`event` vs `alert`).
  app.get("/api/stream", (req, res) => {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.write(": connected\n\n");

    const send = (name: string, payload: unknown) =>
      res.write(`event: ${name}\ndata: ${JSON.stringify(payload)}\n\n`);

    const unsubEvent = eventFeed.subscribe((e) => send("event", e));
    const unsubAlert = alertService.subscribe((a) => send("alert", a));
    // Heartbeat to keep intermediaries from closing an idle connection.
    const heartbeat = setInterval(() => res.write(": ping\n\n"), 15000);

    req.on("close", () => {
      clearInterval(heartbeat);
      unsubEvent();
      unsubAlert();
    });
  });

  return app;
}
