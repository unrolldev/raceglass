# Raceglass · Submission summary

**Project link**  https://unrolldev.github.io/raceglass/

**Public repository**  https://github.com/unrolldev/raceglass

**Evidence pack**  https://github.com/unrolldev/raceglass/blob/main/docs/evidence.md

**Walkthrough and offline build**  https://github.com/unrolldev/raceglass/releases/tag/v1.0.0

## Short pitch

Two customers hold tickets for seat 12A. The database says zero seats left, so its nonnegative stock check never fires. Raceglass shows exactly how this happens. It finds two executions where swapping one read and one write changes the outcome. You can compare the SQL, test a guarded update across every legal schedule, and export a standalone Python regression test. The browser model and an independent SQLite sweep agree across 371,300 orderings per strategy in the included cases.

## What Codex contributed

Codex researched the challenge, wrote a scoped engineering brief and contributor instructions, built the scheduler and UI, and verified the results against real SQLite execution. It also caught a clipped phone layout, tested a fake fix that rejected every request, added recovery for a failed WebAssembly download, and automated verification and deployment through GitHub Actions. The evidence pack links these decisions to the commit history and reproducible checks.
