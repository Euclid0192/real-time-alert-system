import { useEffect, useState } from "react";
import type { Alert, StreamEvent } from "../../shared/types";

export type StreamState = "connecting" | "open" | "closed";

const EVENT_LIMIT = 100;
const ALERT_LIMIT = 500;

// Global counters ensure unique keys even if event IDs repeat across reconnects
let globalEventCounter = 0;
let globalAlertCounter = 0;

interface UseLiveFeedOptions {
  initialEvents?: StreamEvent[];
  initialAlerts?: Alert[];
}

export function useLiveFeed(options: UseLiveFeedOptions = {}) {
  const [events, setEvents] = useState<StreamEvent[]>(options.initialEvents ?? []);
  const [alerts, setAlerts] = useState<Alert[]>(options.initialAlerts ?? []);
  const [streamState, setStreamState] = useState<StreamState>("connecting");

  useEffect(() => {
    // Add sequence numbers to make each item unique for this session
    const addEvents = (incoming: StreamEvent[]) => {
      const withSeq = incoming.map((e) => ({ ...e, _seq: globalEventCounter++ }));
      setEvents((prev) => [...withSeq, ...prev].slice(0, EVENT_LIMIT));
    };
    const addAlerts = (incoming: Alert[]) => {
      const withSeq = incoming.map((a) => ({ ...a, _seq: globalAlertCounter++ }));
      setAlerts((prev) => [...withSeq, ...prev].slice(0, ALERT_LIMIT));
    };

    // Subscribe to the single live stream.
    const es = new EventSource("/api/stream");
    es.onopen = () => setStreamState("open");
    es.addEventListener("event", (e) => {
      try {
        addEvents([JSON.parse((e as MessageEvent).data) as StreamEvent]);
      } catch {
        /* ignore malformed frame */
      }
    });
    es.addEventListener("alert", (e) => {
      try {
        addAlerts([JSON.parse((e as MessageEvent).data) as Alert]);
      } catch {
        /* ignore malformed frame */
      }
    });
    es.onerror = () => setStreamState("connecting");

    return () => {
      es.close();
      setStreamState("closed");
    };
  }, []);

  return { events, alerts, streamState };
}
