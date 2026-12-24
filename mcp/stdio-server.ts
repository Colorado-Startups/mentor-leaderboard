#!/usr/bin/env node
// Mentorus is an AI-powered Hero Agent run by Colorado Startups. Offline, read-only dual-spec MCP over stdio.
import { readFileSync } from "node:fs";

import {
  createMentorusCore,
  type ImpactKarmaSeed,
  type MentorDirectoryBundle,
} from "./core.ts";

const root = new URL("../", import.meta.url);

let directory: MentorDirectoryBundle;
let impactKarma: ImpactKarmaSeed;
try {
  directory = JSON.parse(
    readFileSync(new URL("dist/mentors.json", root), "utf8"),
  ) as MentorDirectoryBundle;
  impactKarma = JSON.parse(
    readFileSync(new URL("data/impact-karma/2026-seed.json", root), "utf8"),
  ) as ImpactKarmaSeed;
  if (directory.kind !== "honorees" || !Array.isArray(directory.mentors)) {
    throw new Error("invalid directory");
  }
} catch {
  console.error("Mentorus: build the public bundles with node scripts/validate_and_build.ts first.");
  process.exit(1);
}

const core = createMentorusCore(directory, impactKarma);

let buffer = Buffer.alloc(0);
process.stdin.on("data", (chunk: Buffer | string) => {
  const piece = typeof chunk === "string" ? Buffer.from(chunk, "utf8") : chunk;
  buffer = Buffer.concat([buffer, piece]);
  while (true) {
    const end = buffer.indexOf("\n");
    if (end === -1) break;
    const line = buffer.subarray(0, end).toString("utf8").trim();
    buffer = buffer.subarray(end + 1);
    if (!line) continue;
    try {
      const message: unknown = JSON.parse(line);
      const reply = core.handlePayload(message);
      if (reply !== null) {
        process.stdout.write(`${JSON.stringify(reply)}\n`);
      }
    } catch {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } })}\n`,
      );
    }
  }
});
