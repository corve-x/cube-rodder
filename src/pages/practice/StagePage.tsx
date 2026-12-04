import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useRef, useState } from "react";
import { ScrambleNet } from "../../components/ScrambleNet";
import { Tile } from "../../components/StatTiles";
import { TimerSurface } from "../../components/TimerSurface";
import { TrendChart } from "../../components/TrendChart";
import { COLORS } from "../../cube/colors";
import { formatDate, formatMs } from "../../core/format";
import { newId } from "../../core/id";
import { median } from "../../core/stats";
import type { TimerResult } from "../../core/timer";
import type { CubeColor, StageAttempt } from "../../core/types";
import { db, saveSettings } from "../../db/db";
import { useScramble, useSettings } from "../../ui/hooks";
import { useTimer } from "../../ui/useTimer";
import { PracticeNav } from "./shared";

const pairTimes = (a: StageAttempt) =>
  [...a.splits, a.rawMs].map((t, i, all) => t - (all[i - 1] ?? 0));

export function StagePage({ stage }: { stage: "cross" | "f2l" }) {
  const settings = useSettings();
  const cross = stage === "cross";
  const attempts = useLiveQuery(
    () => db.stageAttempts.where("stage").equals(stage).sortBy("createdAt"),
    [stage],
  );
  const { scramble, error, advance } = useScramble();
  const [lastId, setLastId] = useState<string | null>(null);
  const [showCube, setShowCube] = useState(false);
  const frozen = useRef({ scramble, crossColor: settings.crossColor });
  const splitsOn = !cross && settings.f2lSplits;

  const onResult = useCallback(
    (r: TimerResult) => {
      const attempt: StageAttempt = {
        id: newId(),
        stage,
        scramble: frozen.current.scramble,
        ...(stage === "cross" ? { crossColor: frozen.current.crossColor } : {}),
        rawMs: r.rawMs,
        splits: r.splits,
        note: "",
        createdAt: Date.now(),
        ...(r.inspectionMs === undefined
          ? {}
          : { inspectionMs: r.inspectionMs }),
      };
      setLastId(attempt.id);
      db.stageAttempts
        .add(attempt)
        .catch(() =>
          alert(`Could not save the attempt (${formatMs(r.rawMs, 3)}).`),
        );
    },
    [stage],
  );

  const timer = useTimer(
    {
      holdMs: settings.holdMs,
      inspection: settings.stageInspection,
      inspectionPenalties: false,
      splits: splitsOn,
      maxSplits: 3,
    },
    onResult,
    !scramble,
  );
  const { phase, held, splits } = timer.state;
  const busy = held !== null || phase === "inspecting" || phase === "running";
  if (!busy) frozen.current = { scramble, crossColor: settings.crossColor };
  const last = attempts?.find((a) => a.id === lastId);
  const times = (attempts ?? []).map((a) => a.rawMs);
  const f = (v: number | null) => formatMs(v, settings.precision);
  const reset = () => {
    timer.controller.dispatch({ type: "reset" });
    setLastId(null);
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 p-3">
      <div className="focus-hide flex flex-wrap items-center justify-between gap-2">
        <h1 className="h1">{cross ? "Cross practice" : "F2L practice"}</h1>
        <PracticeNav current={stage} />
      </div>
      <div className="focus-hide panel grid gap-2">
        <p className="m-0 font-semibold">
          {cross
            ? `Scramble with white on top and green in front, then solve the ${settings.crossColor} cross.`
            : "Apply the scramble and solve your cross before starting."}
        </p>
        <p className="muted m-0 text-xs sm:text-sm">
          {cross
            ? "Start when ready. Stop once the cross is solved and aligned with the side centres."
            : "Start when you are ready to work on F2L. Stop after all four pairs are inserted."}{" "}
          This app records your inputs; completion is self-reported.
        </p>
        <p className="scramble m-0 min-h-[3.4em]" data-testid="scramble">
          {error
            ? "The scramble generator did not start."
            : (busy ? frozen.current.scramble : scramble) || (
                <span className="muted">Generating…</span>
              )}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            className="btn"
            disabled={!scramble || !last}
            onClick={reset}
          >
            Retry this scramble
          </button>
          <button
            type="button"
            className="btn"
            disabled={!scramble && !error}
            onClick={() => {
              reset();
              advance();
            }}
          >
            New scramble
          </button>
          <button
            type="button"
            className="btn"
            aria-expanded={showCube}
            onClick={() => setShowCube(!showCube)}
          >
            {showCube ? "Hide cube" : "Show cube"}
          </button>
        </div>
        {showCube && scramble && (
          <div className="flex justify-center">
            <ScrambleNet scramble={scramble} />
          </div>
        )}
      </div>

      <TimerSurface
        timer={timer}
        label={`${cross ? "Cross" : "F2L"} timing surface`}
        idleText={formatMs(last?.rawMs ?? 0, settings.precision)}
        className="min-h-[26dvh]"
        disabledReason={scramble ? undefined : "Waiting for the scramble…"}
      />

      {splitsOn && (
        <div
          className="flex min-h-24 flex-col items-center gap-1"
          style={{ position: "relative", zIndex: 40 }}
        >
          {phase === "running" && (
            <button
              type="button"
              className="btn btn-accent !min-h-16 w-full max-w-sm text-lg"
              data-testid="split-button"
              disabled={splits.length >= 3}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                timer.controller.dispatch({
                  type: "split",
                  t: performance.now(),
                });
              }}
              onClick={(e) => {
                if (e.detail === 0)
                  timer.controller.dispatch({
                    type: "split",
                    t: performance.now(),
                  });
              }}
            >
              {splits.length >= 3
                ? "Three splits recorded — stop after the last pair"
                : `Split: pair ${splits.length + 1} done (S)`}
            </button>
          )}
          <p className="mono m-0 text-sm" data-testid="live-splits">
            {(phase === "running" ? splits : (last?.splits ?? []))
              .map((s, i) => `P${i + 1} ${f(s)}`)
              .join(" · ")}
          </p>
        </div>
      )}

      <div className="focus-hide flex flex-wrap items-center justify-center gap-4 text-sm">
        {cross && (
          <label className="flex items-center gap-2">
            Cross colour
            <select
              className="field !w-auto"
              value={settings.crossColor}
              onChange={(e) => {
                void saveSettings({ crossColor: e.target.value as CubeColor });
                e.target.blur();
              }}
            >
              {COLORS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={settings.stageInspection}
            onChange={(e) => {
              void saveSettings({ stageInspection: e.target.checked });
              e.target.blur();
            }}
          />
          Inspect first (no penalties)
        </label>
        {!cross && (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.f2lSplits}
              onChange={(e) => {
                void saveSettings({ f2lSplits: e.target.checked });
                e.target.blur();
              }}
            />
            Record pair splits
          </label>
        )}
      </div>

      <div className="focus-hide grid gap-3">
        {last && (
          <div className="panel grid gap-2" data-testid="last-attempt">
            <label className="label" htmlFor="stage-note">
              Note on the last attempt (optional)
            </label>
            <input
              id="stage-note"
              className="field"
              key={last.id}
              defaultValue={last.note}
              onBlur={(e) =>
                void db.stageAttempts.update(last.id, { note: e.target.value })
              }
            />
            <button
              type="button"
              className="btn btn-danger justify-self-start"
              onClick={() => {
                void db.stageAttempts.delete(last.id);
                reset();
              }}
            >
              Undo attempt
            </button>
          </div>
        )}
        <div
          className="flex flex-wrap justify-center gap-2"
          data-testid="stage-stats"
        >
          <Tile
            label="Personal best"
            value={times.length ? f(Math.min(...times)) : "—"}
          />
          <Tile label="Median" value={f(median(times))} />
          <Tile label="Attempts" value={String(times.length)} />
        </div>
        <div className="panel">
          <h2 className="h2">Trend</h2>
          <TrendChart
            series={[
              { name: stage, values: times.slice(-60), color: "var(--accent)" },
            ]}
            caption={`Last ${Math.min(60, times.length)} attempts, all colours`}
          />
        </div>
        <div className="panel overflow-x-auto">
          <h2 className="h2">Recent attempts</h2>
          {!attempts?.length ? (
            <p className="muted text-sm">Nothing recorded yet.</p>
          ) : (
            <table className="table" data-testid="stage-history">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>{cross ? "Colour" : "Pair times"}</th>
                  <th>Scramble / note</th>
                  <th>Date</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {[...attempts]
                  .reverse()
                  .slice(0, 25)
                  .map((a) => (
                    <tr key={a.id}>
                      <td className="mono">{f(a.rawMs)}</td>
                      <td className="mono text-xs">
                        {cross
                          ? a.crossColor
                          : a.splits.length
                            ? pairTimes(a).map(f).join(" / ")
                            : "—"}
                      </td>
                      <td className="text-xs">
                        <details>
                          <summary>{a.note || "Scramble"}</summary>
                          <span className="mono">{a.scramble}</span>
                        </details>
                      </td>
                      <td className="muted text-xs">
                        {formatDate(a.createdAt)}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          aria-label={`Delete attempt ${f(a.rawMs)}`}
                          onClick={() => {
                            if (confirm("Delete this attempt?"))
                              void db.stageAttempts.delete(a.id);
                          }}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
