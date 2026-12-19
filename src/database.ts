import type { Database } from "sql.js";
import { legal, letters, type Model } from "./model.ts";

export const read = "SELECT available FROM stock WHERE id = 1";
export const stale = "UPDATE stock SET available = ? WHERE id = 1";
export const guarded =
  "UPDATE stock SET available = available - ? WHERE id = 1 AND available >= ?";
export const schema =
  "CREATE TABLE stock (id INTEGER PRIMARY KEY, available INTEGER NOT NULL CHECK(available >= 0))";

// The browser serializes statements on a single connection, preserving the
// chosen interleaving. The Python download uses independent connections.
export function runSQL(db: Database, m: Model, order: string, atomic: boolean) {
  if (!legal(m, order)) throw Error("Illegal schedule");
  db.run("DROP TABLE IF EXISTS stock");
  db.run(schema);
  db.run("INSERT INTO stock VALUES(1,?)", [m.stock]);
  const balance = () => Number(db.exec(read)[0].values[0][0]);
  const locals = m.wants.map(() => ({
    pc: 0,
    seen: 0,
    ok: false,
    accepted: false,
  }));
  let confirmed = 0;
  return [...order].map((actor) => {
    const i = letters.indexOf(actor),
      qty = m.wants[i],
      local = locals[i];
    let statement: string;
    switch (local.pc++) {
      case 0:
        local.seen = balance();
        statement = read;
        break;
      case 1:
        local.ok = local.seen >= qty;
        statement = `Local check · ${local.seen} ≥ ${qty} → ${local.ok}`;
        break;
      default:
        statement = "Skipped · local check failed";
        if (local.ok) {
          const sql = atomic ? guarded : stale,
            params = atomic ? [qty, qty] : [local.seen - qty];
          db.run(sql, params);
          local.accepted = db.getRowsModified() === 1;
          if (local.accepted) confirmed += qty;
          statement =
            sql +
            " · [" +
            params.join(", ") +
            "] · " +
            Number(local.accepted) +
            " row(s)";
        }
    }
    return {
      actor,
      statement,
      left: balance(),
      confirmed,
      accepted: locals.map((l) => l.accepted),
    };
  });
}
