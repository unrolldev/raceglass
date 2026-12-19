# Codex Evidence Pack · Raceglass

[Public repository and history](https://github.com/unrolldev/raceglass/commits/main/) · [Live app](https://unrolldev.github.io/raceglass/) · [Demo and runnable release](https://github.com/unrolldev/raceglass/releases/tag/v1.0.0) · [AGENTS.md](../AGENTS.md)

**Problem.** How do you make a checkout race reproducible when a row-level constraint never fires? Two workers can each sell the last seat, each writing the same valid zero. A test that checks only final stock misses the second promise.

**Build record.** The participant requested a complete original contest project and authorized creating and pushing a repository. Codex researched the challenge, proposed the problem and implemented the project in one working session. This record summarizes actions and decisions. It does not claim separate human prompts for each stage, external user research or workshop attendance.

## Model and effort

The Codex desktop session reported `gpt-6.3-astra` with reasoning effort `high`. That setting applied throughout all eight stages below. No model changes, separate model calls in the application, token savings or timing benchmarks are claimed.

The hard decisions were which histories may be merged without losing schedules, how to distinguish a genuine fix from blanket rejection, and how to verify the model independently. For exact counts, SQL results, layout checks and deployment status the session delegated measurement to deterministic tools. Formatting and capture used scripts. No inference is needed to reproduce an ordering or verify a release.

## Eight stages

These are the project’s stage labels, mapped from Understand through Automate in the [challenge brief](https://www.geeksforgeeks.org/build-with-codex-access-code).

| Stage | Codex work and decision | Evidence |
| --- | --- | --- |
| 1 · Understand | Read the challenge and inspected the empty workspace. Chose a concrete failure invisible to a nonnegative-stock check. Defined acceptance criteria before implementation. | [Initial brief](plan.md) · [first commit](https://github.com/unrolldev/raceglass/commit/f6c44f8) |
| 2 · Plan | Bounded the problem to 2–4 callers and one autocommit row. Preserved declined attempts as schedule slots so comparisons stay aligned. Wrote contributor rules to keep SQL independent of the model. | [AGENTS.md](../AGENTS.md) · [scope and non-goals](plan.md) |
| 3 · Build | Implemented an immutable transition model, memoized path counts, rank and unrank, a browser timeline, share links and Python generation. | [Engine](../src/model.ts) · [implementation commit](https://github.com/unrolldev/raceglass/commit/4b6367c) |
| 4 · Debug | Reduced a failing run to an adjacent pair via legal swaps toward a serial control. Inspected a phone screenshot and replaced a clipped horizontal timeline with a vertical layout. | [Critical-pair code](../src/model.ts) · [phone result](raceglass-390.png) · [UI commit](https://github.com/unrolldev/raceglass/commit/4fecce2) |
| 5 · Test | Compared browser state after every step with SQLite in the SQL inspector. Exercised generated Python on separate connections. Verified both a known failure and a serial control. | [Model and mutation tests](../tests/model.test.ts) · [browser tests](../tests/replay.spec.ts) |
| 6 · Review | Looked for false positives, false fixes, malformed links and failures specific to deployment. Added a reject-all mutation and download recovery. Checked untrusted quantities before placing them in a generated program. | [Review changes](https://github.com/unrolldev/raceglass/commit/0eac683) · [SQL adapter](../src/database.ts) |
| 7 · Ship | Created the public repo with gh, pushed milestones, enabled Pages, packaged the static build and recorded the actual browser with captions. | [First Pages run](https://github.com/unrolldev/raceglass/actions/runs/50496549920) · [release script](../scripts/release.py) · [demo recorder](../scripts/demo.mjs) |
| 8 · Automate | Made pull requests and main pushes run model checks, a production build, an independent SQLite sweep and Chromium tests. Only successful main builds proceed to Pages. | [Workflow](../.github/workflows/verify.yml) · [verification run](https://github.com/unrolldev/raceglass/actions/runs/50496998601) · [report generator](../scripts/report.mjs) |

## Review findings and corrections

- **One adjacent change.** Starting at `ABABAB`, the first passing order along the chosen path is `AAABBB`. Immediately before that, `AABABB` fails. Steps 3 and 4 exchange B’s read and A’s write. The tool claims a one-swap boundary pair, not a globally shortest path from every input.
- **A misleading fix.** A write that refuses everyone conserves inventory. A mutation test replaces the guarded write with that implementation and checks that progress fails.
- **Exhaustive verification cost.** The first full sweep repeatedly wrote a temporary file. It was stopped and replaced by separate connections to a shared in-memory SQLite database, with a temporary file fallback. This allowed the complete four-request sweep to run during development.
- **Live loading.** The initial hosted smoke test timed out waiting five seconds for SQLite while the rest of the app worked. The browser now fetches the module and binary together after page load. A test aborts the binary download and verifies manual recovery. Hosted checks allow for network latency.

## Reproduce the central result

Use Node 24, Python 3.9+ with sqlite3, and a Chromium installation from Playwright.

```sh
npm ci
npm run check
npx playwright install chromium --only-shell
npm run e2e
npm run --silent report
```

[The captured JSON](verification.json) includes the input quantities, critical pairs, number of memoized states and SQLite output. Across all three presets there are 371,300 orderings per strategy. The original write violates the checks in 371,268. The guarded write violates them in zero. The report compares failure totals per preset. Separate tests check the individual states of selected schedules.

The model is deliberately small. It checks one specific read/check/write protocol and does not infer a production failure rate or prove arbitrary application code safe. The Python export provides a place to substitute and test a different reservation query.

## Hosted acceptance

After the download change, all six Playwright cases passed against the public GitHub Pages deployment of commit `0eac683`, including a simulated connection failure and retry. To repeat that run from a POSIX shell, use `DEMO_URL=https://unrolldev.github.io/raceglass/ npm run e2e`.
