import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useRef, useState } from "react";
import { CaseDiagram } from "../../components/Diagrams";
import { TimerSurface } from "../../components/TimerSurface";
import { gripColors } from "../../cube/colors";
import { AUFS, type Auf, type CaseKind } from "../../cube/lastLayer";
import { formatMs } from "../../core/format";
import { newId } from "../../core/id";
import { missedCases, pickCase } from "../../core/practice";
import type { TimerResult } from "../../core/timer";
import type { AlgAttempt } from "../../core/types";
import { db, saveSettings } from "../../db/db";
import { getCase, OLL_CASES, PLL_CASES } from "../../data/catalog";
import { useCaseMeta, useCustomAlgs, useSettings } from "../../ui/hooks";
import { useTimer } from "../../ui/useTimer";
import { algOptions, setupOf, startingMoves } from "./algs";
import { PracticeNav } from "./shared";

interface Item {
  caseId: string;
  algId: string;
  auf: Auf;
}
type Step = "config" | "setup" | "solve" | "result";

export function DrillPage({
  kind,
  misses,
}: {
  kind: CaseKind;
  misses: boolean;
}) {
  const settings = useSettings();
  const all = kind === "oll" ? OLL_CASES : PLL_CASES;
  const meta = useCaseMeta();
  const custom = useCustomAlgs();
  const attempts = useLiveQuery(() => db.algAttempts.toArray(), []);
  const missSet = missedCases(attempts ?? []);
  const missPool = all.filter((c) => missSet.has(c.id)).map((c) => c.id);
  const chosen = settings.pools[kind].filter((id) => getCase(id));
  const pool = misses
    ? missPool
    : chosen.length
      ? chosen
      : all.map((c) => c.id);

  const [step, setStep] = useState<Step>(misses ? "setup" : "config");
  const [item, setItem] = useState<Item | null>(null);
  const [hint, setHint] = useState(0);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [setId] = useState(newId);
  const hintRef = useRef(0);
  const itemRef = useRef(item);
  itemRef.current = item;

  const onResult = useCallback(
    (r: TimerResult) => {
      const current = itemRef.current!;
      const attempt: AlgAttempt = {
        id: newId(),
        ...current,
        mode: "recognition",
        createdAt: Date.now(),
        rawMs: r.rawMs,
        hintUsed: hintRef.current > 0,
        miss: false,
        note: "",
        setId,
      };
      db.algAttempts
        .add(attempt)
        .catch(() =>
          alert(`Could not save the attempt (${formatMs(r.rawMs, 3)}).`),
        );
      setAttemptId(attempt.id);
      setStep("result");
    },
    [setId],
  );
  const timer = useTimer(
    {
      holdMs: settings.holdMs,
      inspection: false,
      inspectionPenalties: false,
      splits: false,
      maxSplits: 0,
    },
    onResult,
    step !== "solve",
  );

  const begin = (caseId: string) => {
    const c = getCase(caseId)!;
    const live = algOptions(c, custom ?? []).filter((o) => !o.archived);
    const preferred = meta?.get(caseId)?.preferredAlgId;
    timer.controller.dispatch({ type: "reset" });
    hintRef.current = 0;
    setHint(0);
    setAttemptId(null);
    setItem({
      caseId,
      algId: (live.find((o) => o.id === preferred) ?? live[0]).id,
      auf: AUFS[Math.floor(Math.random() * 4)],
    });
    setStep("setup");
  };
  const next = () =>
    pool.length ? begin(pickCase(pool, item?.caseId ?? null)) : setItem(null);

  // "Practice my misses" goes straight to the first setup once history has loaded.
  const loaded = !!(meta && custom && attempts);
  useEffect(() => {
    if (misses && loaded && !item && missPool.length)
      begin(pickCase(missPool, null));
  }, [misses, loaded, missPool.length === 0]);

  const askHint = (level: number) => {
    hintRef.current = Math.max(hintRef.current, level);
    setHint(hintRef.current);
  };
  const c = item ? getCase(item.caseId)! : null;
  const options = c ? algOptions(c, custom ?? []) : [];
  const alg = options.find((o) => o.id === item?.algId) ?? options[0];
  const attempt = attempts?.find((a) => a.id === attemptId);
  const grip = gripColors(settings.topColor, settings.frontColor);
  const turns =
    c && item ? (meta?.get(c.id)?.viewTurns ?? 0) + AUFS.indexOf(item.auf) : 0;
  const setPool = (ids: string[]) =>
    void saveSettings({ pools: { ...settings.pools, [kind]: ids } });
  const categories = [...new Set(all.map((x) => x.category))];
  const select = (ids: string[]) =>
    setPool(ids.length === all.length ? [] : ids);
  const selected = new Set(chosen.length ? chosen : all.map((x) => x.id));

  const reveal = c && item && alg && (
    <div className="flex flex-col items-center gap-2" data-testid="reveal">
      <h2 className="h2 !m-0" data-testid="reveal-name">
        {c.name}
        {c.nickname && ` · ${c.nickname}`}
      </h2>
      <CaseDiagram
        kind={kind}
        diagram={c.diagram}
        turns={turns}
        size={170}
        label={`${c.name} diagram`}
      />
      <p className="mono m-0 break-words text-center text-sm">
        {startingMoves(alg, item.auf) &&
          `First ${startingMoves(alg, item.auf)}, then `}
        {alg.display}
        {alg.finalAuf && `, finish ${alg.finalAuf}`}
      </p>
    </div>
  );

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 p-3">
      <div className="focus-hide flex flex-wrap items-center justify-between gap-2">
        <h1 className="h1">
          {misses
            ? `${kind.toUpperCase()}: my misses`
            : `${kind.toUpperCase()} recognition drill`}
        </h1>
        <PracticeNav current={kind} />
      </div>
      <p className="focus-hide muted m-0 text-sm">
        Recognition + Execution: the time recorded is combined recognition and
        execution time.
      </p>

      {misses && loaded && !missPool.length && !item && (
        <p className="panel">
          No misses to practise. A case appears here while its latest
          recognition attempt is marked as a miss.{" "}
          <a href={`#/practice/${kind}`}>Back to cases</a>
        </p>
      )}

      {step === "config" && (
        <section className="panel grid gap-3">
          <h2 className="h2 !m-0">
            Case pool: <span data-testid="pool-count">{selected.size}</span>{" "}
            selected
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setPool([])}
            >
              All cases
            </button>
            {(
              [
                ["learning", "Learning"],
                ["favorite", "Favourites"],
              ] as const
            ).map(([k, n]) => {
              const ids = all
                .filter((x) => {
                  const m = meta?.get(x.id);
                  return k === "favorite"
                    ? m?.favorite
                    : m?.status === "learning";
                })
                .map((x) => x.id);
              return (
                <button
                  key={k}
                  type="button"
                  className="btn btn-sm"
                  disabled={!ids.length}
                  onClick={() => setPool(ids)}
                >
                  {n} ({ids.length})
                </button>
              );
            })}
            <button
              type="button"
              className="btn btn-sm"
              disabled={!missPool.length}
              onClick={() => setPool(missPool)}
            >
              Misses ({missPool.length})
            </button>
          </div>
          {categories.map((category) => {
            const group = all.filter((x) => x.category === category);
            const count = group.filter((x) => chosen.includes(x.id)).length;
            return (
              <details
                key={category}
                className="rounded-lg border p-2"
                style={{ borderColor: "var(--line)" }}
              >
                <summary className="cursor-pointer">
                  {category}{" "}
                  <span className="muted">
                    ({chosen.length ? count : group.length}/{group.length})
                  </span>
                </summary>
                <div className="my-2 flex gap-2">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setPool(group.map((x) => x.id))}
                  >
                    Only this group
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      select([
                        ...new Set([...chosen, ...group.map((x) => x.id)]),
                      ])
                    }
                  >
                    Add group
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                  {group.map((x) => (
                    <label
                      key={x.id}
                      className="flex min-h-9 items-center gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(x.id)}
                        onChange={(e) => {
                          const set = new Set(selected);
                          if (e.target.checked) set.add(x.id);
                          else set.delete(x.id);
                          if (set.size) select([...set]);
                        }}
                      />
                      {x.name}
                    </label>
                  ))}
                </div>
              </details>
            );
          })}
          <p className="muted m-0 text-sm">
            A pool keeps at least one case. To build a small pool, start with
            “Only this group”.
          </p>
          <button
            type="button"
            className="btn btn-accent justify-self-start"
            disabled={!loaded || !pool.length}
            onClick={next}
          >
            Start drill
          </button>
        </section>
      )}

      {step === "setup" && c && item && alg && (
        <section className="panel grid justify-items-center gap-3 text-center">
          <p className="m-0">
            Apply this setup to a <strong>solved</strong> cube, {grip.U} on top
            and {grip.F} in front.
          </p>
          <p
            className="mono m-0 text-lg"
            data-testid="setup"
            data-case={item.caseId}
          >
            {setupOf(c, alg, item.auf)}
          </p>
          <p className="muted m-0 text-sm">
            Applying a setup by hand can give clues about the case. Setup time
            is not counted.
          </p>
          <button
            key={item.caseId + item.auf}
            type="button"
            autoFocus
            className="btn btn-accent !min-h-14"
            onClick={(e) => {
              e.currentTarget.blur();
              setStep("solve");
            }}
          >
            I applied it — hide the setup
          </button>
        </section>
      )}

      {(step === "solve" || step === "result") && c && item && (
        <>
          <TimerSurface
            timer={timer}
            label="Recognition timing surface"
            idleText={formatMs(attempt?.rawMs ?? 0, settings.precision)}
            className="min-h-[32dvh]"
            hint={
              step === "result"
                ? "Saved"
                : "Look at the cube when you start. Hold, release, solve, stop."
            }
          />
          {step === "solve" && (
            <div
              className="flex flex-col items-center gap-2"
              style={{ position: "relative", zIndex: 40 }}
            >
              {hint < 2 && (
                <button
                  type="button"
                  className="btn"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => askHint(hint + 1)}
                >
                  {hint ? "Show the solution" : "Hint"}
                </button>
              )}
              {hint === 1 && (
                <p className="panel m-0 text-sm" data-testid="hint">
                  {c.category}. {c.tip}
                </p>
              )}
              {hint === 2 && reveal}
            </div>
          )}
          {step === "result" && attempt && (
            <section className="panel grid gap-3">
              <p className="muted m-0 text-center text-sm">
                Combined recognition and execution time
                {attempt.hintUsed ? " · hint used" : ""}
              </p>
              {reveal}
              <label>
                <span className="label">Algorithm you meant to practise</span>
                <select
                  className="field"
                  value={attempt.algId}
                  onChange={(e) => {
                    void db.algAttempts.update(attempt.id, {
                      algId: e.target.value,
                    });
                    setItem({ ...item, algId: e.target.value });
                  }}
                >
                  {options
                    .filter((o) => !o.archived)
                    .map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}: {o.display}
                      </option>
                    ))}
                </select>
              </label>
              <button
                type="button"
                className={`btn ${attempt.miss ? "btn-on" : ""}`}
                aria-pressed={attempt.miss}
                onClick={() =>
                  void db.algAttempts.update(attempt.id, {
                    miss: !attempt.miss,
                  })
                }
              >
                {attempt.miss
                  ? "✕ Marked as a recognition miss"
                  : "Mark recognition miss"}
              </button>
              <label>
                <span className="label">Note (optional)</span>
                <input
                  key={attempt.id}
                  className="field"
                  defaultValue={attempt.note}
                  onBlur={(e) =>
                    void db.algAttempts.update(attempt.id, {
                      note: e.target.value,
                    })
                  }
                />
              </label>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  className="btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    begin(item.caseId);
                  }}
                >
                  Repeat this case
                </button>
                <button
                  type="button"
                  className="btn btn-accent"
                  disabled={!pool.length}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    next();
                  }}
                >
                  Next case
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    void db.algAttempts.delete(attempt.id);
                    begin(item.caseId);
                  }}
                >
                  Discard attempt
                </button>
                <a className="btn" href={`#/practice/case/${c.id}`}>
                  Case history
                </a>
              </div>
              {misses && !pool.length && (
                <p className="muted m-0 text-center text-sm">
                  That was your last outstanding miss.
                </p>
              )}
            </section>
          )}
        </>
      )}
      {step !== "config" && !misses && (
        <button
          type="button"
          className="focus-hide btn btn-sm self-center"
          onClick={() => {
            timer.controller.dispatch({ type: "reset" });
            setStep("config");
          }}
        >
          Change pool
        </button>
      )}
    </div>
  );
}
