# Contributing

Thank you for helping keep the Colorado Mentor Leaderboard accurate and transparent.

## Contribution rules

| Rule | Detail |
| --- | --- |
| First-party HTTPS | Mentor records under `data/mentors/` must cite official first-party HTTPS websites in `sources`. Optional `geo_source` may cite the mentor's own domain or a verified first-party, public chamber, nonprofit, or government record allowlisted in `APPROVED_PUBLIC_GEO_HOSTS`. |
| No private data | Never commit session logs, calendar invites, email addresses, or unverified hour figures. |
| Core-Register UI | Keep public mentor pages strictly core-register UI with zero keeper art beside mentor marks. |
| Commit sign-off | Sign off every commit with `git commit -s` for the DCO check. |
| Agent disclosure | Disclose AI agent assistance in the pull request description. |

## Local checks

```sh
npx tsc --noEmit
node tools/checks.ts --self-test
node tools/checks.ts
node scripts/validate_and_build.ts --self-test
node scripts/validate_and_build.ts --check
node --test scripts/test_mentors.ts
node --test mcp/test-stdio.ts
node --test worker/test/worker.test.ts
```

Run `node scripts/validate_and_build.ts` to regenerate `dist/` after updating `data/mentors/` or `rubric/tracks.json`.
