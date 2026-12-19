# From an intermittent oversell to a repeatable test

## Understand

A checkout handler reads “one left”, checks the requested quantity, and writes the new count. A second handler can read the same value before the first writes. Even monitoring for negative stock misses the bug. Both customers get a confirmation and the row still says zero.

Random sleeps make a poor regression test. The engineer needs to see precisely which handoff matters, send it to a teammate and reproduce it without a production dump. A second risk is a fix that simply rejects every order.

## Plan

1. Model two to four independent callers and one integer stock row. Each caller reads, checks locally and attempts a write. Count even skipped attempts as scheduling slots, so before and after use the same orderings.
2. Keep the two implementations identical except for the write. Compare a stale assignment with a conditional decrement that checks the affected row count. Count confirmations separately from stock.
3. Enumerate legal orders, preserving each caller's program order. Find a witness, step backwards, compare the exact same order after repair and share it by URL.
4. Check the model against actual SQL. Generate a standalone deterministic Python/SQLite test with separate connections and no sleeps. A deliberately broken implementation must be caught. A serial baseline must pass.
5. Ship a static build, automate verification and retain a reproducible record of what Codex did.

## Acceptance

- With one seat and two buyers, both serial orders succeed with one confirmation. A read/read/check/check/write/write order produces two confirmations. The patch grants exactly one in every order.
- Conservation catches lost decrements even when neither request oversells. Check final progress too. A rejected request must not fit in the remaining stock.
- Input limits, back/forward replay, share round-trip, actual SQL, export and mobile layouts are testable without secrets.
- Model assumes atomic statements and separate autocommit operations, no rollbacks, retries, replenishment or hidden locks. Do not claim to model every database isolation level.
