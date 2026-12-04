import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { SessionPicker } from "../components/SessionPicker";
import { SolveList, timesOf } from "../components/SolveViews";
import { SessionStats, Tile } from "../components/StatTiles";
import { TrendChart } from "../components/TrendChart";
import { formatMs } from "../core/format";
import { attemptSummary } from "../core/practice";
import { median } from "../core/stats";
import { db, sessionSolves } from "../db/db";
import { getCase } from "../data/catalog";
import { useSettings } from "../ui/hooks";
import { MODE_NAMES } from "./practice/History";

export default function StatsPage() {
  const settings = useSettings();
  const [sessionId, setSessionId] = useState(settings.activeSessionId);
  const solves =
    useLiveQuery(() => sessionSolves(sessionId), [sessionId]) ?? [];
  const stages =
    useLiveQuery(() => db.stageAttempts.orderBy("createdAt").toArray(), []) ??
    [];
  const algs = useLiveQuery(() => db.algAttempts.toArray(), []) ?? [];
  const f = (v: number | null) => formatMs(v, settings.precision);
  const groups = new Map<string, typeof algs>();
  for (const a of algs) {
    const k = `${a.caseId}|${a.mode}`;
    groups.set(k, [...(groups.get(k) ?? []), a]);
  }

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 p-3">
      <h1 className="h1">Statistics</h1>
      <section className="panel grid gap-3" aria-label="Full solves">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="h2 !m-0">Full solves</h2>
          <SessionPicker
            value={sessionId}
            onChange={setSessionId}
            manage={false}
          />
        </div>
        <SessionStats solves={solves} all />
        <TrendChart
          series={[
            {
              name: "solves",
              values: timesOf(solves).slice(-100),
              color: "var(--accent)",
            },
          ]}
          caption={`Last ${Math.min(100, solves.length)} solves in this session`}
        />
        <div className="overflow-x-auto">
          <SolveList solves={solves} />
        </div>
      </section>
      {(["cross", "f2l"] as const).map((stage) => {
        const times = stages
          .filter((a) => a.stage === stage)
          .map((a) => a.rawMs);
        return (
          <section
            key={stage}
            className="panel grid gap-2"
            aria-label={`${stage} statistics`}
          >
            <h2 className="h2 !m-0">
              {stage === "cross" ? "Cross" : "F2L"}{" "}
              <a className="btn btn-sm" href={`#/practice/${stage}`}>
                Practice
              </a>
            </h2>
            <div className="flex flex-wrap gap-2">
              <Tile
                label="Best"
                value={times.length ? f(Math.min(...times)) : "—"}
              />
              <Tile label="Median" value={f(median(times))} />
              <Tile label="Attempts" value={String(times.length)} />
            </div>
          </section>
        );
      })}
      <section
        className="panel grid gap-2 overflow-x-auto"
        aria-label="Algorithm practice statistics"
      >
        <h2 className="h2 !m-0">OLL and PLL practice</h2>
        {!groups.size ? (
          <p className="muted text-sm">No algorithm attempts yet.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Case</th>
                <th>Mode</th>
                <th>n</th>
                <th>Best</th>
                <th>Median</th>
              </tr>
            </thead>
            <tbody>
              {[...groups]
                .sort(([a], [b]) =>
                  a.localeCompare(b, undefined, { numeric: true }),
                )
                .map(([key, list]) => {
                  const [id, mode] = key.split("|") as [
                    string,
                    keyof typeof MODE_NAMES,
                  ];
                  const s = attemptSummary(list);
                  return (
                    <tr key={key}>
                      <td>
                        <a href={`#/practice/case/${id}`}>
                          {getCase(id)?.name ?? id}
                        </a>
                      </td>
                      <td className="text-xs">{MODE_NAMES[mode]}</td>
                      <td className="mono">{s.count}</td>
                      <td className="mono">{f(s.best)}</td>
                      <td className="mono">{f(s.median)}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
