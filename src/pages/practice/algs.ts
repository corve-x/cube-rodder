import { setupSequence, type Auf } from "../../cube/lastLayer";
import type { Algorithm, CubeCase } from "../../data/catalog";
import type { CustomAlg } from "../../core/types";

export interface AlgOption {
  id: string;
  label: string;
  display: string;
  executable: string;
  preAuf: Auf;
  finalAuf: Auf;
  verified: boolean;
  source: Algorithm["source"] | "yours";
  archived: boolean;
  custom?: CustomAlg;
}

export function algOptions(c: CubeCase, custom: CustomAlg[]): AlgOption[] {
  return [
    ...c.algorithms.map((a) => ({
      ...a,
      label: `Algorithm ${a.label}`,
      verified: true,
      archived: false,
    })),
    ...custom
      .filter((a) => a.caseId === c.id)
      .map((a) => ({
        id: a.id,
        label: `${a.name} (v${a.revision})`,
        display: a.notation,
        executable: a.notation,
        preAuf: a.preAuf,
        finalAuf: a.finalAuf,
        verified: a.verified,
        source: "yours" as const,
        archived: a.archived,
        custom: a,
      })),
  ];
}

/** Setup for this algorithm; unverified sequences fall back to the case's verified setup. */
export function setupOf(c: CubeCase, a: AlgOption, auf: Auf): string {
  const from = a.verified ? a : c.algorithms[0];
  return setupSequence(from.preAuf, from.executable, from.finalAuf, auf);
}

const UNDO: Record<Auf, string> = { "": "", U: "U'", U2: "U2", "U'": "U" };

/** How to begin the algorithm from what is on the cube after a setup with `auf`. */
export function startingMoves(a: AlgOption, auf: Auf): string {
  const turns = (x: string) => ({ "": 0, U: 1, U2: 2, "U'": 3 })[x] ?? 0;
  const total = (turns(UNDO[auf]) + turns(a.preAuf)) % 4;
  return ["", "U", "U2", "U'"][total];
}
