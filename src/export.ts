import { legal, validate, type Model } from "./model.ts";
import { guarded, read, schema, stale } from "./database.ts";

export function python(input: Model, order: string) {
  const m = validate(input);
  if (!legal(m, order)) throw Error("Illegal schedule");
  return `"""Raceglass | Run with python3 raceglass_test.py (standard library).
Each letter advances one caller by one step. Statements autocommit.
Adapt commit() to test a different reservation query.
"""
import sqlite3
import tempfile
import unittest
from contextlib import ExitStack, closing
from pathlib import Path

STOCK = ${m.stock}
WANTS = ${JSON.stringify(m.wants)}
ORDER = "${order}"


def commit(db, seen, qty, guarded):
    if guarded:
        return db.execute(
            "${guarded}", (qty, qty)
        ).rowcount == 1
    return db.execute(
        "${stale}", (seen - qty,)
    ).rowcount == 1


def replay(guarded, order=ORDER):
    with tempfile.TemporaryDirectory() as tmp, ExitStack() as stack:
        path = Path(tmp) / "race.db"
        clients = [stack.enter_context(closing(sqlite3.connect(path, isolation_level=None)))
                   for _ in WANTS]
        clients[0].execute("${schema}")
        clients[0].execute("INSERT INTO stock VALUES (1, ?)", (STOCK,))
        pc = [0] * len(WANTS)
        seen = [None] * len(WANTS)
        ok = [False] * len(WANTS)
        granted = [False] * len(WANTS)
        for actor in order:
            i = ord(actor) - ord("A")
            db, qty = clients[i], WANTS[i]
            if pc[i] == 0:
                seen[i] = db.execute("${read}").fetchone()[0]
            elif pc[i] == 1:
                ok[i] = seen[i] >= qty
            elif ok[i]:
                granted[i] = commit(db, seen[i], qty, guarded)
            pc[i] += 1
        left = clients[0].execute("${read}").fetchone()[0]
        confirmed = sum(q for q, yes in zip(WANTS, granted) if yes)
        print(order, "guarded" if guarded else "original",
              "remaining", left, "confirmed", confirmed, "granted", granted)
        return left, confirmed, granted


class Regression(unittest.TestCase):
    def assert_valid(self, result):
        left, confirmed, granted = result
        self.assertGreaterEqual(left, 0)
        self.assertEqual(left + confirmed, STOCK, "lost update or oversell")
        for qty, yes in zip(WANTS, granted):
            self.assertTrue(yes or qty > left, "unnecessary rejection")

    def test_selected_original(self):
        self.assert_valid(replay(False))

    def test_selected_guarded(self):
        self.assert_valid(replay(True))

    def test_serial_control(self):
        self.assert_valid(replay(False, "".join(sorted(ORDER))))


if __name__ == "__main__":
    unittest.main(verbosity=2)
`;
}
