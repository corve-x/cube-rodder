import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useRef, useState } from "react";
import { CaseDiagram } from "../../components/Diagrams";
import { TimerSurface } from "../../components/TimerSurface";
import { gripColors } from "../../cube/colors";
import { AUFS, type Auf } from "../../cube/lastLayer";
import { formatMs } from "../../core/format";
import { newId } from "../../core/id";
import { attemptSummary } from "../../core/practice";
import type { TimerResult } from "../../core/timer";
import type { AlgAttempt, DrillMode } from "../../core/types";
import { db, defaultMeta, saveSettings, updateCaseMeta } from "../../db/db";
import { getCase, type CubeCase } from "../../data/catalog";
import { useCaseMeta, useCustomAlgs, useSettings } from "../../ui/hooks";
import { useTimer } from "../../ui/useTimer";
import { algOptions, setupOf, startingMoves } from "./algs";
import { CustomAlgForm } from "./CustomAlgForm";
import { CaseHistory } from "./History";
import { PracticeNav } from "./shared";

const randomAuf = (): Auf => AUFS[Math.floor(Math.random() * 4)];

export function CasePage({ id }: { id: string }) {
  const c = getCase(id);
  if (!c)
    return (
      <p className="p-6">
        Unknown case. <a href="#/practice">Back to practice</a>
      </p>
    );
  return <CaseView c={c} />;
}

