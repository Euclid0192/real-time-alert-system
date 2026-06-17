import http from "node:http";
import https from "node:https";
import type { ConnectionState } from "../../../shared/types.js";

/** A parsed SSE frame: the joined `data` payload and optional last `id`. */
export interface SseFrame {
  id?: string;
  data: string;
}

/**
 * Pure SSE parser. Consumes whatever has arrived so far and returns the
 * complete frames plus any trailing partial frame to carry into the next read.
 * Exported separately so it can be unit-tested without a socket.
 */
export function parseSseBuffer(buffer: string): { frames: SseFrame[]; rest: string } {
  // Frames are separated by a blank line. Normalize CRLF to LF first.
  const normalized = buffer.replace(/\r\n/g, "\n");
  const parts = normalized.split("\n\n");
  const rest = parts.pop() ?? ""; // last element is the (possibly incomplete) tail
  const frames: SseFrame[] = [];

  for (const block of parts) {
    if (block.trim() === "") continue;
    const frame: SseFrame = { data: "" };
    const dataLines: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith(":")) continue; // comment
      const colon = line.indexOf(":");
      const field = colon === -1 ? line : line.slice(0, colon);
      let value = colon === -1 ? "" : line.slice(colon + 1);
      if (value.startsWith(" ")) value = value.slice(1); // strip one leading space
      if (field === "data") dataLines.push(value);
      else if (field === "id") frame.id = value;
    }
    frame.data = dataLines.join("\n");
    if (frame.data !== "") frames.push(frame);
  }

  return { frames, rest };
}

export interface SseClientHandlers {
  onData: (data: string) => void;
  onStateChange?: (state: ConnectionState) => void;
}

export interface SseClientOptions {
  reconnectMinMs: number;
  reconnectMaxMs: number;
}

/**
 * Consumes an upstream SSE endpoint. Reconnects with exponential backoff on
 * disconnect/error and resumes via the `Last-Event-ID` header so the upstream
 * can pick up where it left off.
 */
export class SseClient {
  private request: http.ClientRequest | null = null;
  private buffer = "";
  private lastEventId: string | null = null;
  private backoffMs: number;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private stopped = false;

  constructor(
    private readonly url: string,
    private readonly handlers: SseClientHandlers,
    private readonly options: SseClientOptions,
  ) {
    this.backoffMs = options.reconnectMinMs;
  }

  start(): void {
    this.stopped = false;
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.request?.destroy();
    this.request = null;
  }

  private setState(state: ConnectionState): void {
    this.handlers.onStateChange?.(state);
  }

  private connect(): void {
    if (this.stopped) return;
    this.setState("connecting");
    this.buffer = "";

    const transport = this.url.startsWith("https") ? https : http;
    const headers: Record<string, string> = { Accept: "text/event-stream" };
    if (this.lastEventId) headers["Last-Event-ID"] = this.lastEventId;

    const req = transport.get(this.url, { headers }, (res) => {
      if (res.statusCode !== 200) {
        res.destroy();
        this.scheduleReconnect(`status ${res.statusCode}`);
        return;
      }
      this.setState("connected");
      this.backoffMs = this.options.reconnectMinMs; // reset backoff on success
      res.setEncoding("utf8");
      res.on("data", (chunk: string) => this.onChunk(chunk));
      res.on("end", () => this.scheduleReconnect("stream ended"));
      res.on("error", (err) => this.scheduleReconnect(`stream error: ${err.message}`));
    });

    req.on("error", (err) => this.scheduleReconnect(`request error: ${err.message}`));
    this.request = req;
  }

  private onChunk(chunk: string): void {
    this.buffer += chunk;
    const { frames, rest } = parseSseBuffer(this.buffer);
    this.buffer = rest;
    for (const frame of frames) {
      if (frame.id) this.lastEventId = frame.id;
      this.handlers.onData(frame.data);
    }
  }

  private scheduleReconnect(reason: string): void {
    if (this.stopped) return;
    this.request = null;
    this.setState("disconnected");
    const delay = this.backoffMs;
    console.warn(`[sse] disconnected (${reason}); reconnecting in ${delay}ms`);
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
    // Exponential backoff, capped.
    this.backoffMs = Math.min(this.backoffMs * 2, this.options.reconnectMaxMs);
  }
}
