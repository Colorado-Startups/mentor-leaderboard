#!/usr/bin/env node
// Stdio integration tests for Mentorus dual-spec MCP (2026-07-28 + 2025-06-18).
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { test } from "node:test";

const REGION_SLUGS = [
  "photon-mountain",
  "fluxon-ridge",
  "plasma-prairie",
  "neuron-basin",
  "graviton-upland",
  "therma-mesa",
  "zeolite-plateau",
  "elsewhere",
] as const;

interface JsonRpcReply {
  jsonrpc: string;
  id: number | null;
  result?: {
    isError?: boolean;
    resultType?: string;
    ttlMs?: number;
    cacheScope?: string;
    protocolVersion?: string;
    supportedVersions?: string[];
    instructions?: string;
    serverInfo?: { id: string; name: string; version: string; description: string };
    tools?: Array<{
      name: string;
      description: string;
      inputSchema: { properties: { region?: { enum: string[] } } };
    }>;
    content?: Array<{ type: string; text: string }>;
  };
  error?: { code: number; message: string };
}

interface Waiter {
  resolve: (msg: JsonRpcReply | JsonRpcReply[]) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

function startServer(serverPath = "mcp/stdio-server.ts") {
  const child = spawn(process.execPath, [serverPath], {
    stdio: ["pipe", "pipe", "pipe"],
  });
  const replies = new Map<number, Waiter>();
  let buffer = "";
  let stderr = "";
  let exitError: Error | null = null;
  let id = 0;

  const failPending = (reason: string) => {
    if (!exitError) exitError = new Error(reason);
    for (const [key, waiter] of replies) {
      clearTimeout(waiter.timer);
      replies.delete(key);
      waiter.reject(exitError);
    }
  };

  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk: string) => {
    stderr += chunk;
  });

  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    while (buffer.includes("\n")) {
      const pos = buffer.indexOf("\n");
      const line = buffer.slice(0, pos);
      buffer = buffer.slice(pos + 1);
      if (!line.trim()) continue;
      const msg = JSON.parse(line) as JsonRpcReply | JsonRpcReply[];
      const key = Array.isArray(msg) ? msg[0]?.id : msg.id;
      if (typeof key === "number") {
        const waiter = replies.get(key);
        if (waiter) {
          clearTimeout(waiter.timer);
          replies.delete(key);
          waiter.resolve(msg);
        }
      }
    }
  });

  child.on("error", (err: Error) => failPending(`stdio server failed: ${err.message}`));
  child.on("exit", (code, signal) => {
    const detail = stderr.trim();
    failPending(`stdio server exited (${code ?? "null"}, ${signal ?? "none"})${detail ? `: ${detail}` : ""}`);
  });

  function request(method: string, params: Record<string, unknown> = {}): Promise<JsonRpcReply> {
    if (exitError) return Promise.reject(exitError);
    return new Promise((resolve, reject) => {
      const key = ++id;
      const timer = setTimeout(() => {
        replies.delete(key);
        reject(new Error(`timeout waiting for ${method}`));
      }, 5000);
      replies.set(key, { resolve: resolve as (msg: JsonRpcReply | JsonRpcReply[]) => void, reject, timer });
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: key, method, params })}\n`);
    });
  }

  async function close(): Promise<void> {
    child.stdin.end();
    await new Promise<void>((resolve) => child.once("exit", () => resolve()));
  }

  return { request, close };
}

test("stdio Mentorus server answers discovery, tools/list, and read-only mentor queries", async () => {
  const srv = startServer();
  try {
    const disc = await srv.request("server/discover");
    assert.ok(disc.result?.supportedVersions?.includes("2026-07-28"));
    assert.equal(disc.result?.serverInfo?.name, "mentorus");
    assert.equal(disc.result?.resultType, undefined);

    const init = await srv.request("initialize", { protocolVersion: "2026-07-28" });
    assert.equal(init.result?.protocolVersion, "2026-07-28");
    assert.equal(init.result?.resultType, "complete");

    const listed = await srv.request("tools/list");
    assert.equal(listed.result?.tools?.length, 5);
    assert.equal(listed.result?.resultType, "complete");
    assert.equal(listed.result?.ttlMs, 300_000);
    assert.equal(listed.result?.cacheScope, "public");
    assert.deepEqual(listed.result?.tools?.[0]?.inputSchema.properties.region?.enum, [...REGION_SLUGS]);

    const searched = await srv.request("tools/call", {
      name: "search_mentors",
      arguments: { region: "therma-mesa" },
    });
    assert.equal(searched.result?.resultType, "complete");
    const parsed = JSON.parse(searched.result?.content?.[0]?.text ?? "{}") as {
      disclosure: string;
      count: number;
      mentors: Array<{ id: string }>;
    };
    assert.match(parsed.disclosure, /Mentorus is a Hero Agent run by Colorado Startups\. It is read-only, powered by AI/);
    assert.ok(parsed.count >= 1);
    assert.ok(parsed.mentors.some((m) => m.id === "scape"));
  } finally {
    await srv.close();
  }
});
