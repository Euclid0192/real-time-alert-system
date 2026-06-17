# Design Document

## Problem Statement

Build a real-time alert system that consumes a stream of SSE events, evaluates each event against user-configured rules, and raises alerts when an event matches. The system also needs to support deduplicating repeat alerts within a per-rule cooldown window and tolerating malformed input.

## Scope

### Goals

- Ingest SSE events from an upstream source with automatic reconnection
- Allow users to configure alert rules with filters, thresholds, and cooldown periods
- Evaluate every event against all enabled rules
- Trigger alerts when conditions are met, with per-rule cooldown deduplication
- Persist rules, events, and alerts to survive restarts
- Provide a real-time UI showing events and alerts as they happen
- Handle malformed input gracefully (log, count, skip without crashing)

### Non-goals

- Authentication/authorization (single-user system)
- Alert actions beyond UI notification (no webhooks, email, SMS)
- Historical analytics or aggregation queries
- Data graphs or charts of recent metrics

## Architecture

### Main Components


| Component         | Responsibility                                                          |
| ----------------- | ----------------------------------------------------------------------- |
| `SseClient`       | Connects to upstream SSE, handles reconnection with exponential backoff |
| `EventFeed`       | Persists all events, broadcasts to UI subscribers                       |
| `RuleStore`       | CRUD operations for rules in SQLite                                     |
| `RuleEngine`      | Pure functions to evaluate if events match rules                        |
| `CooldownTracker` | Persistent deduplication per rule+source (queries alerts table)         |
| `AlertService`    | Creates alerts, persists to DB, broadcasts to UI                        |
| `API`             | Express routes for rules, alerts, events, status, SSE stream            |


### Data Flow

```
Upstream SSE
    |
    v
SseClient (parse frame -> JSON)
    |
    v
EventSchema (validate with Zod)
    |---> Invalid? -> Increment badEventCount, skip
    |
    v
EventFeed.publish() -> Save to DB + Broadcast to UI
    |
    v
RuleEngine.evaluate(event, rules)
    |---> For each matching rule:
            |
            v
        CooldownTracker.shouldFire(rule, source)
            |---> Within cooldown? -> Skip
            |
            v
        AlertService.fire(rule, event)
            |---> Save to DB + Broadcast to UI
```

### Connection Architecture Considerations

**Initial thought**: Client opens SSE connection directly with upstream server. Upstream sends events back to client; client receives each event and sends HTTP requests to our server to parse and trigger alerts.

**Final approach**: Two SSE connections in a pipeline:

```
Client <--SSE--> Alert Server <--SSE--> Upstream SSE Server
```

The alert server sits in the middle — it ingests from the upstream SSE source, processes events (validation, rule evaluation, cooldown checks), then pushes both raw events and generated alerts to the UI over a single SSE connection. This centralizes business logic on the server and keeps the client thin.

## Data Model

### Event

```typescript
{
  id: string;           // Unique event identifier from upstream
  source: string;       // Event source (e.g., "checkout-api")
  metric: string;       // Metric name (e.g., "error_rate")
  value: number;        // Numeric value to evaluate
  timestamp: string;    // ISO 8601 timestamp
}
```

### Rule

```typescript
{
  id: string;           // Unique rule identifier (generated)
  name: string;         // Human-readable rule name
  source?: string;      // Optional filter: match only this source
  metric: string;       // Metric name to match
  operator: string;     // Comparison operator: ">", ">=", "<", "<=", "==", "!="
  threshold: number;    // Numeric threshold for comparison
  cooldownSeconds: number;  // Seconds before same rule+source can fire again
  enabled: boolean;     // Whether rule is active
}
```

### Alert

