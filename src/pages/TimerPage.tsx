import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useRef, useState } from "react";
import { ScrambleNet } from "../components/ScrambleNet";
import { SessionPicker } from "../components/SessionPicker";
import { Sheet } from "../components/Sheet";
import {
  PenaltyButtons,
  SolveDialog,
  SolveList,
} from "../components/SolveViews";
import { SessionStats } from "../components/StatTiles";
import { TimerSurface } from "../components/TimerSurface";
import { formatMs, formatSolve } from "../core/format";
import { newId } from "../core/id";
import type { TimerResult } from "../core/timer";
import type { Solve } from "../core/types";
import { db, saveSettings, sessionSolves } from "../db/db";
import { useScramble, useSettings } from "../ui/hooks";
import { useTimer } from "../ui/useTimer";

export function TimerPage({ openSettings }: { openSettings: () => void }) {
  const settings = useSettings();
  const sessionId = settings.activeSessionId;
  const solves = useLiveQuery(() => sessionSolves(sessionId), [sessionId]);
  const { scramble, error, advance } = useScramble();
  const [lastId, setLastId] = useState<string | null>(null);
  const [fallback, setFallback] = useState<number | null>(null);
  const [removed, setRemoved] = useState<Solve | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saveError, setSaveError] = useState<Solve | null>(null);
  const frozen = useRef({ scramble, sessionId });

  const onResult = useCallback(
    (r: TimerResult) => {
      const solve: Solve = {
        id: newId(),
        ...frozen.current,
        rawMs: r.rawMs,
        penalty: r.penalty,
        comment: "",
        createdAt: Date.now(),
        ...(r.inspectionMs === undefined
          ? {}
          : { inspectionMs: r.inspectionMs }),
      };
      setLastId(solve.id);
      setFallback(r.rawMs);
      db.solves.add(solve).catch(() => setSaveError(solve));
      advance();
    },
    [advance],
  );

  const timer = useTimer(
    {
      holdMs: settings.holdMs,
      inspection: settings.inspection,
      inspectionPenalties: true,
      splits: false,
      maxSplits: 0,
    },
    onResult,
    !scramble,
  );
  const phase = timer.state.phase;
  const busy =
    timer.state.held !== null || phase === "inspecting" || phase === "running";
  // The scramble and session in force when the attempt began are the ones saved with it.
  if (!busy) frozen.current = { scramble, sessionId };

  const last = solves?.find((s) => s.id === lastId);
  const shownScramble = busy ? frozen.current.scramble : scramble;
  const idleText = last
    ? formatSolve(last, settings.precision).replace(/ \(.*/, "")
    : lastId && fallback !== null && !removed
      ? formatMs(fallback, settings.precision)
      : formatMs(0, settings.precision);

  const side = (
    <>
      <h2 className="h2">Recent solves</h2>
      <SolveList solves={solves ?? []} limit={25} />
    </>
  );

  return (
    <div
      className={`mx-auto grid w-full max-w-7xl flex-1 gap-4 px-3 pb-3 ${settings.showHistory ? "lg:grid-cols-[minmax(0,1fr)_22rem]" : ""}`}
    >
      <section className="flex min-w-0 flex-col gap-2" aria-label="Solve timer">
        <div className="focus-hide flex flex-wrap items-center justify-between gap-2 pt-2">
          <div className="hidden sm:block">
            <SessionPicker />
          </div>
          <div className="sm:hidden">
            <SessionPicker manage={false} />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-sm lg:hidden"
              onClick={() => setHistory(true)}
            >
              History
            </button>
            <button
              type="button"
              className="btn btn-sm hidden lg:inline-flex"
              aria-expanded={settings.showHistory}
              onClick={() =>
                void saveSettings({ showHistory: !settings.showHistory })
              }
            >
              {settings.showHistory ? "Hide recent" : "Show recent"}
            </button>
            <button type="button" className="btn btn-sm" onClick={openSettings}>
              Settings
            </button>
          </div>
        </div>
        <div className="focus-hide">
          <p
            className="scramble m-0 min-h-[3.4em] px-1"
            data-testid="scramble"
            aria-live="polite"
          >
            {error
              ? "The scramble generator did not start."
              : shownScramble || (
                  <span className="muted">
                    Generating a random-state scramble…
                  </span>
                )}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              className="btn btn-sm"
              disabled={!scramble && !error}
              onClick={advance}
            >
              {error ? "Try again" : "New scramble"}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!scramble}
              onClick={() => {
                navigator.clipboard?.writeText(scramble).then(
                  () => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  },
                  () => {},
                );
              }}
            >
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              aria-expanded={settings.showScrambleDiagram}
              onClick={() =>
                void saveSettings({
                  showScrambleDiagram: !settings.showScrambleDiagram,
                })
              }
            >
              {settings.showScrambleDiagram ? "Hide cube" : "Show cube"}
            </button>
          </div>
          {settings.showScrambleDiagram && shownScramble && (
            <div className="mt-2 flex flex-col items-center">
              <ScrambleNet scramble={shownScramble} />
              <span className="muted text-xs">
                Scramble with white on top, green in front
              </span>
            </div>
          )}
        </div>

        <TimerSurface
          timer={timer}
          label="Timing surface"
          idleText={idleText}
          className="min-h-[38dvh] flex-1"
          disabledReason={scramble ? undefined : "Waiting for the scramble…"}
        />

        <div
          className="focus-hide flex min-h-24 flex-col items-center justify-center gap-2"
          data-testid="result-actions"
        >
          {saveError && (
            <p role="alert" style={{ color: "var(--bad)" }}>
              Could not save {formatMs(saveError.rawMs, 3)}.{" "}
              <button
                type="button"
                className="btn btn-sm"
                onClick={() =>
                  db.solves.put(saveError).then(() => setSaveError(null))
                }
              >
                Retry save
              </button>
            </p>
          )}
          {last ? (
            <div className="flex flex-wrap justify-center gap-2">
              <PenaltyButtons solve={last} />
              <button
                type="button"
                className="btn"
                onClick={() => setNoteFor(last.id)}
              >
                {last.comment ? "Edit note" : "Add note"}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  void db.solves.delete(last.id);
                  setRemoved(last);
                  setLastId(null);
                }}
              >
                Undo solve
              </button>
            </div>
          ) : (
            removed && (
              <p className="m-0 text-sm">
                Removed {formatSolve(removed, settings.precision)}.{" "}
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    void db.solves.put(removed);
                    setLastId(removed.id);
                    setRemoved(null);
                  }}
                >
                  Put it back
                </button>
              </p>
            )
          )}
        </div>
        <div className="focus-hide">
          <SessionStats solves={solves ?? []} />
        </div>
      </section>

      {settings.showHistory && (
        <aside className="focus-hide panel mt-2 hidden max-h-[calc(100dvh-5rem)] overflow-auto lg:block">
          {side}
        </aside>
      )}
      {history && (
        <Sheet title="History" onClose={() => setHistory(false)}>
          <div className="mb-3">
            <SessionPicker />
          </div>
          {side}
        </Sheet>
      )}
      {noteFor && solves?.find((s) => s.id === noteFor) && (
        <SolveDialog
          solve={solves.find((s) => s.id === noteFor)!}
          onClose={() => setNoteFor(null)}
        />
      )}
    </div>
  );
}
