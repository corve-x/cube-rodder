import { useState } from "react";
import { formatMs } from "../core/format";
import { summarize, type Rolling } from "../core/stats";
import type { Solve } from "../core/types";
import { useSettings } from "../ui/hooks";
import { AverageDialog } from "./SolveViews";

export function Tile({
  label,
  value,
  onClick,
}: {
  label: string;
  value: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <span className="muted block text-xs">{label}</span>
      <span className="mono text-lg">{value}</span>
    </>
  );
  return onClick ? (
    <button
      type="button"
      className="btn !block !py-1 text-center"
      onClick={onClick}
      aria-label={`${label} ${value}, show solves`}
    >
      {body}
    </button>
  ) : (
    <div
      className="rounded-xl border px-3 py-1 text-center"
      style={{ borderColor: "transparent" }}
      aria-label={`${label} ${value}`}
    >
      {body}
    </div>
  );
}

export function SessionStats({
  solves,
  all = false,
}: {
  solves: Solve[];
  all?: boolean;
}) {
  const settings = useSettings();
  const [open, setOpen] = useState<{ title: string; rolling: Rolling } | null>(
    null,
  );
  const s = summarize(solves);
  const show = all
    ? {
        best: true,
        ao5: true,
        ao12: true,
        bestAo5: true,
        bestAo12: true,
        count: true,
        mean: true,
      }
    : settings.stats;
  const f = (v: number | null, round = false) =>
    formatMs(v, settings.precision, round);
  const average = (key: keyof typeof show, title: string, r: Rolling | null) =>
    show[key] && (
      <Tile
        label={title}
        value={r ? f(r.average.value, true) : "—"}
        onClick={r ? () => setOpen({ title, rolling: r }) : undefined}
      />
    );
  return (
    <div className="flex flex-wrap justify-center gap-2" data-testid="stats">
      {show.best && <Tile label="Best" value={f(s.best)} />}
      {average("ao5", "Ao5", s.ao5)}
      {average("bestAo5", "Best Ao5", s.bestAo5)}
      {average("ao12", "Ao12", s.ao12)}
      {average("bestAo12", "Best Ao12", s.bestAo12)}
      {show.mean && <Tile label="Mean" value={f(s.mean, true)} />}
      {show.count && <Tile label="Solves" value={String(s.count)} />}
      {open && (
        <AverageDialog
          solves={solves}
          {...open}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