```typescript
{
  id: string;           // Unique alert identifier (generated)
  ruleId: string;       // Reference to triggering rule
  ruleName: string;     // Name of the rule at trigger time
  source: string;       // Event source that triggered alert
  metric: string;       // Metric name evaluated
  actualValue: number;  // The event value that matched
  threshold: number;    // Rule threshold for comparison
  operator: string;     // Operator used in evaluation
  eventTimestamp: string;   // ISO timestamp of original event
  triggeredAt: string;  // ISO timestamp when alert was created
}
```

## API Specifications


| Method | Path              | Purpose                                      |
| ------ | ----------------- | -------------------------------------------- |
| GET    | `/api/rules`      | List rules                                   |
| POST   | `/api/rules`      | Create a rule (validated)                    |
| PATCH  | `/api/rules/:id`  | Enable/disable: body `{ enabled }`           |
| DELETE | `/api/rules/:id`  | Delete a rule                                |
| GET    | `/api/alerts`     | Alert history (persisted in SQLite)          |
| GET    | `/api/events`     | Recent received events (persisted in SQLite) |
| GET    | `/api/stream`     | One SSE stream of `event` + `alert` msgs     |
| GET    | `/api/status`     | Connection state + counters                  |
| POST   | `/api/connection` | Connect/reconnect ingest: body `{ url }`     |
| DELETE | `/api/connection` | Stop ingesting from the upstream source      |


## Core Logic

### Rule Evaluation

Rules are evaluated on every event:

1. Must be `enabled`
2. `source` must match (or be undefined for "any")
3. `metric` must match exactly
4. Numeric comparison (`>`, `>=`, `<`, `<=`, `==`, `!=`) against `threshold`

### Cooldown Mechanism

- Key: `ruleId:source` (per-rule, per-source isolation)
- Persistent: queries the `alerts` table for the most recent matching alert
- Zero cooldown = always fire

Deduplication is a per-rule cooldown keyed by `ruleId + event.source`, so a source-agnostic rule still dedups independently per source. The cooldown state is derived from the `alerts` table by querying the most recent alert for each `(ruleId, source)` pair:

```sql
SELECT triggeredAt FROM alerts 
WHERE ruleId = ? AND source = ? 
ORDER BY triggeredAt DESC LIMIT 1
```

If no previous alert exists, or if `now - lastTriggeredAt >= cooldownSeconds * 1000`, the alert fires.

### Errors and Bad Inputs Handling


| Error Type             | Handling                                  |
| ---------------------- | ----------------------------------------- |
| Malformed JSON         | Logged, counted, skipped                  |
| Missing/invalid fields | Zod validation fails, counted, skipped    |
| SSE disconnect         | Exponential backoff retry (1s -> 30s max) |
| Upstream 4xx/5xx       | Treat as disconnect, retry with backoff   |


Invalid JSON or events failing the schema are logged, counted (`/api/status` → `badEventCount`), and skipped without interrupting the stream. The upstream client reconnects with exponential backoff using `Last-Event-ID`.

## Limitations

- No authentication/authorization
- **SQLite is single-file, single-writer (sufficient for this scale)**. To extend this to a real production-level system, a more scalable option like PostgreSQL or MySQL with dedicated database servers would be preferable for handling concurrent writes, horizontal scaling, and high availability.
- EventSource auto-reconnects but UI shows "connecting" during retry
- **Malformed events are not displayed in the Event Feed**. Currently, they only increment a counter shown as stats in the top-right corner (alongside event count and alert count). I'm thinking of adding an separte audit log section for those malformed/errored events where engineers can view and triage these to determine whether issues are permanent (schema mismatch) or transient (network corruption).
- **Observability**: Currently logs are only visible in local development, within terminal. To make this production-level, prefer implementing a standalone Logger service that sends logs to Sentry or Grafana Loki for long-term debugging and monitoring.
- **Event/Alert feeds don't distinguish between upstream servers**: Even though the UI allows configuring a different SSE upstream URL, the event and alert feeds show data from all upstream sources combined (stored in the same SQLite tables). Given more time, the data model could be extended to track which upstream server each event/alert came from, and filter views accordingly.

