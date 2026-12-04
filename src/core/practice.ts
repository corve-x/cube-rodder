import { median } from "./stats";
import type { AlgAttempt, DrillMode } from "./types";

export function attemptSummary(attempts: AlgAttempt[]) {
  const ordered = [...attempts].sort((a, b) => a.createdAt - b.createdAt);
  const times = ordered.map((a) => a.rawMs);
  const recent = times.slice(-5);
  return {
    count: times.length,
    best: times.length ? Math.min(...times) : null,
    median: median(times),
    recentMean: recent.length
      ? recent.reduce((a, b) => a + b, 0) / recent.length
      : null,
    hints: ordered.filter((a) => a.hintUsed).length,
    misses: ordered.filter((a) => a.miss).length,
    times,
  };
}

//per-algorithm results for one case in one mode. Modes are never mixed
export function compareAlgorithms(
  attempts: AlgAttempt[],
  caseId: string,
  mode: DrillMode,
) {
  const groups = new Map<string, AlgAttempt[]>();
  for (const a of attempts) {
    if (a.caseId !== caseId || a.mode !== mode) continue;
    groups.set(a.algId, [...(groups.get(a.algId) ?? []), a]);
  }
  return new Map([...groups].map(([id, list]) => [id, attemptSummary(list)]));
}

//cases whose most recent recognition attempt was marked as a miss
export function missedCases(attempts: AlgAttempt[]): Set<string> {
  const latest = new Map<string, AlgAttempt>();
  for (const a of attempts) {
    if (a.mode !== "recognition") continue;
    const seen = latest.get(a.caseId);
    if (!seen || a.createdAt >= seen.createdAt) latest.set(a.caseId, a);
  }
  return new Set(
    [...latest.values()].filter((a) => a.miss).map((a) => a.caseId),
  );
}

export function pickCase(
  pool: string[],
  previous: string | null,
  random = Math.random,
): string {
  const choices = pool.length > 1 ? pool.filter((id) => id !== previous) : pool;
  return choices[Math.floor(random() * choices.length)];
}
