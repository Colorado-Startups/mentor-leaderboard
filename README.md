# Colorado Mentor Leaderboard

Mentorus is a Hero Agent run by Colorado Startups. It is read-only, powered by AI, can make mistakes, and answers only from Colorado mentor program data ([`Colorado-Startups/brand@v6.1.0`](https://github.com/Colorado-Startups/brand/releases/tag/v6.1.0), Decisions 147 and 151 to 154).

```mermaid
flowchart LR
  M["Official mentor program & hub websites"] --> D["Verified Mentor Directory (A to Z)"]
  D --> MN["Mentorus: Hero Agent run by Colorado Startups"]
  MN --> UI["Core-Register UI (Zero keeper art beside mentor logos)"]
  I["March private D1 log intake"] --> P["Paul verifies Past-Year Time Mentored (# hours)"]
  P --> A["Early April verified ranking + 90-day purge"]
  R["Verified founder ratings (N >= 5)"] --> K["Impact Karma (m=10, C=3.0, 24m decay, top-public)"]
```

## Dual-pillar scoring

| Pillar | Measure | Publication rule |
| --- | --- | --- |
| Time Mentored (`#` hours) | Past-year verified mentoring hours, office hours, and cohort guidance supporting Colorado founders. | March private D1 intake, Paul verifies logs, early April ranking. Raw logs and calendar notes purge ninety days after publication. |
| Impact Karma | Seven world-impact, goodwill, and founder-benefit criteria rated from `1` to `5`. | Verified Colorado Startups account required; one active rating per mentor per account, updatable anytime. Bayesian prior `C = 3.0` with `m = 10`, `24`-month decay half-life, `N >= 5` minimum public quorum, and `top-public` visibility. Anchor: `#rate-karma` (`karma-mentors` / `karma_mentors`) at `https://coloradostartups.org/mentors/rate/#rate-karma`. |

## Core-Register UI standard

| Rule | Purpose |
| --- | --- |
| Core-register UI only | Keeps mentor standings readable as an institutional ledger. |
| Zero keeper art beside marks | Prevents mascot characters from appearing adjacent to mentor program marks. |
| Range or aggregate proof | Publishes verified hour ranges without exposing private calendar logs or session notes. |

## Locked Colorado Startups regions

| Region slug | Domain | Coverage |
| --- | --- | --- |
| `photon-mountain` | `photonmountain.co` | Boulder, Golden, Arvada, west Denver |
| `fluxon-ridge` | `fluxon-ridge.coloradostartups.org` | Colorado Springs, Fountain |
| `plasma-prairie` | `plasma-prairie.coloradostartups.org` | Fort Collins, Loveland, Windsor |
| `neuron-basin` | `neuron-basin.coloradostartups.org` | Fitzsimons, CU Anschutz, RiNo, central and east Denver |
| `graviton-upland` | `graviton-upland.coloradostartups.org` | Denver International Airport corridor through Aurora to Centennial Airport |
| `therma-mesa` | `thermamesa.co` | Durango and Southwest Colorado |
| `zeolite-plateau` | `zeolite-plateau.coloradostartups.org` | Grand Junction, Fruita, and Palisade |

`elsewhere` is the fallback slug for statewide or outside-corridor mentors.

## Editions and status

| Artifact | Entries | Status |
| --- | ---: | --- |
| [2026 directory](data/editions/2026-directory.yaml) | 14 | Unranked `honorees`, alphabetical, published `2026-12-13`. |
| [Impact Karma seed](data/impact-karma/2026-seed.json) | 0 eligible entries | `collecting`, `min_ratings = 5`, `top-public`, no inferred ratings. |
| Verified April hours edition | Pending March intake | Zero inferred mentoring hour totals in git. |

## Mentorus MCP (`io.github.Colorado-Startups/mentorus`)

**Mentorus is a Hero Agent run by Colorado Startups. It is read-only, powered by AI, can make mistakes, and answers only from Colorado mentor program data.** Its tools are read-only: `search_mentors`, `mentor_profile`, `top_community_mentors`, `mentor_impact_karma`, and `mentor_quadrant_summary`.

| Mode | Endpoint or command | Protocol support |
| --- | --- | --- |
| Streamable HTTP (Worker) | `https://coloradostartups.org/mcp/leaderbeard` | Free [Colorado Startups](https://coloradostartups.org/login/) OAuth 2.1 account; dual-spec `2026-07-28` and `2025-06-18`. |
| Local Stdio | `node mcp/stdio-server.ts` | Offline read-only JSON-RPC over stdio against `dist/mentors.json`. |

## Public resources and verification

| Resource | Link |
| --- | --- |
| Public Project Board | [Mentor Leaderboard (#44)](https://github.com/orgs/Colorado-Startups/projects/44) |
| Repository Issues | [Bugs & Prioritized Queue](https://github.com/Colorado-Startups/mentor-leaderboard/issues) |
| Visual Wiki | [Home](docs/wiki/Home.md) |
| Scoring Spec | [Dual-Pillar Scoring](docs/wiki/Dual-Pillar-Scoring.md) |
| MCP Guide | [Mentorus MCP](docs/wiki/Mentorus-MCP.md) |
| Rubric | [rubric/tracks.json](rubric/tracks.json) |
| Mentor catalog | [data/mentors/](data/mentors/) |

```sh
npx tsc --noEmit
node tools/checks.ts --self-test
node tools/checks.ts
node scripts/validate_and_build.ts --self-test
node scripts/validate_and_build.ts --check
node scripts/generate_wiki.ts --check
node --test scripts/test_mentors.ts
node --test mcp/test-stdio.ts
node --test worker/test/worker.test.ts
```
