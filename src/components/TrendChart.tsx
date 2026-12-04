import { formatMs } from "../core/format";
import { median } from "../core/stats";

export interface Series {
  name: string;
  values: number[];
  color: string;
  dash?: string;
}

//times in order, DNF skipped
export function TrendChart({
  series,
  caption,
}: {
  series: Series[];
  caption: string;
}) {
  const all = series.flatMap((s) => s.values.filter(Number.isFinite));
  if (all.length < 2)
    return (
      <p className="muted text-sm">A trend appears after two timed attempts.</p>
    );
  const lo = Math.min(...all),
    hi = Math.max(...all),
    span = hi - lo || 1;
  const longest = Math.max(...series.map((s) => s.values.length));
  const x = (i: number) => 46 + (i / Math.max(1, longest - 1)) * 344;
  const y = (v: number) => 108 - ((v - lo) / span) * 96;
  return (
    <figure className="m-0">
      <svg
        viewBox="0 0 400 128"
        className="w-full"
        role="img"
        aria-label={`${caption}. Fastest ${formatMs(lo)}, slowest ${formatMs(hi)}.`}
      >
        {[lo, hi].map((v) => (
          <g key={v}>
            <line x1={46} x2={390} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text
              x={40}
              y={y(v) + 3}
              textAnchor="end"
              fontSize={10}
              fill="var(--muted)"
            >
              {formatMs(v)}
            </text>
          </g>
        ))}
        {series.map((s) => {
          const pts = s.values
            .map((v, i) => (Number.isFinite(v) ? `${x(i)},${y(v)}` : null))
            .filter(Boolean);
          return (
            <g key={s.name}>
              <polyline
                points={pts.join(" ")}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeDasharray={s.dash}
              />
              {pts.length < 60 &&
                pts.map((p, i) => (
                  <circle
                    key={i}
                    cx={p!.split(",")[0]}
                    cy={p!.split(",")[1]}
                    r={2.4}
                    fill={s.color}
                  />
                ))}
            </g>
          );
        })}
        <text x={46} y={124} fontSize={10} fill="var(--muted)">
          older
        </text>
        <text
          x={390}
          y={124}
          fontSize={10}
          fill="var(--muted)"
          textAnchor="end"
        >
          newer
        </text>
      </svg>
      <figcaption className="muted flex flex-wrap gap-3 text-xs">
        <span>{caption}</span>
        {series.length > 1 &&
          series.map((s) => (
            <span key={s.name}>
              <span style={{ color: s.color }}>{s.dash ? "╌╌" : "──"}</span>{" "}
              {s.name}
            </span>
          ))}
        {series.length === 1 && <span>median {formatMs(median(all))}</span>}
      </figcaption>
    </figure>
  );
}
