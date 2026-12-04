//small dependency-free 3x3 sticker model
export type Face = "U" | "R" | "F" | "D" | "L" | "B";
export type State = readonly Face[];

export const FACES: readonly Face[] = ["U", "R", "F", "D", "L", "B"];

type Vec = [number, number, number];
type Axis = 0 | 1 | 2;

interface Sticker {
  pos: Vec;
  normal: Vec;
}

function faceletGeometry(): Sticker[] {
  const out: Sticker[] = [];
  const make: Record<Face, (r: number, c: number) => Sticker> = {
    U: (r, c) => ({ pos: [c - 1, 1, r - 1], normal: [0, 1, 0] }),
    R: (r, c) => ({ pos: [1, 1 - r, 1 - c], normal: [1, 0, 0] }),
    F: (r, c) => ({ pos: [c - 1, 1 - r, 1], normal: [0, 0, 1] }),
    D: (r, c) => ({ pos: [c - 1, -1, 1 - r], normal: [0, -1, 0] }),
    L: (r, c) => ({ pos: [-1, 1 - r, c - 1], normal: [-1, 0, 0] }),
    B: (r, c) => ({ pos: [1 - c, 1 - r, -1], normal: [0, 0, -1] }),
  };
  for (const f of FACES)
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++) out.push(make[f](r, c));
  return out;
}

const GEOMETRY = faceletGeometry();
const keyOf = (s: Sticker) => `${s.pos.join()}|${s.normal.join()}`;
const INDEX = new Map(GEOMETRY.map((s, i) => [keyOf(s), i]));

/** Quarter turn of -90 degrees (clockwise seen from the positive end) about an axis. */
function turnVec([x, y, z]: Vec, axis: Axis): Vec {
  if (axis === 0) return [x, z, -y || 0];
  if (axis === 1) return [-z || 0, y, x];
  return [y, -x || 0, z];
}

interface BaseMove {
  axis: Axis;
  layers: number[];
  /** Number of clockwise-about-positive-axis quarter turns making one move. */
  turns: 1 | 3;
}

const BASE: Record<string, BaseMove> = {
  U: { axis: 1, layers: [1], turns: 1 },
  D: { axis: 1, layers: [-1], turns: 3 },
  R: { axis: 0, layers: [1], turns: 1 },
  L: { axis: 0, layers: [-1], turns: 3 },
  F: { axis: 2, layers: [1], turns: 1 },
  B: { axis: 2, layers: [-1], turns: 3 },
  u: { axis: 1, layers: [1, 0], turns: 1 },
  d: { axis: 1, layers: [-1, 0], turns: 3 },
  r: { axis: 0, layers: [1, 0], turns: 1 },
  l: { axis: 0, layers: [-1, 0], turns: 3 },
  f: { axis: 2, layers: [1, 0], turns: 1 },
  b: { axis: 2, layers: [-1, 0], turns: 3 },
  M: { axis: 0, layers: [0], turns: 3 },
  E: { axis: 1, layers: [0], turns: 3 },
  S: { axis: 2, layers: [0], turns: 1 },
  x: { axis: 0, layers: [-1, 0, 1], turns: 1 },
  y: { axis: 1, layers: [-1, 0, 1], turns: 1 },
  z: { axis: 2, layers: [-1, 0, 1], turns: 1 },
};

export interface Move {
  base: string;
  /** 1 = clockwise, 2 = half turn, 3 = counter-clockwise. */
  amount: 1 | 2 | 3;
}
const BASE_PERMS = new Map<string, number[]>(
  Object.entries(BASE).map(([name, move]) => {
    const perm = GEOMETRY.map((_, i) => i);
    GEOMETRY.forEach((s, from) => {
      if (!move.layers.includes(s.pos[move.axis])) return;
      let pos = s.pos;
      let normal = s.normal;
      for (let t = 0; t < move.turns; t++) {
        pos = turnVec(pos, move.axis);
        normal = turnVec(normal, move.axis);
      }
      perm[INDEX.get(keyOf({ pos, normal }))!] = from;
    });
    return [name, perm];
  }),
);

export class NotationError extends Error {}

const MAX_MOVES = 400;

/**
 * Parses cube notation. Parentheses group triggers (optionally followed by a
 * repeat count); typographic apostrophes and Rw-style wide moves are accepted.
 */
