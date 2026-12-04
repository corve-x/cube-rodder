import { WCA } from "../cube/colors";
import { applyAlg, solvedState, type Face } from "../cube/state";
import { useSettings } from "../ui/hooks";

// Unfolded net of a scramble in the WCA grip
export function ScrambleNet({ scramble }: { scramble: string }) {
  const { cubeColors } = useSettings();
  let state = solvedState();
  try {
    state = applyAlg(solvedState(), scramble);
  } catch {
    return (
      <p className="muted text-center text-sm">
        This scramble uses notation that cannot be drawn.
      </p>
    );
  }
  const at: Record<Face, [number, number]> = {
    U: [1, 0],
    L: [0, 1],
    F: [1, 1],
    R: [2, 1],
    B: [3, 1],
    D: [1, 2],
  };
  return (
    <svg
      viewBox="0 0 128 96"
      style={{ width: "min(18rem, 100%)" }}
      role="img"
      aria-label="Scrambled cube net, white on top and green in front"
      data-testid="scramble-net"
    >
      {(["U", "R", "F", "D", "L", "B"] as Face[]).flatMap((face, f) =>
        state
          .slice(f * 9, f * 9 + 9)
          .map((sticker, i) => (
            <rect
              key={face + i}
              x={at[face][0] * 32 + (i % 3) * 10 + 1}
              y={at[face][1] * 32 + Math.floor(i / 3) * 10 + 1}
              width={9}
              height={9}
              rx={1.5}
              fill={cubeColors[WCA[sticker]]}
              stroke="#0b0c0e"
              strokeWidth={0.6}
            />
          )),
      )}
    </svg>
  );
}
