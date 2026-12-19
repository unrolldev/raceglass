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
import sys
import tempfile
import unittest
from contextlib import ExitStack, closing, contextmanager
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


@contextmanager
def database():
    with tempfile.TemporaryDirectory() as tmp, ExitStack() as stack:
        # Share the row, not the connection. Fall back to a temporary file
        # on SQLite builds without in-memory shared cache support.
        for path in (f"file:raceglass-{id(stack)}?mode=memory&cache=shared", Path(tmp) / "race.db"):
            clients = [stack.enter_context(closing(sqlite3.connect(
                path, isolation_level=None, uri=isinstance(path, str)
            ))) for _ in WANTS]
            clients[0].execute("${schema}")
            if clients[1].execute("SELECT name FROM sqlite_master WHERE name='stock'").fetchone():
                break
        clients[0].execute("INSERT INTO stock VALUES (1, ?)", (STOCK,))
        yield clients


def execute(clients, guarded, order):
    clients[0].execute("UPDATE stock SET available = ? WHERE id = 1", (STOCK,))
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
    return left, confirmed, granted


def replay(guarded, order=ORDER):
    with database() as clients:
        left, confirmed, granted = execute(clients, guarded, order)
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


def schedules(prefix=""):
    # Independent exhaustive enumeration, without the browser's state merging.
    if len(prefix) == 3 * len(WANTS):
        yield prefix
        return
    for actor in "ABCD"[:len(WANTS)]:
        if prefix.count(actor) < 3:
            yield from schedules(prefix + actor)


def sweep(strategy):
    if strategy not in ("original", "guarded"):
        raise SystemExit("Use --sweep original or --sweep guarded")
    failed = 0
    check = Regression().assert_valid
    with database() as clients:
        for count, order in enumerate(schedules(), 1):
            result = execute(clients, strategy == "guarded", order)
            try:
                check(result)
            except AssertionError as error:
                if not failed:
                    print("First failure", order, result, error)
                failed += 1
    print(strategy, count, "schedules,", failed, "failed")
    return int(failed > 0)


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--sweep":
        sys.exit(sweep(sys.argv[2]))
    unittest.main(verbosity=2)
`;
}
