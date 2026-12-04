import { useState } from "react";
import { formatDate, formatMs, formatSolve } from "../core/format";
import { currentAo, effectiveMs, type Rolling } from "../core/stats";
import type { Penalty, Solve } from "../core/types";
import { db } from "../db/db";
import { useSettings } from "../ui/hooks";
import { ScrambleNet } from "./ScrambleNet";
import { Sheet } from "./Sheet";

export function PenaltyButtons({ solve }: { solve: Solve }) {
  const set = (penalty: Penalty) =>
    void db.solves.update(solve.id, { penalty });
  return (
    <>
      <button
        type="button"
        className={`btn ${solve.penalty === "+2" ? "btn-on" : ""}`}
        aria-pressed={solve.penalty === "+2"}
        onClick={() => set("+2")}
      >
        +2
      </button>
      <button
        type="button"
        className={`btn ${solve.penalty === "dnf" ? "btn-on" : ""}`}
        aria-pressed={solve.penalty === "dnf"}
        onClick={() => set("dnf")}
      >
        DNF
      </button>
      <button
        type="button"
        className="btn"
        disabled={solve.penalty === "none"}
        onClick={() => set("none")}
      >
        Clear penalty
      </button>
    </>
  );
}

export function SolveDialog({
  solve,
  onClose,
}: {
  solve: Solve;
  onClose: () => void;
}) {
  const { precision } = useSettings();
  const [comment, setComment] = useState(solve.comment);
  const close = () => {
    if (comment !== solve.comment) void db.solves.update(solve.id, { comment });
    onClose();
  };
  return (
    <Sheet title="Solve" onClose={close}>
      <p className="mono m-0 text-center text-4xl" data-testid="dialog-time">
        {formatSolve(solve, precision)}
      </p>
      <p className="muted mt-1 text-center text-sm">
        {formatDate(solve.createdAt)} · measured {formatMs(solve.rawMs, 3)}
        {solve.inspectionMs !== undefined &&
          ` · inspection ${formatMs(solve.inspectionMs, 2)}`}
      </p>
      <p className="scramble !text-base">
        {solve.scramble || "No scramble recorded"}
      </p>
      {solve.scramble && (
        <div className="flex justify-center">
          <ScrambleNet scramble={solve.scramble} />
        </div>
      )}
      <div className="my-3 flex flex-wrap justify-center gap-2">
        <PenaltyButtons solve={solve} />
      </div>
      <label className="label" htmlFor="solve-note">
        Note
      </label>
      <textarea
        id="solve-note"
        className="field"
        rows={3}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      <div className="mt-3 flex justify-between">
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => {
            if (confirm("Delete this solve?")) {
              void db.solves.delete(solve.id);
              onClose();
            }
          }}
        >
          Delete solve
        </button>
        <button type="button" className="btn btn-accent" onClick={close}>
          Save
        </button>
      </div>
    </Sheet>
  );
}

export function AverageDialog({
  solves,
  rolling,
  title,
  onClose,
}: {
  solves: Solve[];
  rolling: Rolling;
  title: string;
  onClose: () => void;
}) {
  const { precision } = useSettings();
  const [open, setOpen] = useState<string | null>(null);
  const window = solves.slice(
    rolling.start,
    rolling.start + rolling.average.size,
  );
  const detail = solves.find((s) => s.id === open);
  return (
    <Sheet
      title={`${title}: ${formatMs(rolling.average.value, precision, true)}`}
      onClose={onClose}
    >
      <p className="muted mt-0 text-sm">
        Penalties applied. The best and worst are trimmed (shown in brackets).
        Select a solve for its scramble.
      </p>
      <ol className="m-0 list-none p-0" data-testid="average-list">
        {window.map((s, i) => {
          const trimmed =
            i === rolling.average.bestIndex
              ? "best"
              : i === rolling.average.worstIndex
                ? "worst"
                : null;
          return (
            <li key={s.id}>
              <button
                type="button"
                className="btn mb-1 w-full !justify-between"
                onClick={() => setOpen(s.id)}
              >
                <span className="muted">#{rolling.start + i + 1}</span>
                <span className="mono">
                  {trimmed
                    ? `(${formatSolve(s, precision)})`
                    : formatSolve(s, precision)}
                </span>
                <span className="muted w-24 text-right text-xs">
                  {trimmed ? `trimmed ${trimmed}` : "counted"}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {detail && <SolveDialog solve={detail} onClose={() => setOpen(null)} />}
    </Sheet>
  );
}

export function SolveList({
  solves,
  limit,
}: {
  solves: Solve[];
  limit?: number;
}) {
  const { precision } = useSettings();
  const [open, setOpen] = useState<string | null>(null);
  const [shown, setShown] = useState(limit ?? 50);
  const detail = solves.find((s) => s.id === open);
  if (!solves.length)
    return <p className="muted text-sm">No solves in this session yet.</p>;
  const rows = solves
    .map((s, i) => ({ s, i }))
    .reverse()
    .slice(0, shown);
  return (
    <>
      <table className="table" data-testid="solve-list">
        <thead>
          <tr>
            <th>#</th>
            <th>Time</th>
            <th>Ao5</th>
            <th>When</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ s, i }) => {
            const ao5 = currentAo(solves.slice(Math.max(0, i - 4), i + 1), 5);
            return (
              <tr key={s.id} data-testid="solve-row">
                <td className="muted">{i + 1}</td>
                <td>
                  <button
                    type="button"
                    className="btn btn-sm mono"
                    onClick={() => setOpen(s.id)}
                    aria-label={`Solve ${i + 1}: ${formatSolve(s, precision)}${s.comment ? ", has note" : ""}`}
                  >
                    {formatSolve(s, precision)}
                    {s.comment && " ✎"}
                  </button>
                </td>
                <td className="mono muted">
                  {ao5 ? formatMs(ao5.average.value, precision, true) : "—"}
                </td>
                <td className="muted text-xs">{formatDate(s.createdAt)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {solves.length > shown && (
        <button
          type="button"
          className="btn mt-2 w-full"
          onClick={() => setShown(shown + 100)}
        >
          Show older solves ({solves.length - shown})
        </button>
      )}
      {detail && <SolveDialog solve={detail} onClose={() => setOpen(null)} />}
    </>
  );
}

export const timesOf = (solves: { rawMs: number; penalty?: Penalty }[]) =>
  solves.map(effectiveMs);
