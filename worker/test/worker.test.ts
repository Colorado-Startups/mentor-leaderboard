#!/usr/bin/env node
// Unit tests for the Mentorus Cloudflare Worker (Core-Register UI, JSON feeds, dual-spec /mcp, and tiers).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import type { ImpactKarmaSeed, MentorDirectoryBundle } from "../../mcp/core.ts";
import { createWorkerApp, type StatsBundle } from "../src/index.ts";
import { isTierPublic, recencyDecayWeight, tierForScore } from "../src/tiers.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const distMentors = JSON.parse(readFileSync(path.join(root, "dist/mentors.json"), "utf8")) as MentorDirectoryBundle;
const distStats = JSON.parse(readFileSync(path.join(root, "dist/stats.json"), "utf8")) as StatsBundle;
const distKarma = JSON.parse(readFileSync(path.join(root, "dist/impact-karma.json"), "utf8")) as ImpactKarmaSeed;

test("worker renders Core-Register UI (zero keeper art) and serves JSON bundles", async () => {
  const app = createWorkerApp(distMentors, distStats, distKarma);
  const html = await (await app.fetch(new Request("https://mentorus.example.com/"))).text();
  assert.match(html, /Colorado Mentor Leaderboard/);
  assert.match(html, /Core-Register UI only/);
  assert.match(html, /Mentorus is a Hero Agent run by Colorado Startups\. It is read-only, powered by AI/);
  assert.match(html, /#001970/);
  assert.ok(!/<img|<svg/i.test(html), "Core-Register UI must include zero keeper art beside mentor marks");
  assert.equal((html.match(/id="rate-karma"/g) ?? []).length, 1);
  assert.ok(html.includes('data-quest-key="karma-mentors"'));
  assert.ok(html.includes('data-member-quest-id="karma_mentors"'));
  assert.ok(html.includes('data-fast-path="verified-member"'));
  assert.ok(html.includes("https://coloradostartups.org/mentors/rate/#rate-karma"));
  assert.ok(html.includes("verified Colorado Startups account"));
  assert.ok(html.includes("one rating per mentor"));
  assert.ok(html.includes("update it anytime"));
  assert.equal(html.includes("anonymous raters confirm"), false);
  assert.equal(html.includes("Turnstile"), false);

  const mentorsRes = await app.fetch(new Request("https://mentorus.example.com/mentors.json"));
  assert.equal(mentorsRes.status, 200);
  const payload = (await mentorsRes.json()) as MentorDirectoryBundle;
  assert.ok(Array.isArray(payload.mentors) && payload.mentors.length >= 14);

  const statsRes = await app.fetch(new Request("https://mentorus.example.com/stats.json"));
  assert.equal(statsRes.status, 200);

  const karmaRes = await app.fetch(new Request("https://mentorus.example.com/impact-karma.json"));
  assert.equal(karmaRes.status, 200);

  const rfcRes = await app.fetch(
    new Request("https://mentorus.example.com/.well-known/oauth-protected-resource"),
  );
  assert.equal(rfcRes.status, 200);
  const rfcBody = (await rfcRes.json()) as { resource: string; scopes_supported: string[] };
  assert.equal(rfcBody.resource, "https://mentorus.example.com/mcp/mentorus");
  assert.deepEqual(rfcBody.scopes_supported, ["mcp:read"]);

  const sseRes = await app.fetch(
    new Request("https://mentorus.example.com/mcp", { headers: { Accept: "text/event-stream" } }),
  );
  assert.equal(sseRes.status, 405);
});

test("worker handles dual-spec Streamable HTTP /mcp and /mcp/mentorus calls (2026-07-28 + 2025-06-18)", async () => {
  const app = createWorkerApp(distMentors, distStats, distKarma);
  const disc = await app.fetch(new Request("https://mentorus.example.com/mcp/mentorus"));
  assert.equal(disc.status, 200);
  const discJson = (await disc.json()) as { id: string; protocols: string[] };
  assert.equal(discJson.id, "io.github.Colorado-Startups/mentorus");
  assert.ok(discJson.protocols.includes("2026-07-28"));
  assert.ok(discJson.protocols.includes("2025-06-18"));
  assert.ok(!discJson.protocols.includes("2024-11-05"), "HTTP worker must not advertise unimplemented 2024-11-05 SSE");

  const discoverRpc = await app.fetch(
    new Request("https://mentorus.example.com/mcp/mentorus", {
      method: "POST",
      headers: { "Content-Type": "application/json", "MCP-Protocol-Version": "2026-07-28" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "server/discover" }),
    }),
  );
  assert.equal(discoverRpc.status, 200);
  const discRpcBody = (await discoverRpc.json()) as {
    result: { resultType?: string; ttlMs?: number; cacheScope?: string };
  };
  assert.equal(discRpcBody.result.resultType, "complete");
  assert.equal(discRpcBody.result.ttlMs, 300_000);
  assert.equal(discRpcBody.result.cacheScope, "public");

  const rpc = await app.fetch(
    new Request("https://mentorus.example.com/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json", "MCP-Protocol-Version": "2026-07-28" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    }),
  );
  assert.equal(rpc.status, 200);
  const rpcBody = (await rpc.json()) as {
    result: { tools: unknown[]; resultType?: string; ttlMs?: number; cacheScope?: string };
  };
  assert.equal(rpcBody.result.tools.length, 5);
  assert.equal(rpcBody.result.resultType, "complete");
  assert.equal(rpcBody.result.ttlMs, 300_000);
  assert.equal(rpcBody.result.cacheScope, "public");

  const legacyRpc = await app.fetch(
    new Request("https://mentorus.example.com/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json", "MCP-Protocol-Version": "2025-06-18" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/list" }),
    }),
  );
  const legacyBody = (await legacyRpc.json()) as { result: Record<string, unknown> };
  assert.equal("resultType" in legacyBody.result, false);

  const oversized = await app.fetch(
    new Request("https://mentorus.example.com/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "x".repeat(70_000),
    }),
  );
  assert.equal(oversized.status, 413);

  const bigBatch = await app.fetch(
    new Request("https://mentorus.example.com/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([
        ...Array.from({ length: 20 }, (_, i) => ({ jsonrpc: "2.0", id: i + 1, method: "ping" })),
        { jsonrpc: "2.0", method: "notifications/initialized" },
      ]),
    }),
  );
  assert.equal(bigBatch.status, 200);
  const batchErrs = (await bigBatch.json()) as Array<{ id: number; error?: { code: number } }>;
  assert.equal(Array.isArray(batchErrs), true);
  assert.equal(batchErrs.length, 20);
  assert.deepEqual(
    batchErrs.map((e) => e.id),
    Array.from({ length: 20 }, (_, i) => i + 1),
  );
  assert.ok(batchErrs.every((e) => e.error?.code === -32600));

  const notifOnlyBatch = await app.fetch(
    new Request("https://mentorus.example.com/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Array.from({ length: 21 }, () => ({ jsonrpc: "2.0", method: "ping" }))),
    }),
  );
  assert.equal(notifOnlyBatch.status, 202);

  const primitiveBatch = await app.fetch(
    new Request("https://mentorus.example.com/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Array.from({ length: 21 }, (_, i) => i + 1)),
    }),
  );
  assert.equal(primitiveBatch.status, 200);
  const primErr = (await primitiveBatch.json()) as { id: null; error?: { code: number } };
  assert.equal(primErr.id, null);
  assert.equal(primErr.error?.code, -32600);

  const malformedNoIdBatch = await app.fetch(
    new Request("https://mentorus.example.com/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([...Array.from({ length: 20 }, () => ({ jsonrpc: "2.0", method: "ping" })), {}]),
    }),
  );
  assert.equal(malformedNoIdBatch.status, 200);
  const malErr = (await malformedNoIdBatch.json()) as { id: null; error?: { code: number } };
  assert.equal(malErr.id, null);
  assert.equal(malErr.error?.code, -32600);

  const mixedBatch = await app.fetch(
    new Request("https://mentorus.example.com/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([
        ...Array.from({ length: 19 }, (_, i) => ({ jsonrpc: "2.0", id: i + 1, method: "ping" })),
        { jsonrpc: "2.0", method: "ping" },
        {},
      ]),
    }),
  );
  assert.equal(mixedBatch.status, 200);
  const mixedErrs = (await mixedBatch.json()) as Array<{ id: number | null; error?: { code: number } }>;
  assert.equal(mixedErrs.length, 20);
  assert.deepEqual(
    mixedErrs.map((e) => e.id),
    [...Array.from({ length: 19 }, (_, i) => i + 1), null],
  );
});