function CaseView({ c }: { c: CubeCase }) {
  const settings = useSettings();
  const meta = useCaseMeta();
  const custom = useCustomAlgs(c.id);
  const attempts = useLiveQuery(
    () => db.algAttempts.where("caseId").equals(c.id).sortBy("createdAt"),
    [c.id],
  );
  const m = meta?.get(c.id) ?? defaultMeta(c.id);
  const options = algOptions(c, custom ?? []);
  const live = options.filter((o) => !o.archived);
  const selected = live.find((o) => o.id === m.preferredAlgId) ?? live[0];
  const [mode, setMode] = useState<DrillMode>("execution");
  const [setId, setSetId] = useState(newId);
  const [auf, setAuf] = useState<Auf>(() =>
    settings.randomAuf ? randomAuf() : "",
  );
  const [editing, setEditing] = useState<"new" | string | null>(null);
  const grip = gripColors(settings.topColor, settings.frontColor);

  const inSet = (attempts ?? []).filter((a) => a.setId === setId);
  const complete = settings.setSize > 0 && inSet.length >= settings.setSize;
  const frozen = useRef({ algId: selected.id, auf, setId });

  const onResult = useCallback(
    (r: TimerResult) => {
      const attempt: AlgAttempt = {
        id: newId(),
        caseId: c.id,
        mode: "execution",
        createdAt: Date.now(),
        rawMs: r.rawMs,
        hintUsed: false,
        miss: false,
        note: "",
        ...frozen.current,
      };
      db.algAttempts
        .add(attempt)
        .catch(() =>
          alert(`Could not save the attempt (${formatMs(r.rawMs, 3)}).`),
        );
      setMode("execution");
    },
    [c.id],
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
    complete || editing !== null || !meta || !custom,
  );
  const { phase, held } = timer.state;
  const busy = held !== null || phase === "running";
  if (!busy) frozen.current = { algId: selected.id, auf, setId };

  const prepare = (newSet: boolean) => {
    timer.controller.dispatch({ type: "reset" });
    if (newSet) setSetId(newId());
    setAuf(settings.randomAuf ? randomAuf() : "");
  };
  const choose = (algId: string) => {
    if (algId === selected.id) return;
    void updateCaseMeta(c.id, { preferredAlgId: algId });
    prepare(true);
  };
  const needsNext = phase === "stopped" && settings.randomAuf;
  const setStats = attemptSummary(inSet);
  const first = startingMoves(selected, auf);
  const f = (v: number | null) => formatMs(v, settings.precision);
  const aufTurns = AUFS.indexOf(auf);

  return (
    <div className="mx-auto grid w-full max-w-7xl gap-3 p-3 lg:grid-cols-2 lg:items-start">
      <div className="focus-hide flex flex-wrap items-center justify-between gap-2 lg:col-span-2">
        <a href={`#/practice/${c.kind}`} className="btn btn-sm">
          ← All {c.kind.toUpperCase()} cases
        </a>
        <PracticeNav current={c.kind} />
      </div>

      <div className="grid min-w-0 gap-3">
        <section className="panel flex flex-col items-center gap-2 sm:flex-row sm:items-start sm:gap-4">
          <div className="flex flex-col items-center">
            <CaseDiagram
              kind={c.kind}
              diagram={c.diagram}
              turns={m.viewTurns + aufTurns}
              size={190}
              label={`${c.name} diagram`}
            />
            <button
              type="button"
              className="focus-hide btn btn-sm"
              onClick={() =>
                void updateCaseMeta(c.id, { viewTurns: (m.viewTurns + 1) % 4 })
              }
            >
              Rotate view
            </button>
          </div>
          <div className="grid min-w-0 flex-1 gap-2">
            <h1 className="h1">
              {c.name}
              {c.nickname && (
                <span className="muted font-normal"> · {c.nickname}</span>
              )}
            </h1>
            <p className="muted m-0 text-sm">{c.category}</p>
            <p className="m-0 text-sm">
              <strong>Recognise:</strong> {c.tip}{" "}
              <span className="muted">
                “Front” means the side marked ▲ FRONT.
              </span>
            </p>
            <p className="muted m-0 text-sm">
              Hold {grip.U} on top and {grip.F} in front. The algorithm starts
              with the ▲ FRONT side facing you
              {m.viewTurns % 4
                ? " (your view is rotated; turn that side towards you)"
                : ""}
              .
            </p>
            <div className="focus-hide flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn btn-sm"
                aria-pressed={m.favorite}
                onClick={() =>
                  void updateCaseMeta(c.id, { favorite: !m.favorite })
                }
              >
                {m.favorite ? "★ Favourite" : "☆ Add favourite"}
              </button>
              {(["learning", "learned"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`btn btn-sm ${m.status === s ? "btn-on" : ""}`}
                  aria-pressed={m.status === s}
                  onClick={() =>
                    void updateCaseMeta(c.id, {
                      status: m.status === s ? "none" : s,
                    })
                  }
                >
                  {s === "learning" ? "◐ Learning" : "● Learned"}
                </button>
              ))}
              <a className="btn btn-sm" href={`#/practice/drill/${c.kind}`}>
                Recognition drill
              </a>
            </div>
          </div>
        </section>

        <fieldset className="focus-hide panel">
          <legend className="px-1 font-semibold">
            Algorithm (your choice is remembered)
          </legend>
          <ul className="m-0 grid list-none gap-1 p-0">
            {live.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-2">
                <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="radio"
                    name="alg"
                    checked={selected.id === o.id}
                    onChange={(e) => {
                      choose(o.id);
                      e.target.blur();
                    }}
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">
                      {o.label}{" "}
                      <span className="muted font-normal">
                        ·{" "}
                        {o.source === "guide"
                          ? "CubeHead guide"
                          : o.source === "added"
                            ? "added alternative"
                            : o.verified
                              ? "yours, verified"
                              : "yours, unverified"}
                      </span>
                    </span>
                    <span className="mono block break-words">
                      {o.preAuf && (
                        <span className="muted">[{o.preAuf} first] </span>
                      )}
                      {o.display}
                    </span>
                  </span>
                </label>
                {o.custom && (
                  <>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setEditing(o.id)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => {
                        if (
                          confirm(
                            `Remove “${o.custom!.name}”? Recorded results are kept.`,
                          )
                        ) {
                          void db.customAlgs.update(o.id, { archived: true });
                          prepare(true);
                        }
                      }}
                    >
                      Remove
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn btn-sm mt-2"
            onClick={() => setEditing("new")}
          >
            Add my own algorithm
          </button>
        </fieldset>
      </div>

      <section
        className="panel grid min-w-0 gap-2"
        aria-label="Execution practice"
      >
        <h2 className="h2 !m-0">Execution practice</h2>
        <div className="focus-hide grid gap-2">
          <p className="m-0 text-sm">
            1. Apply this setup to a <strong>solved</strong> cube ({grip.U} top,{" "}
            {grip.F} front). Setup time is not counted.
          </p>
          <p
            className="mono m-0 rounded-lg border p-2 text-center"
            style={{ borderColor: "var(--line)" }}
            data-testid="setup"
          >
            {setupOf(c, selected, auf)}
          </p>
          {!selected.verified && (
            <p className="m-0 text-sm" style={{ color: "var(--warn)" }}>
              ! This sequence is unverified, so the setup is Algorithm A’s.
            </p>
          )}
        </div>
        <p className="m-0 text-center">
          2.{" "}
          {first && (
            <>
              First <strong className="mono">{first}</strong>, then{" "}
            </>
          )}
          <span className="mono break-words" data-testid="current-alg">
            {selected.display}
          </span>
          {selected.finalAuf && (
            <>
              {" "}
              , finish with{" "}
              <strong className="mono">{selected.finalAuf}</strong>
            </>
          )}
        </p>
        <div className="focus-hide flex flex-wrap items-center justify-center gap-4 text-sm">
          <label className="flex items-center gap-2">
            Repetitions per set
            <select
              className="field !w-auto"
              value={settings.setSize}
              onChange={(e) => {
                void saveSettings({ setSize: Number(e.target.value) });
                e.target.blur();
              }}
            >
              {[5, 10, 20, 50, 0].map((n) => (
                <option key={n} value={n}>
                  {n || "No limit"}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.randomAuf}
              onChange={(e) => {
                void saveSettings({ randomAuf: e.target.checked });
                timer.controller.dispatch({ type: "reset" });
                setAuf(e.target.checked ? randomAuf() : "");
                e.target.blur();
              }}
            />
            Random U adjustment
          </label>
        </div>
        <TimerSurface
          timer={timer}
          label="Algorithm timing surface"
          idleText={f(inSet.at(-1)?.rawMs ?? 0)}
          className="min-h-[24dvh]"
          disabledReason={
            complete ? "✓ Set complete — results below" : undefined
          }
        />
        <div className="focus-hide grid gap-2">
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              className={`btn ${needsNext || complete ? "btn-accent" : ""}`}
              onClick={(e) => {
                e.currentTarget.blur();
                prepare(complete);
              }}
            >
              Repeat this algorithm
            </button>
            {!!inSet.length && (
              <button
                type="button"
                className="btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  prepare(true);
                }}
              >
                Start new set
              </button>
            )}
            {!!inSet.length && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  void db.algAttempts.delete(inSet.at(-1)!.id);
                  timer.controller.dispatch({ type: "reset" });
                }}
              >
                Discard last
              </button>
            )}
          </div>
          <div data-testid="set-results">
            <p className="m-0 text-center">
              This set:{" "}
              <strong data-testid="set-count">
                {inSet.length}
                {settings.setSize ? ` / ${settings.setSize}` : ""}
              </strong>{" "}
              · median{" "}
              <strong className="mono" data-testid="set-median">
                {f(setStats.median)}
              </strong>{" "}
              · best <span className="mono">{f(setStats.best)}</span>
            </p>
            <ol
              className="mono m-0 flex list-none flex-wrap justify-center gap-2 p-0 pt-1 text-sm"
              data-testid="set-times"
            >
              {inSet.map((a, i) => (
                <li
                  key={a.id}
                  className="rounded border px-2 py-1"
                  style={{ borderColor: "var(--line)" }}
                >
                  {i + 1}. {f(a.rawMs)}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <div className="focus-hide min-w-0 lg:col-span-2">
        <CaseHistory
          caseId={c.id}
          attempts={attempts ?? []}
          options={options}
          mode={mode}
          onMode={setMode}
        />
      </div>
      {editing && (
        <CustomAlgForm
          cubeCase={c}
          existing={options.find((o) => o.id === editing)?.custom}
          onClose={(saved) => {
            setEditing(null);
            if (saved) prepare(true);
          }}
        />
      )}
    </div>
  );
}
