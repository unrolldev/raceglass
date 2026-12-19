import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy, Database, Download, Plus, X, Trash2 } from "lucide-react";
import {
  isolate,
  letters,
  validate,
  replay,
  violates,
  type Model,
} from "./model.ts";
import { python } from "./export.ts";
import { guarded, stale, runSQL } from "./database.ts";
import wasm from "sql.js/dist/sql-wasm.wasm?url";

export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal">
        <div className="panel-head">
          <h2 id="modal-title">{title}</h2>
          <button className="icon" aria-label="Close dialog" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Configure({
  model,
  apply,
}: {
  model: Model;
  apply: (model: Model) => void;
}) {
  const [values, set] = useState(model.wants.map(String));
  const [stock, setStock] = useState(String(model.stock));
  const [error, warn] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        try {
          apply(
            validate({
              wants: values.map(Number),
              stock: Number(stock),
              scenario: model.scenario,
            }),
          );
        } catch (e) {
          warn(String(e));
        }
      }}
    >
      <p>
        Set the initial stock and the quantity each request tries to reserve.
        Raceglass checks every ordering of the read, check and write steps.
      </p>
      <label className="field">
        Initial stock
        <input
          type="number"
          min={0}
          max={999}
          required
          value={stock}
          onChange={(e) => setStock(e.target.value)}
        />
      </label>
      {values.map((v, i) => (
        <div className={"field c" + i} key={i}>
          <b>{letters[i]}</b>
          <label htmlFor={"qty" + i}>Request {letters[i]} quantity</label>
          <input
            id={"qty" + i}
            type="number"
            min={1}
            max={999}
            required
            value={v}
            onChange={(e) => set(values.with(i, e.target.value))}
          />
          {values.length > 2 && (
            <button
              type="button"
              className="icon"
              aria-label={"Remove request " + letters[i]}
              onClick={() => set(values.filter((_, k) => k !== i))}
            >
              <Trash2 />
            </button>
          )}
        </div>
      ))}
      {values.length < 4 && (
        <button
          type="button"
          className="textbtn"
          onClick={() => set([...values, "1"])}
        >
          <Plus />
          Add request
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button type="submit" className="primary">
          Run simulation
        </button>
      </div>
    </form>
  );
}

// Start the two independent downloads together, after first paint.
// Keep transient fetch failures retryable without reloading the replay.
async function initializeSQLite() {
  const [lib, bytes] = await Promise.all([
    import("sql.js"),
    fetch(wasm).then((response) => {
      if (!response.ok) throw Error("SQLite download failed");
      return response.arrayBuffer();
    }),
  ]);
  return lib.default({ wasmBinary: bytes });
}
let engine: ReturnType<typeof initializeSQLite> | undefined;
function sqlite() {
  return (engine ??= initializeSQLite().catch((e) => {
    engine = undefined;
    throw e;
  }));
}
window.addEventListener(
  "load",
  () => {
    void sqlite().catch(() => {});
  },
  { once: true },
);

