# Working on Raceglass

Raceglass answers one question. Can concurrent callers promise more of a resource than exists?

- Start with docs/plan.md. Keep the scheduling engine pure, deterministic and independent of React, SQLite and the DOM.
- Treat pasted and shared cases as untrusted data. Accept bounded integers only. Never execute user code or interpolate user input into SQL.
- Keep the browser engine, SQLite verifier and standalone Python reproducer independent enough to catch disagreements. Test a known broken schedule as well as a passing fix. Preserve request order within a caller.
- Report counts as orderings, never as production probabilities. Distinguish checking a model from certifying a real service.
- Run npm run check before a release. Run npm run e2e with Chromium installed after UI or database changes. Check narrow screens and keyboard controls.
- No analytics, cloud credentials, external fonts or runtime account requirement. Keep deployment compatible with a GitHub Pages subpath.
- Record meaningful changes and checks in docs/evidence.md. Do not invent prompts, results, model switches or workshop attendance.
