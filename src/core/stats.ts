import type { Penalty } from "./types";

export interface Timed {
  rawMs: number;
  penalty?: Penalty;
}

/** Time with its penalty applied; DNF is Infinity so that it ranks worst. */
export const effectiveMs = (s: Timed) =>
  s.penalty === "dnf" ? Infinity : s.rawMs + (s.penalty === "+2" ? 2000 : 0);

export interface Average {
  /** Infinity = DNF. */
  value: number;
  /** Indices into the window that were trimmed. */
  bestIndex: number;
  worstIndex: number;
  size: number;
}

/** Trimmed average of exactly these solves (chronological order): drop one best and one worst. */
export function trimmedAverage(window: Timed[]): Average | null {
  if (window.length < 3) return null;
  const times = window.map(effectiveMs);
  const order = times
    .map((_, i) => i)
    .sort((a, b) =>
      times[a] === times[b] ? a - b : times[a] < times[b] ? -1 : 1,
    );
  const bestIndex = order[0],
    worstIndex = order[order.length - 1];
  const kept = order.slice(1, -1).map((i) => times[i]);
  const value = kept.includes(Infinity)
    ? Infinity
    : kept.reduce((a, b) => a + b, 0) / kept.length;
  return { value, bestIndex, worstIndex, size: window.length };
}

export interface Rolling {
  average: Average;
  start: number;
}

/** Average of the last n (solves in chronological order). */
export function currentAo(solves: Timed[], n: number): Rolling | null {
  if (solves.length < n) return null;
  const start = solves.length - n;
  return { average: trimmedAverage(solves.slice(start))!, start };
}

export function bestAo(solves: Timed[], n: number): Rolling | null {
  let best: Rolling | null = null;
  for (let start = 0; start + n <= solves.length; start++) {
    const average = trimmedAverage(solves.slice(start, start + n))!;
    if (!best || average.value < best.average.value) best = { average, start };
  }
  return best;
}

export function bestSingle(solves: Timed[]): number | null {
  return solves.length ? Math.min(...solves.map(effectiveMs)) : null;
}

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => (a === b ? 0 : a < b ? -1 : 1));
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function mean(values: number[]): number | null {
  const finite = values.filter(Number.isFinite);
  return finite.length
    ? finite.reduce((a, b) => a + b, 0) / finite.length
    : null;
}

export function summarize(solves: Timed[]) {
  const times = solves.map(effectiveMs);
  return {
    count: solves.length,
    dnfs: times.filter((t) => t === Infinity).length,
    best: bestSingle(solves),
    median: median(times),
    mean: mean(times),
    ao5: currentAo(solves, 5),
    ao12: currentAo(solves, 12),
    bestAo5: bestAo(solves, 5),
    bestAo12: bestAo(solves, 12),
  };
}
