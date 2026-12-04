/** Last-layer checks and the top-down view used by case diagrams. */
import { formatMoves, parseAlg, simplify, type Move } from "./notation";
import {
  applyMoves,
  FACES,
  rehome,
  setupFor,
  solvedState,
  type CubeState,
  type Face,
} from "./state";

export interface TopView {
  top: Face[];
  B: Face[];
  R: Face[];
  F: Face[];
  L: Face[];
}

const U = 0,
  R = 9,
  F = 18,
  L = 36,
  B = 45;
export const VIEW_INDEX = {
  top: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => U + i),
  B: [B + 2, B + 1, B],
  R: [R + 2, R + 1, R],
  F: [F, F + 1, F + 2],
  L: [L, L + 1, L + 2],
};

export function topView(s: CubeState): TopView {
  return {
    top: VIEW_INDEX.top.map((i) => s[i]),
    B: VIEW_INDEX.B.map((i) => s[i]),
    R: VIEW_INDEX.R.map((i) => s[i]),
    F: VIEW_INDEX.F.map((i) => s[i]),
    L: VIEW_INDEX.L.map((i) => s[i]),
  };
}

export function ollPattern(s: CubeState): string {
  const v = topView(s);
  const bit = (f: Face) => (f === "U" ? "1" : "0");
  return [v.top, v.B, v.R, v.F, v.L].map((a) => a.map(bit).join("")).join(".");
}

export function pllPattern(s: CubeState): string {
  const v = topView(s);
  return [v.B, v.R, v.F, v.L].map((a) => a.join("")).join(".");
}

const LAST_LAYER_STICKERS = new Set<number>([
  ...Object.values(VIEW_INDEX).flat(),
]);

/** Everything below the last layer is solved (centres must already be home). */
export const f2lSolved = (s: CubeState) =>
  s.every(
    (c, i) => LAST_LAYER_STICKERS.has(i) || c === FACES[Math.floor(i / 9)],
  );

export const ollSolved = (s: CubeState) =>
  f2lSolved(s) && s.slice(0, 9).every((c) => c === "U");

export const AUFS = ["", "U", "U2", "U'"] as const;
export type Auf = (typeof AUFS)[number];

export function pllAuf(s: CubeState): Auf | null {
  for (const auf of AUFS) {
    const t = applyMoves(s, parseAlg(auf));
    if (t.every((c, i) => c === FACES[Math.floor(i / 9)])) return auf;
  }
  return null;
}

export type CaseKind = "oll" | "pll";

export function solvesCase(
  kind: CaseKind,
  caseState: CubeState,
  moves: Move[],
): { ok: boolean; finalAuf: Auf } {
  const end = rehome(applyMoves(caseState, moves));
  if (kind === "oll") return { ok: ollSolved(end), finalAuf: "" };
  const auf = f2lSolved(end) ? pllAuf(end) : null;
  return { ok: auf !== null, finalAuf: auf ?? "" };
}

export interface AlgCheck {
  ok: boolean;
  /** U turn needed before the algorithm, from the diagram orientation. */
  preAuf: Auf;
  /** U turn needed after it (PLL only). */
  finalAuf: Auf;
}
export function checkAlg(
  kind: CaseKind,
  caseState: CubeState,
  alg: string,
): AlgCheck {
  const moves = parseAlg(alg);
  for (const preAuf of AUFS) {
    const r = solvesCase(kind, caseState, [...parseAlg(preAuf), ...moves]);
    if (r.ok) return { ok: true, preAuf, finalAuf: r.finalAuf };
  }
  return { ok: false, preAuf: "", finalAuf: "" };
}

export function setupSequence(
  preAuf: Auf,
  alg: string,
  finalAuf: Auf,
  extraAuf: Auf = "",
): string {
  const solution = [
    ...parseAlg(preAuf),
    ...parseAlg(alg),
    ...parseAlg(finalAuf),
  ];
  return formatMoves(simplify(setupFor(solution).concat(parseAlg(extraAuf))));
}

export const stateFromSetup = (setup: string) =>
  applyMoves(solvedState(), parseAlg(setup));
