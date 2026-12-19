import {
  Activity,
  Check,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  CodeXml,
  Database,
  Eye,
  PencilLine,
  Play,
  Pause,
  RotateCcw,
  ShieldCheck,
  SkipBack,
  SkipForward,
  X,
} from "lucide-react";
import {
  letters,
  violates,
  type Model,
  type State,
  type Filter,
  type explore,
} from "./model.ts";
import { useState, useRef, useEffect } from "react";

type TimelineProps = {
  model: Model;
  order: string;
  atomic: boolean;
  step: number;
  states: State[];
  seek: (n: number) => void;
  playing: boolean;
  play: () => void;
  speed: number;
  setSpeed: (n: number) => void;
  sql: () => void;
};
export function Timeline({
  model,
  order,
  atomic,
  states,
  step,
  seek,
  playing,
  play,
  speed,
  setSpeed,
  sql,
}: TimelineProps) {
  const size = order.length;
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = grid.current?.querySelector<HTMLElement>(".cursor");
    const box = grid.current;
    if (!step && box) box.scrollLeft = 0;
    if (target && box && box.scrollWidth > box.clientWidth) {
      box.scrollLeft = target.offsetLeft - box.clientWidth / 2;
    }
  }, [step, order]);
  return (
    <section className="panel timeline">
      <div className="panel-head">
        <h2>
          <Activity />
          Execution timeline
        </h2>
        <button className="textbtn" onClick={sql}>
          <CodeXml />
          View SQL
        </button>
      </div>
      <div
        className="scroll"
        ref={grid}
        tabIndex={0}
        role="region"
        aria-label="Execution steps"
      >
        <div
          className={"tracks rows" + model.wants.length}
          style={{
            gridTemplateColumns: `116px repeat(${size}, minmax(82px,1fr))`,
          }}
        >
          <div className="label axis">STEP</div>
          {[...order].map((a, j) => (
            <button
              onClick={() => seek(j + 1)}
              key={j}
              className={`axis ticks ${step === j + 1 ? "cursor" : ""}`}
              aria-label={`Jump to step ${j + 1}`}
            >
              {String(j + 1).padStart(2, "0")}
            </button>
          ))}
          {model.wants.map((qty, i) => (
            <div className={"lane c" + i} key={i}>
              <div className="label">
                <b>{letters[i]}</b>
                <span>
                  Request {letters[i]}
                  <small>Qty {qty}</small>
                </span>
              </div>
              {[...order].map((a, j) => {
                if (letters[i] !== a) return <div key={j} className="empty" />;
                const s = states[j + 1],
                  op = states[j].pc[i],
                  ok = s.reads[i] >= qty,
                  failed =
                    violates(model, s) &&
                    op === 2 &&
                    !violates(model, states[j]);
                const Icon = [Eye, Check, atomic ? ShieldCheck : PencilLine][
                  op
                ];
                const action = [
                  "Read",
                  "Check",
                  !ok ? "Skip" : atomic ? "Guard" : "Write",
                ][op];
                const value = [
                  s.reads[i] + " left",
                  ok ? "Pass" : "Fail",
                  s.accepted[i] ? "Confirmed" : "Declined",
                ][op];
                return (
                  <div key={j} className="slot">
                    <button
                      onClick={() => seek(j + 1)}
                      aria-label={`Step ${j + 1}, ${a}, ${action}, ${value}`}
                      className={`event ${j >= step ? "future" : ""} ${step === j + 1 ? "active" : ""} ${failed && j < step ? "error" : ""}`}
                    >
                      <span>
                        <Icon />
                        {action}
                      </span>
                      <small>{value}</small>
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
          <div className="label db">
            <Database />
            Stock left
          </div>
          {states.slice(1).map((s, j) => (
            <div className={"balance " + (step <= j ? "future" : "")} key={j}>
              <span className={states[j].left !== s.left ? "changed" : ""}>
                {s.left}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="controls">
        <button className="primary replay" onClick={play}>
          {playing ? (
            <Pause fill="currentColor" />
          ) : step === size ? (
            <RotateCcw />
          ) : (
            <Play fill="currentColor" />
          )}
          {playing ? "Pause" : step === size ? "Replay" : "Play"}
        </button>
        <button
          className="icon"
          disabled={!step}
          aria-label="Previous step"
          title="Previous step (←)"
          onClick={() => seek(step - 1)}
        >
          <SkipBack />
        </button>
        <button
          className="icon"
          disabled={step === size}
          aria-label="Next step"
          title="Next step (→)"
          onClick={() => seek(step + 1)}
        >
          <SkipForward />
        </button>
        <input
          type="range"
          min={0}
          max={size}
          value={step}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Replay position"
          style={{
            background: `linear-gradient(to right,#365df5 ${(100 * step) / size}%,#e0e5ef 0)`,
          }}
        />
        <span className="counter">
          Step {step} / {size}
        </span>
        <label className="speed">
          <select
            value={speed}
            aria-label="Playback speed"
            onChange={(e) => setSpeed(Number(e.target.value))}
          >
            {[0.5, 1, 1.5, 2].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
          <ChevronDown />
        </label>
      </div>
    </section>
  );
}

export const num = (n: number) => n.toLocaleString("en-US");
type Search = ReturnType<typeof explore>;
export function Schedules({
  search,
  order,
  choose,
}: {
  search: Search;
  order: string;
  choose: (order: string) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState<number | null>(null);
  const { totals, rank, nth } = search;
  const size = 20,
    total = totals[filter],
    index = rank(order, filter);
  const current = page ?? Math.max(0, Math.floor(index / size));
  const pages = Math.ceil(total / size);
  function show(f: Filter) {
    setFilter(f);
    setPage(null);
  }
  return (
    <section className="panel schedules">
      <div className="panel-head">
        <div className="summary">
          <h2>Schedule explorer</h2>
          <span className="total">{num(totals.all)} orderings</span>
        </div>
        <div className="filters">
          {(["all", "failed", "passed"] as const).map((f) => (
            <button key={f} onClick={() => show(f)} aria-pressed={f === filter}>
              {f !== "all" && <i className={f} />}
              {{ all: "All", failed: "Failed", passed: "Passed" }[f]}{" "}
              {num(totals[f])}
            </button>
          ))}
        </div>
      </div>
      <div className="tiles">
        {Array.from(
          { length: Math.min(size, total - size * current) },
          (_, j) => {
            const o = nth(current * size + j, filter),
              bad = rank(o, "failed") >= 0,
              label = `Schedule ${num(rank(o) + 1)} · ${o} · ${bad ? "Failed" : "Passed"}`;
            return (
              <button
                key={o}
                aria-pressed={o === order}
                onClick={() => {
                  choose(o);
                  setPage(null);
                }}
                aria-label={label}
                title={label}
                className={bad ? "fail" : "pass"}
              >
                <span className="bars">
                  {[...o].map((a, k) => (
                    <i key={k} className={"c" + letters.indexOf(a)} />
                  ))}
                </span>
                {bad ? <X /> : <Check />}
              </button>
            );
          },
        )}
      </div>
      {!total && <p className="note">No {filter} schedules in this model.</p>}
      <div className="bottom">
        <span>
          Select an ordering to replay it. Each bar represents one request step.
        </span>
        {pages > 1 && (
          <div className="pager">
            <button
              className="icon"
              aria-label="Previous page"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
            >
              <ChevronsLeft />
            </button>
            {num(current + 1)} / {num(pages)}
            <button
              className="icon"
              aria-label="Next page"
              disabled={current + 1 === pages}
              onClick={() => setPage(current + 1)}
            >
              <ChevronsRight />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