test("tier rubric, 24-month decay, and XSS guard behave correctly", async () => {
  assert.equal(tierForScore(4.6).id, "peak-backer");
  assert.equal(tierForScore(2.2).id, "rocky-path");
  assert.equal(recencyDecayWeight(24), 0.5);
  assert.equal(isTierPublic(tierForScore(4.6), 4), false);
  assert.equal(isTierPublic(tierForScore(4.6), 5), true);
  assert.equal(isTierPublic(tierForScore(2.2), 10, "top-public"), false);
  assert.equal(isTierPublic(tierForScore(2.2), 10, "full-public"), true);

  const app = createWorkerApp(
    {
      edition: "2026-directory",
      kind: "honorees",
      mentors: [
        {
          id: "xss-mentor",
          name: "Unsafe Test",
          website: "javascript:alert(1)",
          hq_city: "Denver",
          region: "photon-mountain",
          mentor_type: "mentor-network",
          focus_areas: ["founder-coaching"],
          description: "Test entry.",
          sources: ["https://mentor.example.com/"],
        },
      ],
    },
    {
      edition: "2026-directory",
      mentor_count: 1,
      regions: { "photon-mountain": 1 },
      mentor_types: { "mentor-network": 1 },
    },
    distKarma,
  );
  const html = await (await app.fetch(new Request("https://mentorus.example.com/"))).text();
  assert.ok(!html.includes("javascript:alert(1)"));
});