export function parseAlg(text: string): Move[] {
  const src = text.replace(/[‘’′´`]/g, "'");
  const stack: Move[][] = [[]];
  let i = 0;
  const push = (moves: Move[]) => {
    const top = stack[stack.length - 1]!;
    if (top.length + moves.length > MAX_MOVES)
      throw new NotationError("Sequence is too long.");
    top.push(...moves);
  };
  while (i < src.length) {
    const ch = src[i]!;
    if (/[\s,]/.test(ch)) {
      i++;
    } else if (ch === "(" || ch === "[") {
      stack.push([]);
      i++;
    } else if (ch === ")" || ch === "]") {
      if (stack.length === 1)
        throw new NotationError("Unmatched closing bracket.");
      const group = stack.pop()!;
      i++;
      const count = /^\d+/.exec(src.slice(i))?.[0];
      if (count) i += count.length;
      let inverted = false;
      if (src[i] === "'") {
        inverted = true;
        i++;
      }
      const times = count ? Number(count) : 1;
      if (times > 20) throw new NotationError("Repeat count is too large.");
      const once = inverted ? invertMoves(group) : group;
      for (let t = 0; t < times; t++) push(once);
    } else {
      const m = /^(?:([URFDLB])w|([URFDLBurfdlbMESxyz]))(2'|'2|2|'|3)?/.exec(
        src.slice(i),
      );
      if (!m)
        throw new NotationError(
          `Unrecognised move at "${src.slice(i, i + 6)}".`,
        );
      const base = m[1] ? m[1].toLowerCase() : m[2]!;
      const suffix = m[3] ?? "";
      const amount = suffix.includes("2")
        ? 2
        : suffix === "'" || suffix === "3"
          ? 3
          : 1;
      push([{ base, amount }]);
      i += m[0].length;
    }
  }
  if (stack.length !== 1) throw new NotationError("Unmatched opening bracket.");
  return stack[0]!;
}

export function formatMoves(moves: readonly Move[]): string {
  return moves
    .map((m) => m.base + (m.amount === 2 ? "2" : m.amount === 3 ? "'" : ""))
    .join(" ");
}

export function normalizeAlg(text: string): string {
  return formatMoves(parseAlg(text));
}

export function invertMoves(moves: readonly Move[]): Move[] {
  return [...moves]
    .reverse()
    .map((m) => ({ base: m.base, amount: (4 - m.amount) as 1 | 2 | 3 }));
}

export function solvedState(): State {
  return FACES.flatMap((f) => Array<Face>(9).fill(f));
}

export function applyMoves(state: State, moves: readonly Move[]): State {
  let current = state.slice();
  for (const move of moves) {
    const perm = BASE_PERMS.get(move.base);
    if (!perm) throw new NotationError(`Unknown move ${move.base}`);
    for (let t = 0; t < move.amount; t++)
      current = perm.map((from) => current[from]!);
  }
  return current;
}

export function applyAlg(state: State, alg: string): State {
  return applyMoves(state, parseAlg(alg));
}

const CENTERS = [4, 13, 22, 31, 40, 49];

/** All 24 whole-cube rotations as move lists. */
export const ROTATIONS: readonly string[] = [
  "",
  "x",
  "x'",
  "x2",
  "z",
  "z'",
].flatMap((a) => ["", "y", "y2", "y'"].map((b) => `${a} ${b}`.trim()));

export function centersAreHome(state: State): boolean {
  return CENTERS.every((i, f) => state[i] === FACES[f]);
}

/** Rotates the whole cube so every centre is back on its home face. */
export function reorient(state: State): State {
  for (const rotation of ROTATIONS) {
    const next = applyAlg(state, rotation);
    if (centersAreHome(next)) return next;
  }
  throw new Error("State has an impossible centre arrangement.");
}

export function statesEqual(a: State, b: State): boolean {
  return a.every((v, i) => v === b[i]);
}

export function isSolvedAnyOrientation(state: State): boolean {
  return FACES.every((_, f) => {
    const first = state[f * 9];
    return state.slice(f * 9, f * 9 + 9).every((v) => v === first);
  });
}

/**
 * Rewrites a sequence containing wide, slice and rotation moves as outer face
 * turns, given that the cube starts and should finish in the home orientation.
 * Any leftover whole-cube rotation is dropped.
 */
export function toFaceTurns(moves: readonly Move[]): Move[] {
  // frame maps a face as currently held to the face of the unrotated core.
  let frame: Record<Face, Face> = {
    U: "U",
    R: "R",
    F: "F",
    D: "D",
    L: "L",
    B: "B",
  };
  const ROTATE: Record<string, Partial<Record<Face, Face>>> = {
    // new[position] = old[position it came from]
    x: { U: "F", B: "U", D: "B", F: "D" },
    y: { F: "R", L: "F", B: "L", R: "B" },
    z: { R: "U", D: "R", L: "D", U: "L" },
  };
  const out: Move[] = [];
  const rotate = (axis: string, amount: number) => {
    for (let t = 0; t < amount % 4; t++) {
      const next = { ...frame };
      for (const [to, from] of Object.entries(ROTATE[axis]!))
        next[to as Face] = frame[from as Face];
      frame = next;
    }
  };
  const turn = (face: Face, amount: number) => {
    const base = frame[face];
    const last = out[out.length - 1];
    if (last && last.base === base) {
      const total = (last.amount + amount) % 4;
      out.pop();
      if (total) out.push({ base, amount: total as 1 | 2 | 3 });
    } else if (amount % 4) {
      out.push({ base, amount: (amount % 4) as 1 | 2 | 3 });
    }
  };
  for (const { base, amount: a } of moves) {
    const inv = 4 - a;
    switch (base) {
      case "x":
      case "y":
      case "z":
        rotate(base, a);
        break;
      // wide move = opposite face turn followed by a rotation
      case "r":
        turn("L", a);
        rotate("x", a);
        break;
      case "l":
        turn("R", a);
        rotate("x", inv);
        break;
      case "u":
        turn("D", a);
        rotate("y", a);
        break;
      case "d":
        turn("U", a);
        rotate("y", inv);
        break;
      case "f":
        turn("B", a);
        rotate("z", a);
        break;
      case "b":
        turn("F", a);
        rotate("z", inv);
        break;
      case "M":
        turn("R", a);
        turn("L", inv);
        rotate("x", inv);
        break;
      case "E":
        turn("U", a);
        turn("D", inv);
        rotate("y", inv);
        break;
      case "S":
        turn("F", inv);
        turn("B", a);
        rotate("z", a);
        break;
      default:
        turn(base as Face, a);
    }
  }
  return out;
}
