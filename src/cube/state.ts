import {
  invertMoves,
  parseAlg,
  simplify,
  type Base,
  type Move,
} from "./notation";

export type Face = "U" | "R" | "F" | "D" | "L" | "B";
export const FACES: Face[] = ["U", "R", "F", "D", "L", "B"];
export type CubeState = Face[];

type Vec = [number, number, number];
interface Sticker {
  pos: Vec;
  normal: Vec;
}

const layout: Record<Face, (r: number, c: number) => Sticker> = {
  U: (r, c) => ({ pos: [c - 1, 1, r - 1], normal: [0, 1, 0] }),
  R: (r, c) => ({ pos: [1, 1 - r, 1 - c], normal: [1, 0, 0] }),
  F: (r, c) => ({ pos: [c - 1, 1 - r, 1], normal: [0, 0, 1] }),
  D: (r, c) => ({ pos: [c - 1, -1, 1 - r], normal: [0, -1, 0] }),
  L: (r, c) => ({ pos: [-1, 1 - r, c - 1], normal: [-1, 0, 0] }),
  B: (r, c) => ({ pos: [1 - c, 1 - r, -1], normal: [0, 0, -1] }),
};

const STICKERS: Sticker[] = FACES.flatMap((f) =>
  [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => layout[f](r, c))),
);
const key = (s: Sticker) => `${s.pos.join()}|${s.normal.join()}`;
const INDEX = new Map(STICKERS.map((s, i) => [key(s), i]));

const SPEC: Record<Base, { axis: 0 | 1 | 2; layers: number[]; dir: 1 | -1 }> = {
  R: { axis: 0, layers: [1], dir: 1 },
  L: { axis: 0, layers: [-1], dir: -1 },
  M: { axis: 0, layers: [0], dir: -1 },
  r: { axis: 0, layers: [0, 1], dir: 1 },
  l: { axis: 0, layers: [-1, 0], dir: -1 },
  x: { axis: 0, layers: [-1, 0, 1], dir: 1 },
  U: { axis: 1, layers: [1], dir: 1 },
  D: { axis: 1, layers: [-1], dir: -1 },
  E: { axis: 1, layers: [0], dir: -1 },
  u: { axis: 1, layers: [0, 1], dir: 1 },
  d: { axis: 1, layers: [-1, 0], dir: -1 },
  y: { axis: 1, layers: [-1, 0, 1], dir: 1 },
  F: { axis: 2, layers: [1], dir: 1 },
  B: { axis: 2, layers: [-1], dir: -1 },
  S: { axis: 2, layers: [0], dir: 1 },
  f: { axis: 2, layers: [0, 1], dir: 1 },
  b: { axis: 2, layers: [-1, 0], dir: -1 },
  z: { axis: 2, layers: [-1, 0, 1], dir: 1 },
};

function rotate(v: Vec, axis: 0 | 1 | 2, dir: 1 | -1): Vec {
  const [x, y, z] = v;
  const r: Vec = axis === 0 ? [x, z, -y] : axis === 1 ? [-z, y, x] : [y, -x, z];
  if (dir === 1) return r;
  return axis === 0 ? [x, -z, y] : axis === 1 ? [z, y, -x] : [-y, x, z];
}

/** perm[destination] = source, for one clockwise quarter turn. */
const PERMS = Object.fromEntries(
  (Object.keys(SPEC) as Base[]).map((base) => {
    const { axis, layers, dir } = SPEC[base];
    const perm = STICKERS.map((_, i) => i);
    STICKERS.forEach((s, i) => {
      if (!layers.includes(s.pos[axis])) return;
      const dest = INDEX.get(
        key({
          pos: rotate(s.pos, axis, dir),
          normal: rotate(s.normal, axis, dir),
        }),
      )!;
      perm[dest] = i;
    });
    return [base, perm];
  }),
) as Record<Base, number[]>;

export const solvedState = (): CubeState =>
  FACES.flatMap((f) => Array<Face>(9).fill(f));

export function applyMoves(state: CubeState, moves: Move[]): CubeState {
  let s = state;
  for (const m of moves) {
    const p = PERMS[m.base];
    for (let k = 0; k < m.amount; k++) {
      const prev = s;
      s = p.map((src) => prev[src]);
    }
  }
  return s;
}

export const applyAlg = (state: CubeState, alg: string) =>
  applyMoves(state, parseAlg(alg));

const ORIENTATIONS: Move[][] = (() => {
  const tops = ["", "x", "x'", "x2", "z", "z'"];
  const spins = ["", "y", "y2", "y'"];
  return tops.flatMap((t) => spins.map((s) => parseAlg(`${t} ${s}`)));
})();

//rotate whole cube when home pos
export function rehome(state: CubeState): CubeState {
  for (const rot of ORIENTATIONS) {
    const s = applyMoves(state, rot);
    if (FACES.every((f, i) => s[i * 9 + 4] === f)) return s;
  }
  throw new Error("Invalid centre arrangement");
}

export const isSolved = (s: CubeState) =>
  FACES.every((_, i) => {
    const c = s[i * 9 + 4];
    for (let k = 0; k < 9; k++) if (s[i * 9 + k] !== c) return false;
    return true;
  });

const FACE_PARTS: Partial<Record<Base, [string, string]>> = {
  r: ["L", "x"],
  l: ["R", "x'"],
  M: ["L' R", "x'"],
  u: ["D", "y"],
  d: ["U", "y'"],
  E: ["U D'", "y'"],
  f: ["B", "z"],
  b: ["F", "z'"],
  S: ["F' B", "z"],
};
const CYCLE: Record<"x" | "y" | "z", Face[]> = {
  x: ["F", "U", "B", "D"], // x moves F->U->B->D
  y: ["F", "L", "B", "R"],
  z: ["U", "R", "D", "L"],
};

export function toFaceMoves(moves: Move[]): Move[] {
  let frame: Record<Face, Face> = {
    U: "U",
    R: "R",
    F: "F",
    D: "D",
    L: "L",
    B: "B",
  };
  const out: Move[] = [];
  const face = (m: Move) =>
    out.push({ base: frame[m.base as Face], amount: m.amount });
  const spin = (m: Move) => {
    const cyc = CYCLE[m.base as "x" | "y" | "z"];
    for (let k = 0; k < m.amount; k++) {
      const next = { ...frame };
      cyc.forEach((from, i) => {
        next[cyc[(i + 1) % 4]] = frame[from];
      });
      frame = next;
    }
  };
  const visit = (m: Move) => {
    if ("xyz".includes(m.base)) return spin(m);
    const parts = FACE_PARTS[m.base];
    if (!parts) return face(m);
    for (let k = 0; k < m.amount; k++) {
      parseAlg(parts[0]).forEach(face);
      parseAlg(parts[1]).forEach(spin);
    }
  };
  moves.forEach(visit);
  return simplify(out);
}

export const setupFor = (solution: Move[]) =>
  invertMoves(toFaceMoves(solution));
