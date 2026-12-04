//the timer as a pure state machine. All times are 'performance.now()' milliseconds supplied by the caller
import type { Penalty } from "./types";

export type Phase =
  | "idle"
  | "arming"
  | "ready"
  | "inspecting"
  | "running"
  | "stopped";

export interface TimerConfig {
  holdMs: number;
  inspection: boolean;
  /** Whether inspection overruns add +2 / DNF (main timer) or are only shown (stage practice). */
  inspectionPenalties: boolean;
  splits: boolean;
  maxSplits: number;
}

export interface TimerResult {
  rawMs: number;
  penalty: Penalty;
  inspectionMs?: number;
  splits: number[];
}

export interface TimerState {
  phase: Phase;
  /** The key or pointer currently held, if any. Its release is consumed even after a stop. */
  held: string | null;
  /** The current press may begin inspection when released. */
  wantsInspection: boolean;
  holdStart: number;
  inspectionStart: number | null;
  runStart: number;
  inspectionMs?: number;
  penalty: Penalty;
  splits: number[];
  result: TimerResult | null;
}

export type TimerEvent =
  | { type: "press"; source: string; t: number }
  | { type: "release"; source: string; t: number }
  | { type: "tick"; t: number }
  | { type: "split"; t: number }
  /** A press was interrupted (pointercancel, window blur). */
  | { type: "interrupt" }
  /** Escape: abandon arming or inspection. A running solve is not affected. */
  | { type: "cancel" }
  | { type: "reset" };

export const INSPECTION_PLUS2_MS = 15000;
export const INSPECTION_DNF_MS = 17000;

export function inspectionPenalty(ms: number): Penalty {
  if (ms >= INSPECTION_DNF_MS) return "dnf";
  if (ms >= INSPECTION_PLUS2_MS) return "+2";
  return "none";
}

export const initialTimer = (): TimerState => ({
  phase: "idle",
  held: null,
  wantsInspection: false,
  holdStart: 0,
  inspectionStart: null,
  runStart: 0,
  penalty: "none",
  splits: [],
  result: null,
});

const restingPhase = (s: TimerState): Phase =>
  s.inspectionStart !== null ? "inspecting" : s.result ? "stopped" : "idle";

export function step(s: TimerState, e: TimerEvent, c: TimerConfig): TimerState {
  switch (e.type) {
    case "press": {
      // One input at a time; this also swallows key repeat.
      if (s.held !== null) return s;
      if (s.phase === "running") {
        const result: TimerResult = {
          rawMs: Math.max(0, e.t - s.runStart),
          penalty: s.penalty,
          inspectionMs: s.inspectionMs,
          splits: s.splits,
        };
        return { ...initialTimer(), phase: "stopped", held: e.source, result };
      }
      if (s.phase === "idle" || s.phase === "stopped") {
        if (c.inspection)
          return { ...s, held: e.source, wantsInspection: true };
        return { ...s, phase: "arming", held: e.source, holdStart: e.t };
      }
      if (s.phase === "inspecting")
        return { ...s, phase: "arming", held: e.source, holdStart: e.t };
      return s;
    }
    case "tick":
      return s.phase === "arming" && e.t - s.holdStart >= c.holdMs
        ? { ...s, phase: "ready" }
        : s;
    case "release": {
      if (s.held !== e.source) return s;
      const free = { ...s, held: null, wantsInspection: false };
      if (s.wantsInspection)
        return {
          ...free,
          phase: "inspecting",
          inspectionStart: e.t,
          result: null,
        };
      if (s.phase !== "arming" && s.phase !== "ready") return free;
      if (e.t - s.holdStart < c.holdMs)
        return { ...free, phase: restingPhase(s) };
      const inspectionMs =
        s.inspectionStart === null ? undefined : e.t - s.inspectionStart;
      const penalty =
        inspectionMs !== undefined && c.inspectionPenalties
          ? inspectionPenalty(inspectionMs)
          : "none";
      return {
        ...free,
        phase: "running",
        runStart: e.t,
        inspectionStart: null,
        inspectionMs,
        penalty,
        splits: [],
        result: null,
      };
    }
    case "split": {
      if (s.phase !== "running" || !c.splits || s.splits.length >= c.maxSplits)
        return s;
      const at = e.t - s.runStart;
      const last = s.splits[s.splits.length - 1] ?? 0;
      // Ignore accidental double taps.
      return at - last < 150 ? s : { ...s, splits: [...s.splits, at] };
    }
    case "interrupt": {
      if (s.held === null) return s;
      const free = { ...s, held: null, wantsInspection: false };
      return s.phase === "arming" || s.phase === "ready"
        ? { ...free, phase: restingPhase(s) }
        : free;
    }
    case "cancel":
      if (s.phase === "running") return s;
      return initialTimer();
    case "reset":
      return initialTimer();
  }
}

export type Listener = (s: TimerState, prev: TimerState) => void;

/** Small observable wrapper; the UI and tests drive it the same way. */
export class TimerController {
  state = initialTimer();
  private listeners = new Set<Listener>();
  constructor(public config: TimerConfig) {}
  dispatch(e: TimerEvent) {
    const prev = this.state;
    const next = step(prev, e, this.config);
    if (next === prev) return;
    this.state = next;
    this.listeners.forEach((l) => l(next, prev));
  }
  subscribe(l: Listener) {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  }
}

export interface KeyLike {
  code: string;
  repeat?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}
export interface KeyContext {
  blocked: boolean;
  onControl: boolean;
}

/**
 * Translate a keyboard event. Returns null when the timer must ignore it.
 * `blocked`: typing, or a dialog or menu is open. `onControl`: a button or link has focus.
 */
export function keyToEvent(
  kind: "down" | "up",
  k: KeyLike,
  ctx: KeyContext,
  s: TimerState,
  t: number,
): TimerEvent | null {
  if (k.ctrlKey || k.metaKey || k.altKey) return null;
  const busy = s.phase === "running" || s.held !== null;
  if (kind === "down" && k.repeat) return null;
  if (k.code === "Space") {
    if (kind === "up") return { type: "release", source: "Space", t };
    if (!busy && (ctx.blocked || (ctx.onControl && s.phase !== "inspecting")))
      return null;
    return { type: "press", source: "Space", t };
  }
  if (kind !== "down") return null;
  if (k.code === "KeyS" && s.phase === "running") return { type: "split", t };
  if (k.code === "Escape" && !ctx.blocked) return { type: "cancel" };
  return null;
}
