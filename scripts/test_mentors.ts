#!/usr/bin/env node
// Unit tests for Mentor Leaderboard directory, past-year Time Mentored (# hours) rubric, and Impact Karma scoring.
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { writeOrCheckWiki } from "./generate_wiki.ts";
import {
  AGGREGATORS,
  bayesianScore,
  build,
  CRITERIA,
  decayedWeightedMean,
  eligibleImpactKarma,
  firstPartyHost,
  isTierPublic,
  loadYaml,
  recencyDecayWeight,
  REGION_SLUGS,
  ROOT,
  tierForScore,
  validateEdition,
  validateMentor,
  validateTracks,
  type MentorRecord,
} from "./validate_and_build.ts";

const sampleRecord = loadYaml(join(ROOT, "data/mentors/score-denver.yaml"));
const tracksDoc = JSON.parse(readFileSync(join(ROOT, "rubric/tracks.json"), "utf8")) as Record<string, unknown>;

function clone<T>(value: T): T {
  return structuredClone(value);
}

test("mentor catalog build and schema validation (14+ verified mentor programs)", () => {
  const count = build(ROOT, { check: true });
  assert.ok(count >= 14, `expected at least 14 mentors, got ${count}`);
  assert.equal(validateMentor(sampleRecord, "score-denver.yaml"), "denver.score.org");

  const badCases: Array<[string, unknown]> = [
    ["mentor_type", "unknown"],
    ["focus_areas", ["pay-to-play"]],
    ["description", "Mentored 3 startups."],
    ["description", "No trailing period"],
  ];
  for (const [field, bad] of badCases) {
    const record = clone(sampleRecord);
    record[field] = bad;
    assert.throws(() => validateMentor(record, "score-denver.yaml"), Error, field);
  }
});

test("locked region slugs cover all 6 corridors plus elsewhere", () => {
  const expected = new Set([
    "photon-mountain",
    "space-peak",
    "fusion-canyon",
    "genome-basin",
    "aero-plateau",
    "therma-caldera",
    "helios-mesa",
    "elsewhere",
  ]);
  assert.deepEqual(REGION_SLUGS, expected);
  for (const slug of [...expected].sort()) {
    const record = clone(sampleRecord);
    record.region = slug;
    assert.equal(validateMentor(record, "score-denver.yaml"), "denver.score.org");
  }
  for (const bad of ["front-range", "", ["photon-mountain"]]) {
    const record = clone(sampleRecord);
    record.region = bad;
    assert.throws(() => validateMentor(record, "score-denver.yaml"), Error);
  }
});

test("aggregators forbidden and first-party HTTPS domain enforced", () => {
  for (const host of AGGREGATORS) {
    const record = clone(sampleRecord);
    record.sources = [`https://www.${host}/in/score-denver`];
    assert.throws(() => validateMentor(record, "score-denver.yaml"), Error, host);
  }
  const wrongDomain = clone(sampleRecord);
  wrongDomain.sources = ["https://other-mentor.invalid/"];
  assert.throws(() => validateMentor(wrongDomain, "score-denver.yaml"), Error);
  assert.throws(() => firstPartyHost("http://denver.score.org/"), Error);
});

