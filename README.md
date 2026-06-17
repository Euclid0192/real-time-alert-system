# Real-Time Alert System

Consumes a stream of SSE events, evaluates each event against user-configured rules, and raises alerts when an event matches — deduplicating repeat alerts within a per-rule cooldown window and tolerating malformed input.

## Installation

### Full Application

```bash
cd app
npm install
```

### Mock SSE Server (for testing)

```bash
cd mock-server
npm install
```

## How to Run

### Option 1: Start Everything (Mock + App)

Two terminals:

```bash
# Terminal 1: Mock event source on :4000
cd mock-server && npm start

# Terminal 2: The app (backend on :4001, frontend on :5173)
cd app && npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

### Option 2: Start Components Separately

Three terminals:

```bash
# Terminal 1: Mock SSE Server (upstream event source)
cd mock-server
npm start

# Terminal 2: Backend API
cd app
npm run dev:server

# Terminal 3: Frontend
cd app
npm run dev:web
```

The backend auto-connects to the default upstream on startup; from the UI you can enter a different **SSE server URL** and **Connect / Reconnect / Disconnect** at runtime.

Backend env overrides: `UPSTREAM_URL` (default `http://localhost:4000/events`, the URL the UI is seeded with), `PORT` (default `4001`), `DATA_FILE`, `ALERT_HISTORY_LIMIT`.

## Running Tests

```bash
cd app
npm test
```

## Example Alert Rule

To verify the app is working, create this rule:

```json
{
  "name": "High error rate",
  "source": "checkout-api",
  "metric": "error_rate",
  "operator": ">",
  "threshold": 5,
  "cooldownSeconds": 10
}
```

When the mock server sends an event like:

```json
{ "source": "checkout-api", "metric": "error_rate", "value": 8.2 }
```

You should see an alert appear in the "Live alerts" panel.

The mock emits `error_rate` values of 2.1, 7.5, and 8.2 — the 7.5 and 8.2 events fire the alert, repeats within 10s are suppressed, and disabling the rule stops it.

## Project Structure

```
app/
├── server/src/        # Backend (Node/Express/SQLite)
│   ├── alerts/        # Alert service & cooldown
│   ├── rules/         # Rule store & engine
│   ├── events/        # Event feed & schema validation
│   └── sse/           # SSE client
├── web/src/           # Frontend (React/Vite)
│   ├── api/           # HTTP client
│   ├── hooks/         # Custom React hooks
│   ├── components/    # UI components (by domain)
│   └── utils/         # Helper functions
├── shared/types.ts    # Shared TypeScript types
└── tests/             # Test suites

mock-server/           # Mock SSE upstream for testing
```

