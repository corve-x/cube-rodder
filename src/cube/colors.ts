import type { CubeColor } from "../core/types";
import { parseAlg } from "./notation";
import { applyMoves, solvedState, type Face } from "./state";

// Standard colour scheme, the grip used for WCA scrambles(white top, green front)
export const WCA: Record<Face, CubeColor> = {
  U: "white",
  R: "red",
  F: "green",
  D: "yellow",
  L: "orange",
  B: "blue",
};
export const COLORS: CubeColor[] = [
  "white",
  "yellow",
  "green",
  "blue",
  "red",
  "orange",
];

const grips = ["", "x", "x'", "x2", "z", "z'"].flatMap((a) =>
  ["", "y", "y2", "y'"].map((b) => {
    const s = applyMoves(solvedState(), parseAlg(`${a} ${b}`));
    return Object.fromEntries(
      (["U", "R", "F", "D", "L", "B"] as Face[]).map((f, i) => [
        f,
        WCA[s[i * 9 + 4]],
      ]),
    ) as Record<Face, CubeColor>;
  }),
);

//colour on each face for the grip
export function gripColors(
  top: CubeColor,
  front: CubeColor,
): Record<Face, CubeColor> {
  return (
    grips.find((g) => g.U === top && g.F === front) ??
    grips.find((g) => g.U === top)!
  );
}

export const frontChoices = (top: CubeColor) =>
  grips.filter((g) => g.U === top).map((g) => g.F);
