import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Clock3,
  Download,
  Link2,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Workflow,
  Check,
} from "lucide-react";
import {
  alternating,
  explore,
  parseLink,
  preset,
  replay,
  scenarios,
  violates,
  type Model,
  type Session,
} from "./model.ts";
import { Timeline, Schedules, num } from "./Timeline.tsx";
import { Artwork } from "./Artwork.tsx";
import {
  Critical,
  Modal,
  Configure,
  Guide,
  DownloadTest,
  Share,
  SQLView,
} from "./Dialogs.tsx";
import "./style.css";

const dialogs = {
  critical: "One swap changes the outcome",
  sql: "SQL verification",
  config: "Configure simulation",
  guide: "How it works",
  share: "Share replay",
  download: "Export regression test",
};
type Dialog = keyof typeof dialogs;
function fresh(model: Model) {
  const order = alternating(model);
  return { model, order, step: order.length, atomic: false };
}
function load(): Session {
  if (location.hash)
    try {
      return parseLink(location.hash);
    } catch {
      /* replaced below */
    }
  return fresh(preset(0));
}
function App() {
  const [session, set] = useState(load);
  const { model, order, step, atomic } = session;
  const [invalid, warn] = useState(() => {
    if (location.hash) {
      try {
        parseLink(location.hash);
      } catch {
        return true;
      }
    }
    return false;
  });
  const [playing, run] = useState(false),
    [speed, setSpeed] = useState(1);
  const [dialog, open] = useState<Dialog | null>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const states = useMemo(
    () => replay(model, order, atomic),
    [model, order, atomic],
  );
  const search = useMemo(() => explore(model, atomic), [model, atomic]);
  const original = useMemo(() => explore(model, false).totals.failed, [model]);
  const current = states[step],
    done = step === order.length,
    bad = violates(model, current),
    seat = model.scenario === 0;
  const scene = scenarios[model.scenario];
  const url =
    location.href.split("#")[0] +
    "#" +
    encodeURIComponent(JSON.stringify(session));
  function change(s: Session) {
    run(false);
    set(s);
    open(null);
    menu.current?.removeAttribute("open");
  }
  function seek(n: number) {
    change({ ...session, step: Math.min(order.length, Math.max(0, n)) });
  }
  function play() {
    if (!playing && done) set({ ...session, step: 0 });
    run(!playing);
  }
  function show(key: Dialog) {
    run(false);
    open(key);
    menu.current?.removeAttribute("open");
  }
  useEffect(() => {
    if (!playing) return;
    if (done) {
      run(false);
      return;
    }
    const timer = setTimeout(
      () => set((s) => ({ ...s, step: s.step + 1 })),
      850 / speed,
    );
    return () => clearTimeout(timer);
  }, [playing, step, speed, done]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") menu.current?.removeAttribute("open");
      if (
        dialog ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        (e.target as HTMLElement).closest(
          "input,select,button,summary,a,dialog",
        )
      )
        return;
      if (e.key === "ArrowLeft") seek(step - 1);
      else if (e.key === "ArrowRight") seek(step + 1);
      else if (e.code === "Space") play();
      else return;
      e.preventDefault();
    }
    function outside(e: Event) {
      if (!menu.current?.contains(e.target as Node))
        menu.current?.removeAttribute("open");
    }
    function hash() {
      try {
        change(location.hash ? parseLink(location.hash) : fresh(preset(0)));
        warn(false);
      } catch {
        warn(true);
      }
    }
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", outside);
    window.addEventListener("hashchange", hash);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("hashchange", hash);
    };
  });
  const status = bad
    ? "Race detected"
    : done
      ? "Schedule passed"
      : playing
        ? "Replaying"
        : "Paused";
  const title = bad
    ? seat
      ? "One seat, two bookings"
      : current.confirmed > model.stock
        ? "Stock oversold"
        : "Lost update"
    : done
      ? seat
        ? "One seat, one booking"
        : "Stock accounted for"
      : `Step ${step} of ${order.length}`;
  const detail = bad
    ? seat
      ? "Both requests read the last available seat before either wrote back. Both bookings were confirmed."
      : `${current.confirmed} units confirmed and ${current.left} left from ${model.stock} initial units. A stale write overwrote another request’s change.`
    : done
      ? atomic
        ? `${current.confirmed} confirmed · ${current.left} left. The fix passed all ${num(search.totals.all)} schedules. ${num(original)} failed with the original write.`
        : `${current.confirmed} confirmed and ${current.left} left. ${original ? num(original) + " other schedules fail." : "All schedules pass with these quantities."}`
      : `${current.left} of ${model.stock} left · ${current.confirmed} confirmed. ${step ? ["A request read the current balance.", "The request checked its local snapshot.", "The request finished its write step."][states[step - 1].pc["ABCD".indexOf(order[step - 1])]] : "Ready for the first read."}`;
  return (
    <>
      <header>
        <div className="wrap nav">
          <a className="brand" href="./">
            <img src="./mark.svg" width="34" height="34" alt="" />
            Raceglass
          </a>
          <nav>
            <span>
              <Workflow />
              Simulator
            </span>
            <button onClick={() => show("guide")}>
              <BookOpen />
              How it works
            </button>
          </nav>
          <div className="tools">
            <a
              className="icon github"
              href="https://github.com/unrolldev/raceglass"
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub repository"
            >
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 .7a11.5 11.5 0 0 0-3.64 22.4c.57.1.78-.25.78-.55v-2.14c-3.21.7-3.89-1.36-3.89-1.36-.52-1.34-1.28-1.7-1.28-1.7-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.18 1.77 1.18 1.03 1.77 2.71 1.26 3.37.97.1-.75.4-1.26.74-1.55-2.56-.29-5.25-1.28-5.25-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.06 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.6.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.27 5.68.42.36.79 1.06.79 2.14v3.17c0 .31.2.66.79.55A11.5 11.5 0 0 0 12 .7Z" />
              </svg>
            </a>
            <button className="outline share" onClick={() => show("share")}>
              <Link2 />
              Share<span> replay</span>
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {invalid && (
          <p role="alert">
            Invalid replay link. Showing the current simulation.{" "}
            <button className="textbtn" onClick={() => warn(false)}>
              Dismiss
            </button>
          </p>
        )}
        <div className="intro">
          <div>
            <details className="menu" ref={menu}>
              <summary>
                <h1>{scene.title}</h1>
                <ChevronDown />
              </summary>
              <div className="options">
                {scenarios.map((item, i) => (
                  <button
                    key={i}
                    onClick={() =>
                      i === 3 ? show("config") : change(fresh(preset(i)))
                    }
                  >
                    {item.title}
                    {i === model.scenario && <Check />}
                  </button>
                ))}
              </div>
            </details>
            <p>{scene.description}</p>
          </div>
          <div className="buttons">
            <button className="outline" onClick={() => show("config")}>
              <SlidersHorizontal />
              Configure
            </button>
            <button className="dark" onClick={() => show("download")}>
              <Download />
              Export test
            </button>
          </div>
        </div>
        <div className="workspace">
          <Timeline
            {...{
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
            }}
            sql={() => show("sql")}
          />
          <section className="panel outcome">
            <div className="illustration">
              <Artwork model={model} s={current} bad={bad} done={done} />
            </div>
            <div className="diagnosis" aria-live="polite">
              <span
                className={"badge " + (bad ? "red" : done ? "green" : "blue")}
              >
                {bad ? <CircleAlert /> : done ? <CheckCircle2 /> : <Clock3 />}
                {status}
              </span>
              <h2>{title}</h2>
              <p>{detail}</p>
              {bad && done && !atomic && (
                <button
                  className="textbtn critical"
                  onClick={() => show("critical")}
                >
                  <Workflow />
                  Isolate the critical swap
                </button>
              )}
            </div>
            <button
              className={atomic ? "outline fix" : "primary fix"}
              onClick={() =>
                change({ ...session, atomic: !atomic, step: order.length })
              }
            >
              {atomic ? <RotateCcw /> : <ShieldCheck />}
              {atomic ? "Restore original" : "Apply atomic fix"}
              <ArrowRight />
            </button>
          </section>
        </div>
        <Schedules
          key={JSON.stringify([model, atomic])}
          search={search}
          order={order}
          choose={(o) => change({ ...session, order: o, step: o.length })}
        />
        <footer>
          <span>
            <ShieldCheck />
            Runs locally in your browser
          </span>
          <button className="textbtn" onClick={() => show("guide")}>
            How it works <ArrowRight />
          </button>
        </footer>
      </main>
      {dialog && (
        <Modal title={dialogs[dialog]} close={() => open(null)}>
          {dialog === "critical" ? (
            <Critical
              model={model}
              order={order}
              choose={(o) => change({ ...session, order: o, step: o.length })}
            />
          ) : dialog === "config" ? (
            <Configure model={model} apply={(m) => change(fresh(m))} />
          ) : dialog === "sql" ? (
            <SQLView {...{ model, order, atomic }} />
          ) : dialog === "share" ? (
            <Share url={url} />
          ) : dialog === "download" ? (
            <DownloadTest {...{ model, order }} />
          ) : (
            <Guide />
          )}
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
