import {
  checkAlg,
  ollPattern,
  pllPattern,
  setupSequence,
  stateFromSetup,
  VIEW_INDEX,
  type Auf,
  type CaseKind,
} from "../cube/lastLayer";
import { normalizeAlg } from "../cube/notation";
import { solvedState, type CubeState, type Face } from "../cube/state";
import { OLL_SOURCE } from "./ollSource";
import { PLL_SOURCE } from "./pllSource";
import { ollTip, pllTip } from "./tips";

export interface Algorithm {
  id: string;
  label: string;
  display: string;
  executable: string;
  preAuf: Auf;
  finalAuf: Auf;
  source: "guide" | "added";
}

export interface CubeCase {
  id: string;
  kind: CaseKind;
  number?: number;
  name: string;
  nickname?: string;
  aliases: string[];
  category: string;
  diagram: string;
  recognitionView: "top-down with side stickers";
  tip: string;
  setup: string;
  algorithms: Algorithm[];
}

export function stateFromDiagram(kind: CaseKind, diagram: string): CubeState {
  const s = solvedState();
  const parts = diagram.split(".");
  const groups =
    kind === "oll"
      ? (["top", "B", "R", "F", "L"] as const)
      : (["B", "R", "F", "L"] as const);
  groups.forEach((g, i) =>
    VIEW_INDEX[g].forEach((index, j) => {
      // For OLL only "last-layer colour or not" matters; F stands for "not"
      s[index] =
        kind === "oll"
          ? parts[i][j] === "1"
            ? "U"
            : "F"
          : (parts[i][j] as Face);
    }),
  );
  s[4] = "U";
  return s;
}

/** Extra PLL algorithms that are not in the guide, so every popular case can be compared */
const ADDED_PLL: Record<string, string[]> = {
  Ua: ["M2 U M U2 M' U M2"],
  Ub: ["M2 U' M U2 M' U' M2"],
  Ab: ["l U' R D2 R' U R D2 R2"],
  E: ["R2 U R' U' y (R U R' U') (R U R' U') R U R' y' R U' R2"],
  T: [
    "R2 U R2 U' R2 U' D R2 U' R2 U R2 D'",
    "(R U R' U') (R' F R2 U') R' U F' L' U L",
  ],
  F: ["R' U R U' R2 F' U' F U R F R' F' R2"],
  Jb: ["R U2 R' U' R U2 L' U R' U' L"],
  Ra: ["R U R' F' R U2 R' U2 R' F R U R U2 R'"],
  Rb: ["R' U2 R' D' R U' R' D R U R U' R' U' R"],
  Y: ["F R' F R2 U' R' U' R U R' F' R U R' U' F'"],
  V: ["R U' R U R' D R D' R U' D R2 U R2 D' R2"],
  Na: ["z U R' D R2 U' R D' U R' D R2 U' R D' z'"],
  Nb: ["z D' R U' R2 D R' U D' R U' R2 D R' U z'"],
  Gc: ["R2 U' R U' R U R' U R2 D' U R U' R' D"],
  Gd: ["R U R' U' D R2 U' R U' R' U R' U R2 D'"],
};

const DISPLAY_NICKNAME: Record<string, string> = {
  "Anti-Nazi": "Dot Pair (anti)",
  Nazi: "Dot Pair",
};

const LABELS = "ABCDEFGH";

function buildAlgorithms(
  caseId: string,
  kind: CaseKind,
  diagram: string,
  guide: readonly string[],
  added: string[],
): Algorithm[] {
  const state = stateFromDiagram(kind, diagram);
  return [
    ...guide.map((a) => [a, "guide"] as const),
    ...added.map((a) => [a, "added"] as const),
  ].map(([display, source], i) => {
    const check = checkAlg(kind, state, display);
    if (!check.ok)
      throw new Error(`Catalog algorithm does not solve ${caseId}: ${display}`);
    return {
      id: `${caseId}:${LABELS[i].toLowerCase()}`,
      label: LABELS[i],
      display,
      executable: normalizeAlg(display),
      preAuf: check.preAuf,
      finalAuf: check.finalAuf,
      source,
    };
  });
}

const OLL: CubeCase[] = OLL_SOURCE.map((c) => {
  const id = `oll-${c.number}`;
  const nickname = DISPLAY_NICKNAME[c.nickname] ?? c.nickname;
  const algorithms = buildAlgorithms(id, "oll", c.diagram, c.algs, []);
  const a = algorithms[0];
  return {
    id,
    kind: "oll" as const,
    number: c.number,
    name: `OLL ${c.number}`,
    nickname,
    aliases: [
      ...new Set([`oll${c.number}`, String(c.number), c.nickname, nickname]),
    ],
    category: c.category,
    diagram: c.diagram,
    recognitionView: "top-down with side stickers" as const,
    tip: ollTip(c.diagram),
    setup: setupSequence(a.preAuf, a.executable, ""),
    algorithms,
  };
}).sort((x, y) => x.number! - y.number!);

const PLL: CubeCase[] = PLL_SOURCE.map((c) => {
  const id = `pll-${c.name.toLowerCase()}`;
  const algorithms = buildAlgorithms(
    id,
    "pll",
    c.diagram,
    c.algs,
    ADDED_PLL[c.name] ?? [],
  );
  const a = algorithms[0];
  return {
    id,
    kind: "pll" as const,
    name: `${c.name} perm`,
    aliases: [c.name, `${c.name}-perm`, `${c.name} perm`],
    category: c.category,
    diagram: c.diagram,
    recognitionView: "top-down with side stickers" as const,
    tip: pllTip(c.diagram),
    setup: setupSequence(a.preAuf, a.executable, a.finalAuf),
    algorithms,
  };
});

export const CASES: CubeCase[] = [...OLL, ...PLL];
export const OLL_CASES = OLL;
export const PLL_CASES = PLL;
const BY_ID = new Map(CASES.map((c) => [c.id, c]));
export const getCase = (id: string) => BY_ID.get(id);

export const casePattern = (kind: CaseKind, s: CubeState) =>
  kind === "oll" ? ollPattern(s) : pllPattern(s);
export const caseStateFromSetup = (setup: string) => stateFromSetup(setup);

export function searchCases(list: CubeCase[], query: string): CubeCase[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  if (/^\d+$/.test(q)) return list.filter((c) => String(c.number) === q);
  const compact = q.replace(/[\s-]+/g, "");
  const exact = list.filter((c) =>
    c.aliases.some((a) => a.toLowerCase().replace(/[\s-]+/g, "") === compact),
  );
  if (exact.length) return exact;
  return list.filter((c) =>
    [c.name, c.category, ...c.aliases].some((a) =>
      a
        .toLowerCase()
        .replace(/[\s-]+/g, "")
        .includes(compact),
    ),
  );
}
