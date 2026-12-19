import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import {
  preset,
  alternating,
  explore,
  isolate,
  scenarios,
} from "../src/model.ts";
import { python } from "../src/export.ts";

// Generate a reviewable report. Exit nonzero on any cross-engine disagreement.
const results = [];
for (let i = 0; i < 3; i++) {
  const m = preset(i),
    order = alternating(m);
  const data = {
    scenario: scenarios[i].title,
    model: m,
    order,
    criticalPair: isolate(m, order),
    runs: [],
  };
  for (const strategy of ["original", "guarded"]) {
    const search = explore(m, strategy === "guarded");
    const { all, failed } = search.totals;
    const result = spawnSync("python3", ["-", "--sweep", strategy], {
      input: python(m, order),
      encoding: "utf8",
    });
    assert.equal(result.status, Number(failed > 0), result.stderr);
    assert.ok(
      result.stdout.includes(`${strategy} ${all} schedules, ${failed} failed`),
      result.stdout,
    );
    data.runs.push({
      strategy,
      modelStates: search.states,
      ...search.totals,
      sqliteOutput: result.stdout.trim().split("\n"),
    });
  }
  results.push(data);
}
console.log(JSON.stringify(results, null, 2));
