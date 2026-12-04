import { useState } from "react";
import { TrendChart } from "../../components/TrendChart";
import { formatDate, formatMs } from "../../core/format";
import { attemptSummary, compareAlgorithms } from "../../core/practice";
import type { AlgAttempt, DrillMode } from "../../core/types";
import { db } from "../../db/db";
import { useSettings } from "../../ui/hooks";
import type { AlgOption } from "./algs";

export const MODE_NAMES: Record<DrillMode, string> = {
  execution: "Execution only",
  recognition: "Recognition + execution",
};
const COLORS = [
  "var(--accent)",
  "#4fa8ff",
  "#4fd18b",
  "#d58cff",
  "#ff7b72",
  "#8b9bb0",
];

export function CaseHistory({
  caseId,
  attempts,
  options,
  mode,
  onMode,
}: {
  caseId: string;
  attempts: AlgAttempt[];
  options: AlgOption[];
  mode: DrillMode;
  onMode: (m: DrillMode) => void;
}) {
  const { precision } = useSettings();
  const [limit, setLimit] = useState(15);
  const f = (v: number | null, round = false) => formatMs(v, precision, round);
  const inMode = attempts
    .filter((a) => a.mode === mode)
    .sort((a, b) => a.createdAt - b.createdAt);
  const total = attemptSummary(inMode);
  const rows = compareAlgorithms(attempts, caseId, mode);
  const name = (id: string) =>
    options.find((o) => o.id === id)?.label ?? "Removed algorithm";
  const used = options.filter((o) => rows.has(o.id));
  return (
    <section
      className="panel grid gap-3 overflow-x-auto"
      aria-label="History for this case"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="h2 !m-0">Compare algorithms</h2>
        <div role="group" aria-label="History mode" className="flex gap-1">
          {(Object.keys(MODE_NAMES) as DrillMode[]).map((m) => (
            <button
              key={m}
              type="button"
              className={`btn btn-sm ${mode === m ? "btn-on" : ""}`}
              aria-pressed={mode === m}
              onClick={() => onMode(m)}
            >
              {MODE_NAMES[m]}
            </button>
          ))}
        </div>
      </div>
      <p className="m-0 text-sm">
        This case: {total.count} attempts · best{" "}
        <span className="mono">{f(total.best)}</span> · median{" "}
        <span className="mono">{f(total.median)}</span>
      </p>
      {!used.length ? (
        <p className="muted text-sm">
          No {MODE_NAMES[mode].toLowerCase()} attempts yet.
        </p>
      ) : (
        <>
          <table className="table" data-testid="comparison">
            <thead>
              <tr>
                <th>Algorithm</th>
                <th>n</th>
                <th>Best</th>
                <th>Median</th>
                <th>Last 5 mean</th>
                {mode === "recognition" && <th>Hints / misses</th>}
              </tr>
            </thead>
            <tbody>
              {used.map((o) => {
                const r = rows.get(o.id)!;
                return (
                  <tr key={o.id} data-alg={o.id}>
                    <td>
                      {o.label}
                      {o.archived && (
                        <span className="muted"> · old revision</span>
                      )}
                    </td>
                    <td className="mono">{r.count}</td>
                    <td className="mono">{f(r.best)}</td>
                    <td className="mono">{f(r.median)}</td>
                    <td className="mono">{f(r.recentMean, true)}</td>
                    {mode === "recognition" && (
                      <td className="mono">
                        {r.hints} / {r.misses}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <TrendChart
            caption="Improvement history, each algorithm in attempt order"
            series={used.map((o, i) => ({
              name: o.label,
              values: rows.get(o.id)!.times.slice(-60),
              color: COLORS[i % COLORS.length],
              dash: i % 2 ? "6 4" : undefined,
            }))}
          />
          <table className="table">
            <thead>
              <tr>
                <th>Recent</th>
                <th>Algorithm</th>
                <th>Note</th>
                <th>Date</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {[...inMode]
                .reverse()
                .slice(0, limit)
                .map((a) => (
                  <tr key={a.id}>
                    <td className="mono">
                      {f(a.rawMs)}
                      {a.miss && " ✕"}
                      {a.hintUsed && " (hint)"}
                    </td>
                    <td className="text-xs">{name(a.algId)}</td>
                    <td>
                      <input
                        className="field !min-h-8 !text-sm"
                        aria-label="Attempt note"
                        defaultValue={a.note}
                        onBlur={(e) => {
                          if (e.target.value !== a.note)
                            void db.algAttempts.update(a.id, {
                              note: e.target.value,
                            });
                        }}
                      />
                    </td>
                    <td className="muted text-xs">{formatDate(a.createdAt)}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        aria-label={`Delete attempt ${f(a.rawMs)}`}
                        onClick={() => {
                          if (confirm("Delete this attempt?"))
                            void db.algAttempts.delete(a.id);
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {inMode.length > limit && (
            <button
              type="button"
              className="btn btn-sm justify-self-start"
              onClick={() => setLimit(limit + 50)}
            >
              Show more
            </button>
          )}
        </>
      )}
    </section>
  );
}