test("duplicate mentor website host is rejected", () => {
  const folder = mkdtempSync(join(tmpdir(), "mentor-dup-"));
  try {
    cpSync(join(ROOT, "data"), join(folder, "data"), { recursive: true });
    cpSync(join(ROOT, "rubric"), join(folder, "rubric"), { recursive: true });
    const targetPath = join(folder, "data/mentors/exponential-impact.yaml");
    const updated = readFileSync(targetPath, "utf8")
      .replaceAll("https://www.exponentialimpact.com/", "https://denver.score.org/mentors")
      .replaceAll("https://exponentialimpact.com/privacy-policy/", "https://denver.score.org/privacy-policy/");
    writeFileSync(targetPath, updated, "utf8");
    assert.throws(() => build(folder, { check: true }), /duplicate mentor website host/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test("rubric tracks, Bayesian world-impact karma math, and edition validation hold", () => {
  const validated = validateTracks(tracksDoc);
  assert.equal(validated.tracks[0].window_years, 1);
  assert.equal(validated.tracks[0].unit, "hours");
  assert.equal(Object.values(CRITERIA).reduce((a, b) => a + b, 0), 100);

  const highScore = eligibleImpactKarma(
    Array.from({ length: 6 }, () => ({
      monthsAgo: 0,
      ratings: {
        world_impact: 5,
        goodwill_generosity: 5,
        founder_benefit: 5,
        actionable_guidance: 5,
        colorado_commitment: 5,
        responsiveness: 5,
        inclusivity_trust: 5,
      },
    })),
    tracksDoc,
  );
  assert.ok(highScore !== null);
  assert.equal(highScore.tier.id, "basecamp-ally");
  assert.equal(Math.round(bayesianScore(5, 6, 10, 3) * 1000) / 1000, highScore.score);
  assert.equal(recencyDecayWeight(24), 0.5);
  assert.equal(decayedWeightedMean([]), null);
  assert.equal(tierForScore(4.6).id, "peak-backer");
  assert.equal(isTierPublic(tierForScore(2.2), 10, "top-public"), false);

  const edition = loadYaml(join(ROOT, "data/editions/2026-directory.yaml"));
  const mentors = { [String(sampleRecord.id)]: sampleRecord as unknown as MentorRecord };
  assert.throws(() => validateEdition(edition, mentors), /alphabetically/);
});

test("optional geo fields validate approved public geo_source hosts and reject unapproved hosts", () => {
  const rec = clone(sampleRecord);
  rec.address = "1777 Broadway, Boulder, Colorado 80302";
  rec.lat = 40.015558;
  rec.lon = -105.279297;
  rec.geo_source = "https://sbdc.colorado.gov/boulder";
  assert.equal(validateMentor(rec, "score-denver.yaml"), "denver.score.org");

  const sbaRec = clone(rec);
  sbaRec.geo_source = "https://www.sba.gov/district/colorado";
  assert.equal(validateMentor(sbaRec, "score-denver.yaml"), "denver.score.org");

  const scoreParentRec = clone(rec);
  scoreParentRec.geo_source = "https://www.score.org/co/denver-wy";
  assert.equal(validateMentor(scoreParentRec, "score-denver.yaml"), "denver.score.org");

  const badGeo = clone(rec);
  badGeo.geo_source = "https://other-unapproved.invalid/profile";
  assert.throws(() => validateMentor(badGeo, "score-denver.yaml"), /geo_source must be an official mentor or public record/);

  const thirdPartySource = clone(rec);
  thirdPartySource.sources = ["https://sbdc.colorado.gov/boulder"];
  assert.throws(() => validateMentor(thirdPartySource, "score-denver.yaml"), /sources must be official mentor domains/);

  const unpaired = clone(rec);
  delete unpaired.lat;
  assert.throws(() => validateMentor(unpaired, "score-denver.yaml"), /lat and lon must appear together/);

  const badLat = clone(rec);
  badLat.lat = 95;
  assert.throws(() => validateMentor(badLat, "score-denver.yaml"), /invalid lat/);
});

test("wiki files exist, stay synced with generator, and carry Mentorus disclosure", () => {
  assert.deepEqual(writeOrCheckWiki(ROOT, true), []);

  const lock = JSON.parse(readFileSync(join(ROOT, "product.lock"), "utf8")) as { commit: string };
  const shortCommit = lock.commit.slice(0, 7);
  const disclosure =
    "Mentorus is a Hero Agent run by Colorado Startups. It is read-only, powered by AI, can make mistakes, and answers only from Colorado mentor program data.";

  for (const name of ["Home.md", "_Sidebar.md", "Dual-Pillar-Scoring.md", "Mentorus-MCP.md"]) {
    const filePath = join(ROOT, "docs", "wiki", name);
    assert.doesNotThrow(() => readFileSync(filePath, "utf8"), `missing wiki file: ${name}`);
    const content = readFileSync(filePath, "utf8");
    if (name !== "_Sidebar.md") {
      assert.ok(content.includes(disclosure), name);
    }
    assert.ok(!/3-year|3-yr/i.test(content), `stale 3-year wording in ${name}`);
    assert.ok(!/[\u2013\u2014]/.test(content), `em or en dash in ${name}`);
  }

  const home = readFileSync(join(ROOT, "docs", "wiki", "Home.md"), "utf8");
  assert.ok(home.includes("14"));
  assert.ok(home.includes(shortCommit));
  assert.ok(home.includes("#rate-karma"));

  const scoring = readFileSync(join(ROOT, "docs", "wiki", "Dual-Pillar-Scoring.md"), "utf8");
  assert.ok(scoring.includes("World Impact, Goodwill & Community Benefit"));
  assert.ok(scoring.includes("#rate-karma"));
});

test("wiki generator is deterministic and detects missing or stale files", () => {
  const folder = mkdtempSync(join(tmpdir(), "mentor-wiki-"));
  try {
    cpSync(join(ROOT, "dist"), join(folder, "dist"), { recursive: true });
    cpSync(join(ROOT, "data", "impact-karma"), join(folder, "data", "impact-karma"), { recursive: true });
    cpSync(join(ROOT, "product.lock"), join(folder, "product.lock"));

    const missing = writeOrCheckWiki(folder, true);
    assert.equal(missing.length, 2);
    assert.ok(missing[0]?.includes("docs/wiki/Home.md: missing"));
    assert.ok(missing[1]?.includes("docs/wiki/_Sidebar.md: missing"));

    assert.deepEqual(writeOrCheckWiki(folder, false), []);
    const firstHome = readFileSync(join(folder, "docs", "wiki", "Home.md"), "utf8");
    const firstSidebar = readFileSync(join(folder, "docs", "wiki", "_Sidebar.md"), "utf8");

    assert.deepEqual(writeOrCheckWiki(folder, false), []);
    assert.equal(readFileSync(join(folder, "docs", "wiki", "Home.md"), "utf8"), firstHome);
    assert.equal(readFileSync(join(folder, "docs", "wiki", "_Sidebar.md"), "utf8"), firstSidebar);
    assert.deepEqual(writeOrCheckWiki(folder, true), []);

    writeFileSync(join(folder, "docs", "wiki", "Home.md"), `${firstHome}drift\n`, "utf8");
    const staleHome = writeOrCheckWiki(folder, true);
    assert.equal(staleHome.length, 1);
    assert.ok(staleHome[0]?.includes("docs/wiki/Home.md: stale"));

    writeFileSync(join(folder, "docs", "wiki", "Home.md"), firstHome, "utf8");
    writeFileSync(join(folder, "docs", "wiki", "_Sidebar.md"), `${firstSidebar}drift\n`, "utf8");
    const staleSidebar = writeOrCheckWiki(folder, true);
    assert.equal(staleSidebar.length, 1);
    assert.ok(staleSidebar[0]?.includes("docs/wiki/_Sidebar.md: stale"));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
