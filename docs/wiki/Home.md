# 🧑‍🏫 Mentor Leaderboard Wiki (`Mentorus`)

Mentorus is a Hero Agent run by Colorado Startups. It is read-only, powered by AI, can make mistakes, and answers only from Colorado mentor program data.

```mermaid
flowchart LR
  DIR["🧑‍🏫 14 Verified Mentors<br/>(A to Z, First-Party HTTPS)"] --> CFG["⚙️ leaderboard.config.yaml<br/>+ product.lock (Leaderbeard)"]
  IN["🌱 March Private D1 Intake<br/>Past-Year Time Mentored (# hours)<br/>+ Verified Account & Turnstile Ratings"] -->|"Maintainer Verifies"| PUB["🏆 April Public Reveal<br/>Verified Ranges + 24m Decay Bayesian"]
  PUB --> PURGE["🧹 90-Day Worker Purge<br/>Raw Session Logs Deleted"]
  PUB --> WEB["🌐 coloradostartups.org/mentors/<br/>Core-Register UI (Zero keeper art beside marks)"]
  PUB --> MCP["🤖 Dual-Spec Mentorus /mcp<br/>2026-07-28 + 2025-06-18"]
  classDef priv fill:#FEF2F2,stroke:#DC2626,color:#7F1D1D
  classDef pub fill:#ECFDF5,stroke:#059669,color:#065F46
  classDef mcp fill:#F5F3FF,stroke:#7C3AED,color:#4C1D95
  class IN,PURGE priv
  class DIR,CFG,PUB,WEB pub
  class MCP mcp
```

## 📚 Wiki Pages

| Page | Covers |
| --- | --- |
| [Home](Home) | Dataset snapshot, regions, mentor types, headquarters, architecture guards, and Board `#44` links |
| [Dual-Pillar Scoring](Dual-Pillar-Scoring) | Past-year verified Time Mentored (`# hours`), 90-day raw log purge, and 7-criteria Bayesian World Impact Karma |
| [Mentorus MCP](Mentorus-MCP) | Dual-spec `2026-07-28` (`server/discover`) and `2025-06-18` (`initialize`), stdio, and OIDC registry |

## 📊 Dataset Snapshot

| Metric | Value |
| --- | --- |
| Current edition | `2026-directory` (unranked `honorees`, A to Z) |
| Verified mentor programs | 14 |
| First-party official sources | 14 |
| Street-pinned coordinates | 12 / 14 |
| Mentor types | 9 |
| Distinct Colorado headquarters | 5 |
| Impact Karma | `collecting` (0 entries, quorum `N >= 5`, `top-public`) |
| Next verified reveal | Early April verified edition ranking mentor programs by past-year verified Colorado mentoring hours (`#`). |
| Upstream engine pin | `Colorado-Startups/leaderbeard@6690987` |

## 🗺️ Regions

| Region | Programs |
| --- | ---: |
| `photon-mountain` | 7 |
| `fluxon-ridge` | 3 |
| `plasma-prairie` | 2 |
| `neuron-basin` | 1 |
| `graviton-upland` | 0 |
| `therma-mesa` | 1 |
| `zeolite-plateau` | 0 |
| `elsewhere` | 0 |

## 🧑‍🏫 Mentor Types

| Mentor Type | Programs |
| --- | ---: |
| `sbdc-office` | 3 |
| `fellowship-program` | 2 |
| `incubator-network` | 2 |
| `mentor-network` | 2 |
| `accelerator-program` | 1 |
| `civic-nonprofit` | 1 |
| `mentor-program` | 1 |
| `peer-network` | 1 |
| `university-accelerator` | 1 |

## 🏙️ Headquarters

Cities with 2 or more listed programs across 5 distinct headquarters.

| City | Programs |
| --- | ---: |
| Boulder | 4 |
| Denver | 4 |
| Colorado Springs | 3 |
| Fort Collins | 2 |

## 🏗️ Architecture & Guards

| Layer | Role | Guard |
| --- | --- | --- |
| Single live host | `coloradostartups.org` (`coloradostartups-site` Worker + `coloradostartups` D1) | Canonical feed published from `dist/mentors.json` and `dist/stats.json` |
| Core-Register UI | Institutional ledger presentation on `coloradostartups.org/mentors/` | Zero keeper art beside mentor program marks |
| Reference template (`worker/`) | Reusable Cloudflare Worker + D1 template | `90`-day raw log purge and zero private calendar notes in git |
| Community config (`leaderboard.config.yaml`) | `mentors` topic, `Mentorus` Hero Agent, March intake, April reveal | `90`-day raw purge, `C = 3.0`, `m = 10`, `24`-month decay, `top-public` |
| Dual-spec MCP (`mcp/`) | `https://coloradostartups.org/mcp/mentorus` (`io.github.Colorado-Startups/mentorus`) | `2026-07-28` + `2025-06-18`, offline `mcp/stdio-server.ts` |
| Automated wiki mirror | `.github/workflows/wiki.yml` | Mirrors `docs/wiki/` on every push to `main` touching `docs/wiki/**` |
| `#rate-karma` quest hook | `karma-mentors` (`karma_mentors` in D1) | Verified Colorado Startups account required; one active rating per mentor per account, updatable anytime, at `https://coloradostartups.org/mentors/rate/#rate-karma` |

## 🎯 Project Board & Trackers

| Tracker | Link |
| --- | --- |
| Board `#44` | [Mentor Leaderboard Project Board](https://github.com/orgs/Colorado-Startups/projects/44) |
| Issue `#7` | [Run March 2027 verified past-year Colorado mentoring hours intake for April reveal](https://github.com/Colorado-Startups/mentor-leaderboard/issues/7) |
| Issue `#8` | [Publish Bayesian 7-criteria Mentor Karma once N >= 5 quorum is met](https://github.com/Colorado-Startups/mentor-leaderboard/issues/8) |
| Verification and 90-day purge runbook | [ops/runbooks/promote-submissions.md](https://github.com/Colorado-Startups/website/blob/main/ops/runbooks/promote-submissions.md) |
| All Issues | [Repository Issues](https://github.com/Colorado-Startups/mentor-leaderboard/issues) |
| Live leaderboard | [coloradostartups.org/mentors/](https://coloradostartups.org/mentors/) |
| Upstream engine | [Leaderbeard Wiki](https://github.com/Colorado-Startups/leaderbeard/wiki) |
| Guildalf Community Gate | [Project #30](https://github.com/orgs/Colorado-Startups/projects/30) |
