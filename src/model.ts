export const scenarios = [
  {
    title: "Double booking",
    item: "seat",
    stock: 1,
    wants: [1, 1],
    description: "Two requests try to book the last seat at the same time.",
  },
  {
    title: "Flash sale",
    item: "item",
    stock: 5,
    wants: [2, 3, 1],
    description: "Three carts compete for five items in a limited drop.",
  },
  {
    title: "API quota",
    item: "credit",
    stock: 10,
    wants: [2, 3, 1, 4],
    description:
      "Four jobs fit the quota, but concurrent writes can lose usage.",
  },
  {
    title: "Custom case",
    item: "unit",
    stock: 3,
    wants: [2, 2],
    description: "Explore how concurrent requests change a shared counter.",
  },
];
export type Model = { stock: number; wants: number[]; scenario: number };
export const letters = "ABCD";
export const actors = (m: Model) => letters.slice(0, m.wants.length);
export const alternating = (m: Model) => actors(m).repeat(3);
export function preset(i: number): Model {
  const { stock, wants } = scenarios[i];
  return { stock, wants: [...wants], scenario: i };
}
export function validate(input: unknown): Model {
  const { stock, wants, scenario } = (input ?? {}) as Model;
  const integer = (n: number, min: number, max: number) =>
    Number.isInteger(n) && n >= min && n <= max;
  if (
    !integer(stock, 0, 999) ||
    !Array.isArray(wants) ||
    wants.length < 2 ||
    wants.length > 4 ||
    !wants.every((n) => integer(n, 1, 999))
  )
    throw Error(
      "Use 0–999 for stock and 1–999 per request. Include 2–4 requests.",
    );
  const match =
    integer(scenario, 0, 2) &&
    stock === scenarios[scenario].stock &&
    wants.join() === scenarios[scenario].wants.join();
  return { stock, wants: [...wants], scenario: match ? scenario : 3 };
}
export function legal(m: Model, order: string) {
  return (
    typeof order === "string" &&
    order.length === m.wants.length * 3 &&
    [...actors(m)].every((c) => order.split(c).length === 4)
  );
}
export type Session = {
  model: Model;
  order: string;
  atomic: boolean;
  step: number;
};
export function parseLink(hash: string): Session {
  if (hash.length > 512) throw Error("Invalid link");
  const data = JSON.parse(decodeURIComponent(hash.slice(1)));
  const model = validate(data.model);
  const { order, atomic, step } = data;
  if (
    !legal(model, order) ||
    typeof atomic !== "boolean" ||
    !Number.isInteger(step) ||
    step < 0 ||
    step > order.length
  )
    throw Error("Invalid replay");
  return { model, order, atomic, step };
}

export type State = {
  left: number;
  confirmed: number;
  pc: number[];
  reads: number[];
  accepted: boolean[];
};
export function start(m: Model): State {
  return {
    left: m.stock,
    confirmed: 0,
    pc: m.wants.map(() => 0),
    reads: m.wants.map(() => -1),
    accepted: m.wants.map(() => false),
  };
}
export function advance(m: Model, s: State, i: number, atomic: boolean): State {
  const next = { ...s, pc: s.pc.slice() };
  const op = next.pc[i]++;
  const qty = m.wants[i];
  if (op === 0) {
    next.reads = s.reads.slice();
    next.reads[i] = s.left;
  } else if (op === 2 && s.reads[i] >= qty && (!atomic || s.left >= qty)) {
    next.left = (atomic ? s.left : s.reads[i]) - qty;
    next.confirmed += qty;
    next.accepted = s.accepted.slice();
    next.accepted[i] = true;
  }
  return next;
}
export function violates(m: Model, s: State) {
  return (
    s.left < 0 ||
    s.left + s.confirmed !== m.stock ||
    s.accepted.some((yes, i) => s.pc[i] === 3 && !yes && s.left >= m.wants[i])
  );
}
export function replay(m: Model, order: string, atomic: boolean) {
  if (!legal(m, order)) throw Error("Illegal schedule");
  const states = [start(m)];
  for (const a of order)
    states.push(advance(m, states.at(-1)!, letters.indexOf(a), atomic));
  return states;
}
export type Filter = "all" | "failed" | "passed";
type Count = { all: number; failed: number; passed: number };
// Merge equivalent prefixes. Count every path into a state, not just unique leaves.
export function explore(m: Model, atomic: boolean) {
  const cache = new Map<string, Count>();
  function choices(s: State) {
    return s.pc.flatMap((p, i) => (p < 3 ? [i] : []));
  }
  function count(s: State): Count {
    // At commit only the balance and total granted matter for a finished actor.
    // Preserve its accepted bit for the terminal progress check.
    const key = [
      s.left,
      s.confirmed,
      ...s.pc,
      ...s.reads.map((v, i) => (s.pc[i] === 3 ? Number(s.accepted[i]) : v)),
    ].join();
    const hit = cache.get(key);
    if (hit) return hit;
    const options = choices(s);
    let all = 0,
      failed = 0;
    if (!options.length) {
      all = 1;
      failed = Number(violates(m, s));
    }
    for (const i of options) {
      const c = count(advance(m, s, i, atomic));
      all += c.all;
      failed += c.failed;
    }
    const result = { all, failed, passed: all - failed };
    cache.set(key, result);
    return result;
  }
  const initial = start(m);
  const totals = count(initial);
  // Rank/unrank by subtree sizes to avoid building a list of 369,600 traces.
  function nth(n: number, filter: Filter = "all") {
    if (!Number.isInteger(n) || n < 0 || n >= totals[filter])
      throw Error("Schedule index out of bounds");
    let s = initial,
      order = "";
    while (order.length < m.wants.length * 3) {
      for (const i of choices(s)) {
        const child = advance(m, s, i, atomic),
          size = count(child)[filter];
        if (n < size) {
          s = child;
          order += letters[i];
          break;
        }
        n -= size;
      }
    }
    return order;
  }
  function rank(order: string, filter: Filter = "all") {
    if (!legal(m, order)) throw Error("Illegal schedule");
    let n = 0,
      s = initial;
    for (const a of order) {
      const target = letters.indexOf(a);
      for (const i of choices(s))
        if (i < target) n += count(advance(m, s, i, atomic))[filter];
      s = advance(m, s, target, atomic);
    }
    return count(s)[filter] ? n : -1;
  }
  return { totals, nth, rank, states: cache.size };
}

// Move each caller's next event left until the serial control is reached.
// These are adjacent swaps of different callers only. The first transition
// from fail to pass isolates one ordering decision that changes the verdict.
export function isolate(m: Model, order: string) {
  function failed(o: string) {
    return violates(m, replay(m, o, false).at(-1)!);
  }
  if (!failed(order)) throw Error("Select a failing schedule first");
  const serial = [...order].sort().join("");
  let before = order;
  let swaps = 0;
  for (let k = 0; k < serial.length; k++) {
    let j = before.indexOf(serial[k], k);
    while (j > k) {
      const after =
        before.slice(0, j - 1) +
        before[j] +
        before[j - 1] +
        before.slice(j + 1);
      swaps++;
      if (!failed(after)) return { before, after, index: j - 1, swaps };
      before = after;
      j--;
    }
  }
  throw Error("Serial control failed");
}
