import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import initSQL from "sql.js";
import {
  alternating,
  explore,
  preset,
  replay,
  validate,
  parseLink,
  violates,
  legal,
} from "../src/model.ts";
import { runSQL } from "../src/database.ts";
import { python } from "../src/export.ts";

test("the last seat can be sold twice without a negative row", () => {
  const m = preset(0);
  const s = replay(m, "ABABAB", false);
  assert.deepEqual(
    s.map((x) => [x.left, x.confirmed]),
    [
      [1, 0],
      [1, 0],
      [1, 0],
      [1, 0],
      [1, 0],
      [0, 1],
      [0, 2],
    ],
  );
  assert.equal(violates(m, s[6]), true);
  assert.deepEqual(explore(m, false).totals, {
    all: 20,
    failed: 18,
    passed: 2,
  });
  assert.deepEqual(replay(m, "ABABAB", true).at(-1)?.accepted, [true, false]);
  assert.deepEqual(replay(m, "BBBAAA", false).at(-1)?.accepted, [false, true]);
});

test("rank, filtering and multiplicities agree with direct simulation", () => {
  for (const m of [
    preset(0),
    preset(1),
    validate({ stock: 0, wants: [3, 4] }),
    validate({ stock: 7, wants: [4, 2, 6] }),
  ]) {
    for (const atomic of [true, false]) {
      const x = explore(m, atomic);
      const counts = { passed: 0, failed: 0 };
      const all = m.wants.length === 2 ? 20 : 1680;
      for (let i = 0; i < all; i++) {
        const o = x.nth(i),
          f = violates(m, replay(m, o, atomic).at(-1)!) ? "failed" : "passed";
        assert.equal(x.rank(o), i);
        assert.equal(x.rank(o, f), counts[f]);
        assert.equal(x.nth(counts[f]++, f), o);
        assert.equal(x.rank(o, f === "passed" ? "failed" : "passed"), -1);
      }
      assert.deepEqual(x.totals, { all, ...counts });
      if (atomic) assert.equal(counts.failed, 0);
    }
  }
});

test("four callers, conservation even without oversell, and progress", () => {
  const m = preset(2);
  const s = replay(m, alternating(m), false).at(-1)!;
  assert.equal(s.confirmed, m.stock);
  assert.ok(violates(m, s));
  assert.ok(
    violates(m, {
      ...s,
      confirmed: 0,
      left: m.stock,
      accepted: m.wants.map(() => false),
    }),
  );
  assert.deepEqual(explore(m, true).totals, {
    all: 369600,
    failed: 0,
    passed: 369600,
  });
  assert.equal(explore(m, false).totals.passed, 24);
});

test("bounded input and share replay", () => {
  const session = {
    model: preset(1),
    order: "ABCABCABC",
    atomic: true,
    step: 4,
  };
  const link = (v: unknown) => "#" + encodeURIComponent(JSON.stringify(v));
  assert.deepEqual(parseLink(link(session)), session);
  for (const x of [
    { step: 10 },
    { step: 0.1 },
    { order: "ABC" },
    { atomic: "true" },
    { model: null },
    { order: { length: 9 } },
  ]) {
    assert.throws(() => parseLink(link({ ...session, ...x })));
  }
  for (const wants of [
    [1],
    [-1, 1],
    [1, 0],
    [1, 2.4],
    [2, 1000],
    [1, 1, 1, 1, 1],
    null,
  ]) {
    assert.throws(() => validate({ stock: 2, wants }));
  }
  assert.equal(legal(preset(0), "AAABBC"), false);
  assert.throws(() => python(preset(0), 'AAABB"'));
  assert.throws(() => explore(preset(0), true).nth(0, "failed"));
});

test("SQLite agrees at every step for all two-caller schedules and sampled larger cases", async () => {
  const SQL = await initSQL(),
    db = new SQL.Database();
  try {
    for (const m of [
      preset(0),
      preset(1),
      preset(2),
      validate({ stock: 8, wants: [3, 5] }),
      validate({ stock: 0, wants: [3, 5] }),
    ]) {
      for (const atomic of [true, false]) {
        const x = explore(m, atomic);
        for (
          let i = 0;
          i < x.totals.all;
          i += Math.max(1, Math.floor(x.totals.all / 24))
        ) {
          const o = x.nth(i),
            s = replay(m, o, atomic);
          runSQL(db, m, o, atomic).forEach(
            ({ left, confirmed, accepted }, k) => {
              assert.deepEqual(
                { left, confirmed, accepted },
                {
                  left: s[k + 1].left,
                  confirmed: s[k + 1].confirmed,
                  accepted: s[k + 1].accepted,
                },
              );
            },
          );
        }
      }
    }
  } finally {
    db.close();
  }
});

test("standalone Python regression goes red for stale write, green for guarded and serial", () => {
  const input = python(preset(0), "ABABAB");
  const out = spawnSync("python3", ["-"], { input, encoding: "utf8" });
  assert.equal(out.status, 1);
  assert.match(out.stderr, /FAIL: test_selected_original/);
  assert.match(out.stderr, /failures=1\)/);
  execFileSync("python3", ["-", "Regression.test_selected_guarded"], {
    input,
    stdio: "pipe",
  });
  execFileSync("python3", ["-"], {
    input: python(preset(0), "AAABBB"),
    stdio: "pipe",
  });
});

import { isolate } from "../src/model.ts";
test("critical pair differs by a single legal adjacent swap", () => {
  for (const m of [preset(0), preset(1), preset(2)]) {
    const search = explore(m, false);
    for (
      let n = 0;
      n < search.totals.failed;
      n += Math.max(1, Math.floor(search.totals.failed / 250))
    ) {
      const { before, after, index } = isolate(m, search.nth(n, "failed"));
      assert.ok(search.rank(before, "failed") >= 0);
      assert.ok(search.rank(after, "passed") >= 0);
      assert.equal(
        [...before]
          .with(index, before[index + 1])
          .with(index + 1, before[index])
          .join(""),
        after,
      );
    }
  }
});

test("exported SQLite sweeps independently reproduce model totals", () => {
  for (const m of [
    preset(0),
    preset(1),
    validate({ stock: 5, wants: [8, 1, 3] }),
  ]) {
    const input = python(m, alternating(m));
    for (const mode of ["original", "guarded"]) {
      const { all, failed } = explore(m, mode === "guarded").totals;
      const result = spawnSync("python3", ["-", "--sweep", mode], {
        input,
        encoding: "utf8",
      });
      assert.equal(result.status, Number(failed > 0), result.stderr);
      assert.ok(
        result.stdout.includes(`${all} schedules, ${failed} failed`),
        result.stdout,
      );
    }
  }
});

test("a broken guard that rejects all requests fails the progress check", () => {
  const input = python(preset(0), "ABABAB").replace(
    "if guarded:",
    "if guarded: return False\n    if guarded:",
  );
  const result = spawnSync("python3", ["-", "--sweep", "guarded"], {
    input,
    encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /unnecessary rejection/);
});
