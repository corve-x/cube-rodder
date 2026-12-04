//for cube diagrams
import { gripColors } from "../cube/colors";
import { AUFS, topView, type CaseKind } from "../cube/lastLayer";
import { parseAlg } from "../cube/notation";
import { applyMoves, type Face } from "../cube/state";
import { stateFromDiagram } from "../data/catalog";
import { useSettings } from "../ui/hooks";

export function CaseDiagram({
  kind,
  diagram,
  turns = 0,
  size = 120,
  label,
}: {
  kind: CaseKind;
  diagram: string;
  turns?: number;
  size?: number;
  label: string;
}) {
  const settings = useSettings();
  const grip = gripColors(settings.topColor, settings.frontColor);
  const t = ((turns % 4) + 4) % 4;
  const view = topView(
    applyMoves(stateFromDiagram(kind, diagram), parseAlg(AUFS[t])),
  );
  const lit = settings.cubeColors[grip.U];
  const fill = (f: Face) =>
    kind === "oll"
      ? f === "U"
        ? lit
        : "var(--sticker-off)"
      : settings.cubeColors[grip[f]];
  const stroke = { stroke: "#0b0c0e", strokeWidth: 1.5 };
  const cells = [0, 1, 2];
  const sideRect = (side: "B" | "R" | "F" | "L", i: number) => {
    const f = view[side][i];
    const at = 22 + i * 32;
    const box =
      side === "B"
        ? { x: at, y: 5, width: 28, height: 13 }
        : side === "F"
          ? { x: at, y: 118, width: 28, height: 13 }
          : side === "L"
            ? { x: 5, y: at, width: 13, height: 28 }
            : { x: 118, y: at, width: 13, height: 28 };
    const off = kind === "oll" && f !== "U";
    return (
      <rect
        key={side + i}
        {...box}
        rx={3}
        fill={fill(f)}
        opacity={off ? 0.22 : 1}
        {...stroke}
        data-side={side}
        data-index={i}
        data-lit={kind === "oll" ? f === "U" : f}
      />
    );
  };
  // The marker names the physical front of the case, wherever the view has turned it.
  const marker = [
    { x: 68, y: 144, r: 0 },
    { x: -8, y: 68, r: 90 },
    { x: 68, y: -8, r: 180 },
    { x: 144, y: 68, r: 270 },
  ][t];
  return (
    <svg
      width={size}
      height={size}
      viewBox="-18 -18 172 172"
      role="img"
      aria-label={label}
      data-turns={t}
      style={{ maxWidth: "100%", height: "auto" }}
    >
      {cells.flatMap((r) =>
        cells.map((c) => (
          <rect
            key={`${r}${c}`}
            x={21 + c * 32}
            y={21 + r * 32}
            width={30}
            height={30}
            rx={4}
            fill={fill(view.top[r * 3 + c])}
            {...stroke}
            data-top={r * 3 + c}
          />
        )),
      )}
      {(["B", "R", "F", "L"] as const).flatMap((s) =>
        cells.map((i) => sideRect(s, i)),
      )}
      <text
        x={marker.x}
        y={marker.y}
        transform={`rotate(${marker.r} ${marker.x} ${marker.y})`}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={13}
        fontWeight={600}
        fill="var(--accent)"
        data-testid="front-marker"
      >
        ▲ FRONT
      </text>
    </svg>
  );
}
