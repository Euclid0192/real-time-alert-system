# Mock SSE Server (test harness)

A standalone mock of the upstream event stream. It exists only for local testing
of the alert system in `../app` — it is **not** part of the deliverable.

## Run

```bash
npm start          # or: node index.js
# SSE mock server running at http://localhost:4000/events
```

Override the port with `PORT=5000 npm start`.

## Test it

```bash
curl -N http://localhost:4000/events
```

## What it emits

One event per second, cycling through 5 base events. Each frame is:

```
id: evt-001
data: {"source":"checkout-api","metric":"error_rate","value":2.1,"id":"evt-001","timestamp":"<ISO>"}
```

Event fields: `id`, `timestamp` (ISO), `source`, `metric`, `value`.

The cycle:

| # | source         | metric      | value |
|---|----------------|-------------|-------|
| 1 | checkout-api   | error_rate  | 2.1   |
| 2 | checkout-api   | error_rate  | 7.5   |
| 3 | payment-worker | queue_depth | 800   |
| 4 | checkout-api   | latency_ms  | 1200  |
| 5 | checkout-api   | error_rate  | 8.2   |

The connection stays open; on client disconnect the interval is cleared.
