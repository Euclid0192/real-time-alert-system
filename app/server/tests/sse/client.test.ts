import { describe, it, expect } from "vitest";
import { parseSseBuffer } from "../../src/sse/client.js";

describe("parseSseBuffer", () => {
  it("parses a complete frame with id and data", () => {
    const { frames, rest } = parseSseBuffer("id: evt-001\ndata: {\"value\":1}\n\n");
    expect(frames).toEqual([{ id: "evt-001", data: '{"value":1}' }]);
    expect(rest).toBe("");
  });

  it("parses multiple frames in one buffer", () => {
    const buf = "id: a\ndata: 1\n\nid: b\ndata: 2\n\n";
    const { frames } = parseSseBuffer(buf);
    expect(frames).toEqual([
      { id: "a", data: "1" },
      { id: "b", data: "2" },
    ]);
  });

  it("carries an incomplete trailing frame into rest", () => {
    const { frames, rest } = parseSseBuffer("id: a\ndata: 1\n\nid: b\ndata: par");
    expect(frames).toEqual([{ id: "a", data: "1" }]);
    expect(rest).toBe("id: b\ndata: par");
  });

  it("handles CRLF line endings", () => {
    const { frames } = parseSseBuffer("id: a\r\ndata: hello\r\n\r\n");
    expect(frames).toEqual([{ id: "a", data: "hello" }]);
  });

  it("ignores comment lines and joins multiline data", () => {
    const { frames } = parseSseBuffer(": keep-alive\ndata: line1\ndata: line2\n\n");
    expect(frames).toEqual([{ data: "line1\nline2" }]);
  });

  it("strips only one leading space after the colon", () => {
    const { frames } = parseSseBuffer("data:  two-spaces\n\n");
    expect(frames[0].data).toBe(" two-spaces");
  });

  it("drops frames that carry no data (e.g. a lone comment block)", () => {
    const { frames, rest } = parseSseBuffer(": just a comment\n\n");
    expect(frames).toEqual([]);
    expect(rest).toBe("");
  });
});