export function SQLView({
  model,
  order,
  atomic,
}: {
  model: Model;
  order: string;
  atomic: boolean;
}) {
  const [attempt, retry] = useState(0);
  const [mode, setMode] = useState(atomic);
  const [log, setLog] = useState<ReturnType<typeof runSQL>>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setLog([]);
    setError("");
    sqlite()
      .then((SQL) => {
        if (!active) return;
        const db = new SQL.Database();
        try {
          const trace = runSQL(db, model, order, mode);
          const expected = replay(model, order, mode);
          if (
            trace.some(({ left, confirmed, accepted }, j) => {
              const s = expected[j + 1];
              return (
                left !== s.left ||
                confirmed !== s.confirmed ||
                accepted.join() !== s.accepted.join()
              );
            })
          )
            throw Error("Model mismatch");
          setLog(trace);
        } finally {
          db.close();
        }
      })
      .catch((e) => {
        if (active) setError(String(e));
      });
    return () => {
      active = false;
    };
  }, [mode, order, model, attempt]);
  return (
    <>
      <p>
        Run the full schedule on an in-memory SQLite database. Compare both
        writes without changing the simulator.
      </p>
      <div className="filters">
        {[false, true].map((f) => (
          <button
            key={String(f)}
            aria-pressed={f === mode}
            onClick={() => setMode(f)}
          >
            {f ? "Atomic fix" : "Original"}
          </button>
        ))}
      </div>
      <pre>{mode ? guarded : stale}</pre>
      <p>
        {mode
          ? "Use the current stock. Confirm only when the update changes one row."
          : "The parameter is the earlier read minus the requested quantity. Another request may have already changed this row."}
      </p>
      {error ? (
        <p role="alert">
          SQLite verification failed. {error}{" "}
          <button className="textbtn" onClick={() => retry(attempt + 1)}>
            Retry
          </button>
        </p>
      ) : !log.length ? (
        <p>Starting SQLite…</p>
      ) : (
        <>
          <h3 className="verified">
            <Database />
            SQLite matched all {order.length} steps
          </h3>
          <ol className="log">
            {log.map((r, j) => (
              <li key={j}>
                <strong>{r.actor} · </strong>
                <code>{r.statement}</code>
                <small>
                  {r.left} left · {r.confirmed} confirmed
                </small>
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  );
}
export function DownloadTest({
  model,
  order,
}: {
  model: Model;
  order: string;
}) {
  const code = python(model, order);
  const bad = violates(model, replay(model, order, false).at(-1)!);
  function save() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([code], { type: "text/plain" }));
    a.download = "raceglass_test.py";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <>
      <p>
        Replay <strong>{order}</strong> with a separate SQLite connection for
        each request. Requires Python 3.9+ and no extra packages.
      </p>
      <pre>python3 raceglass_test.py</pre>
      <p>
        {bad
          ? "Expect one failure in the original implementation. The guarded write and serial control should pass."
          : "All three tests should pass for this ordering. Select a failing ordering in the original model to capture the bug."}
      </p>
      <p>
        Check every ordering of the guarded write in CI. Four requests can take
        several minutes.
      </p>
      <pre>python3 raceglass_test.py --sweep guarded</pre>
      <details>
        <summary>Preview Python</summary>
        <pre>{code}</pre>
      </details>
      <div className="actions">
        <button className="primary" onClick={save}>
          <Download />
          Download .py
        </button>
      </div>
    </>
  );
}
export function Share({ url }: { url: string }) {
  const [state, set] = useState("Copy link");
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <p>
        This link contains the quantities, request order, write strategy and
        current step. Anyone with the link can replay it.
      </p>
      <input
        ref={input}
        aria-label="Replay link"
        value={url}
        readOnly
        onFocus={(e) => e.target.select()}
      />
      <div className="actions">
        <button
          className="primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              set("Copied");
            } catch {
              input.current?.select();
              set("Select and copy manually");
            }
          }}
        >
          {state === "Copied" ? <Check /> : <Copy />}
          {state}
        </button>
      </div>
    </>
  );
}
export function Guide() {
  return (
    <>
      <p>
        Raceglass checks one shared stock row. Each colored request gets three
        turns. It reads stock, checks its own snapshot and attempts to write. A
        failed check still uses a slot.
      </p>
      <h3>1. Replay a race</h3>
      <p>
        Choose Double booking and press Replay. A and B both see one seat. The
        original code writes zero twice and issues two confirmations. Select a
        green schedule to see a serial order.
      </p>
      <h3>2. Inspect the write</h3>
      <p>
        View SQL executes the selected ordering in SQLite. Apply the atomic fix
        to check current stock inside the update. A request only succeeds when
        it changes the row.
      </p>
      <h3>3. Check every schedule</h3>
      <p>
        Stock left plus units confirmed must equal initial stock. Stock must
        stay nonnegative and rejected requests must exceed remaining stock.
        Counts cover every order preserving each request’s three steps. They are
        not production odds.
      </p>
      <h3>4. Take it to CI</h3>
      <p>
        Export test to reproduce this order on separate SQLite connections. Edit
        the commit function to test your own query. This model assumes
        autocommit, one stock row, no retries and no external side effects.
      </p>
      <p>
        <kbd>Space</kbd> Play or pause · <kbd>←</kbd> <kbd>→</kbd> Step through
        · <kbd>Esc</kbd> Close
      </p>
    </>
  );
}

export function Critical({
  model,
  order,
  choose,
}: {
  model: Model;
  order: string;
  choose: (o: string) => void;
}) {
  const { before, after, index, swaps } = isolate(model, order);
  const rows = [before, after];
  function name(actor: string) {
    const pc = [...before.slice(0, index)].filter((a) => a === actor).length;
    return actor + "’s " + ["read", "check", "write"][pc];
  }
  return (
    <>
      <p>
        Moving toward a serial run from <strong>{order}</strong> took {swaps}{" "}
        adjacent {swaps === 1 ? "swap" : "swaps"} to reach a passing order.
        These last two runs differ only at steps {index + 1} and {index + 2}.
      </p>
      <p>
        Moving <strong>{name(before[index + 1])}</strong> before{" "}
        <strong>{name(before[index])}</strong> changes the outcome. Both runs
        use the original SQL.
      </p>
      {rows.map((o, i) => {
        const result = replay(model, o, false).at(-1)!;
        return (
          <div key={o} className="pair">
            <h3 className={i ? "pass" : "fail"}>
              {i ? "Pass" : "Fail"} · {result.confirmed} confirmed ·{" "}
              {result.left} left
            </h3>
            <div className="sequence">
              {[...o].map((a, k) => (
                <span
                  key={k}
                  className={
                    "c" +
                    letters.indexOf(a) +
                    (k === index || k === index + 1 ? " swap" : "")
                  }
                >
                  {a}
                </span>
              ))}
            </div>
            <button className="textbtn" onClick={() => choose(o)}>
              Open {i ? "passing" : "failing"} replay →
            </button>
          </div>
        );
      })}
    </>
  );
}
