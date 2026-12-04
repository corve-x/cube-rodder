import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { CaseDiagram } from "../../components/Diagrams";
import { missedCases } from "../../core/practice";
import { db, defaultMeta, updateCaseMeta } from "../../db/db";
import { OLL_CASES, PLL_CASES, searchCases } from "../../data/catalog";
import type { CaseKind } from "../../cube/lastLayer";
import { go, useCaseMeta } from "../../ui/hooks";
import { PracticeNav } from "./shared";

export function CaseLibrary({ kind }: { kind: CaseKind }) {
  const all = kind === "oll" ? OLL_CASES : PLL_CASES;
  const meta = useCaseMeta();
  const misses = useLiveQuery(
    async () => missedCases(await db.algAttempts.toArray()),
    [],
  );
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [filter, setFilter] = useState("all");
  const categories = [...new Set(all.map((c) => c.category))];
  const missCount = all.filter((c) => misses?.has(c.id)).length;
  const list = searchCases(all, query).filter((c) => {
    const m = meta?.get(c.id) ?? defaultMeta(c.id);
    return (
      (!category || c.category === category) &&
      (filter === "all" ||
        (filter === "favorites" && m.favorite) ||
        (filter === "learning" && m.status === "learning") ||
        (filter === "learned" && m.status === "learned") ||
        (filter === "misses" && !!misses?.has(c.id)))
    );
  });
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-3 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h1">
          {kind.toUpperCase()} cases{" "}
          <span className="muted text-base">({all.length})</span>
        </h1>
        <PracticeNav current={kind} />
      </div>
      <div className="flex flex-wrap gap-2">
        <a className="btn btn-accent" href={`#/practice/drill/${kind}`}>
          Recognition drill
        </a>
        <button
          type="button"
          className="btn"
          disabled={!missCount}
          onClick={() => go(`practice/drill/${kind}?misses=1`)}
        >
          Practice my misses ({missCount})
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <label>
          <span className="label">Search</span>
          <input
            className="field"
            type="search"
            placeholder={
              kind === "oll"
                ? "Number or nickname, e.g. 37 or Mounted Fish"
                : "Name, e.g. T or Jb"
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label>
          <span className="label">Group</span>
          <select
            className="field"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All groups</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Show</span>
          <select
            className="field"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All cases</option>
            <option value="favorites">Favourites</option>
            <option value="learning">Learning</option>
            <option value="learned">Learned</option>
            <option value="misses">My misses</option>
          </select>
        </label>
      </div>
      {!list.length && <p className="muted">No cases match these filters.</p>}
      <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {list.map((c) => {
          const m = meta?.get(c.id) ?? defaultMeta(c.id);
          return (
            <li key={c.id} className="panel relative !p-2">
              <a
                href={`#/practice/case/${c.id}`}
                className="flex flex-col items-center no-underline"
                style={{ color: "var(--text)" }}
                data-case={c.id}
              >
                <CaseDiagram
                  kind={kind}
                  diagram={c.diagram}
                  turns={m.viewTurns}
                  size={140}
                  label={`${c.name} diagram. ${c.tip}`}
                />
                <span className="font-semibold">{c.name}</span>
                <span className="muted min-h-5 text-center text-xs">
                  {c.nickname ?? c.category}
                </span>
                <span className="text-xs">
                  {m.status === "learning"
                    ? "◐ Learning"
                    : m.status === "learned"
                      ? "● Learned"
                      : ""}
                  {misses?.has(c.id) ? " ✕ Missed" : ""}
                </span>
              </a>
              <button
                type="button"
                className="btn btn-sm absolute right-1 top-1 !px-2"
                aria-pressed={m.favorite}
                aria-label={`Favourite ${c.name}`}
                onClick={() =>
                  void updateCaseMeta(c.id, { favorite: !m.favorite })
                }
              >
                {m.favorite ? "★" : "☆"}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
