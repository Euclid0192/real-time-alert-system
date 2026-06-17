import { useEffect, useRef, useState } from "react";
import type { ConnectionState } from "../../../../shared/types";

interface Props {
  url: string; // current upstream URL from status
  connection: ConnectionState;
  onConnect: (url: string) => Promise<void>;
  onDisconnect: () => Promise<void>;
}

export function UpstreamControl({ url, connection, onConnect, onDisconnect }: Props) {
  const [input, setInput] = useState(url);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seeded = useRef(false);

  // Seed the input from the server's current URL once it's known.
  useEffect(() => {
    if (!seeded.current && url) {
      setInput(url);
      seeded.current = true;
    }
  }, [url]);

  async function connect() {
    setError(null);
    if (!input.trim()) return setError("Enter an SSE URL");
    setBusy(true);
    try {
      await onConnect(input.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    try {
      await onDisconnect();
    } finally {
      setBusy(false);
    }
  }

  const live = connection === "connected" || connection === "connecting";

  return (
    <div className="upstream-control">
      <label className="upstream-field">
        SSE server URL
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && connect()}
          placeholder="http://localhost:4000/events"
          spellCheck={false}
        />
      </label>
      <div className="upstream-actions">
        <button onClick={connect} disabled={busy}>
          {connection === "connecting" ? "Connecting…" : live ? "Reconnect" : "Connect"}
        </button>
        <button className="secondary" onClick={disconnect} disabled={busy || connection === "disconnected"}>
          Disconnect
        </button>
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
