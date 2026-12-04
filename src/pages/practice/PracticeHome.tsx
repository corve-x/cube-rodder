import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../db/db";
import { OLL_CASES, PLL_CASES } from "../../data/catalog";
import { ScopeNote } from "./shared";

export function PracticeHome() {
  const counts = useLiveQuery(
    async () => ({
      cross: await db.stageAttempts.where("stage").equals("cross").count(),
      f2l: await db.stageAttempts.where("stage").equals("f2l").count(),
      oll: await db.algAttempts
        .filter((a) => a.caseId.startsWith("oll"))
        .count(),
      pll: await db.algAttempts
        .filter((a) => a.caseId.startsWith("pll"))
        .count(),
    }),
    [],
  );
  const cards = [
    ["cross", "Cross", "Time your cross from a fresh scramble, in any colour."],
    ["f2l", "F2L", "Time all four pairs, with optional manual splits."],
    [
      "oll",
      "OLL",
      `${OLL_CASES.length} cases: recognise, choose an algorithm, drill it.`,
    ],
    [
      "pll",
      "PLL",
      `${PLL_CASES.length} cases: compare your algorithms over timed sets.`,
    ],
  ] as const;
  return (
    <div className="mx-auto grid w-full max-w-4xl gap-4 p-3">
      <h1 className="h1">CFOP Practice</h1>
      <ScopeNote />
      <div className="grid gap-3 sm:grid-cols-2">
        {cards.map(([id, name, text]) => (
          <a
            key={id}
            href={`#/practice/${id}`}
            className="panel block no-underline"
            style={{ color: "var(--text)" }}
          >
            <span className="block text-xl font-semibold">{name}</span>
            <span className="muted block text-sm">{text}</span>
            <span className="mono mt-2 block text-sm">
              {counts?.[id] ?? 0} recorded attempts
            </span>
          </a>
        ))}
      </div>
      <p className="muted text-sm">
        Practice records are kept apart from your full solves.
      </p>
    </div>
  );
}
