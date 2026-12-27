# 📊 Dual-Pillar Scoring

Mentorus is a Hero Agent run by Colorado Startups. It is read-only, powered by AI, can make mistakes, and answers only from Colorado mentor program data.

```mermaid
flowchart LR
  L1["Layer 1: Verified Mentor Directory (A to Z, unranked)"] --> Q["2D Time Mentored (#) x Impact Karma Standings"]
  L2["Layer 2: Past-Year Verified Time Mentored (# hours) (March -> April, 90d purge)"] --> Q
  L3["Layer 3: Impact Karma (7 criteria, C=3.0, m=10, 24m decay, N>=5 top-public)"] --> Q
  classDef blue fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A
  classDef green fill:#DCFCE7,stroke:#16A34A,color:#14532D
  class L1,L2,L3 blue
  class Q green
```

## ⏱️ Pillar 1: Past-Year Verified Time Mentored (`#` hours)

| Rule | Policy |
| --- | --- |
| Window | Past year (rolling twelve months) of verified mentoring hours, office hours, and structured cohort guidance supporting Colorado founders |
| Intake month | March via private Cloudflare D1 intake |
| Reveal month | Early April after maintainer verification of qualifying mentorship logs |
| Raw retention | All private session logs, calendar notes, and intake sheets purge `90` days after publication ([`promote-submissions.md`](https://github.com/Colorado-Startups/website/blob/main/ops/runbooks/promote-submissions.md)) |
| Git boundary | Zero raw session logs, calendar notes, or unverified hour totals ever enter this repository |

## ⭐ Pillar 2: Impact Karma (7 Criteria)

| Parameter | Value | Purpose |
| --- | ---: | --- |
| Prior Mean (`C`) | `3.00` | Fixed midpoint so hidden caution rows never shift public standings |
| Shrinkage Weight (`m`) | `10` | Dampens small sample spikes |
| Recency Half-Life | `24` months | Exponential time decay (`0.5^(months/24)`) keeps scores current |
| Public Quorum (`N`) | `5` | Minimum verified ratings required before any tier publishes |
| Visibility Mode | `top-public` | Top `3` positive tiers publish; `< 2.80` tiers stay member-gated on Guildalf |
| Verification | `Account + Turnstile` | Verified Colorado Startups account plus Cloudflare Turnstile |
| Rate Anchor & Quest Hook | `#rate-karma` | `karma-mentors` (`karma_mentors` in D1) at `https://coloradostartups.org/mentors/rate/#rate-karma`; verified Colorado Startups account required (one active rating per mentor per account, updatable anytime) |

### Seven Impact Karma Criteria (`sum = 1.00`)

| Criterion ID | Label | 1 to 5 Scale | Weight |
| --- | --- | --- | ---: |
| `world_impact` | Good-Karma Energy | 1: Self-promoting · 5: Builds founders for the long haul | `0.20` |
| `goodwill_generosity` | No-Strings Generosity | 1: Hidden sales pitch · 5: Gives freely, asks nothing back | `0.20` |
| `founder_benefit` | Real Founder Wins | 1: Nice chat, zero impact · 5: Changed the company trajectory | `0.15` |
| `actionable_guidance` | Unstuck Factor | 1: Vague platitudes · 5: Tactics you can use Monday | `0.15` |
| `colorado_commitment` | Colorado Connector | 1: Siloed · 5: Plugs you into the right locals | `0.10` |
| `responsiveness` | Shows Up | 1: Flakes on office hours · 5: Replies fast, follows through | `0.10` |
| `inclusivity_trust` | Warm, Candid Room | 1: Gatekeeps newcomers · 5: Safe, honest space for all | `0.10` |

### Five Karma Tiers

| Tier ID | Label | Mascot | Score range | Public in `top-public` |
| --- | --- | --- | --- | --- |
| `peak-backer` | Guide Titan | Titan | `4.30` to `5.00` | Yes |
| `basecamp-ally` | Mentor Dwarf | Dwarf | `3.60` to `4.29` | Yes |
| `trail-partner` | Advisor Gnome | Gnome | `2.80` to `3.59` | Yes |
| `rocky-path` | Foggy Gremlin | Gremlin | `2.00` to `2.79` | No (member-gated) |
| `greedy-goblin` | Pitch Goblin | Goblin | `1.00` to `1.99` | No (member-gated) |
