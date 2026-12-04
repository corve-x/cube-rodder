import { effectiveMs, type Timed } from "./stats";

export function formatMs(
  ms: number | null | undefined,
  precision = 2,
  round = false,
): string {
  if (ms === null || ms === undefined) return "—";
  if (!Number.isFinite(ms)) return "DNF";
  const unit = 10 ** (3 - precision);
  const q =
    (round ? Math.round(ms / unit) : Math.floor(ms / unit + 1e-7)) * unit;
  const minutes = Math.floor(q / 60000);
  const rest = q - minutes * 60000;
  const seconds = Math.floor(rest / 1000);
  const frac = precision
    ? "." +
      String(Math.round(rest - seconds * 1000))
        .padStart(3, "0")
        .slice(0, precision)
    : "";
  return minutes
    ? `${minutes}:${String(seconds).padStart(2, "0")}${frac}`
    : `${seconds}${frac}`;
}

export function formatSolve(s: Timed, precision = 2): string {
  if (s.penalty === "dnf") return `DNF (${formatMs(s.rawMs, precision)})`;
  return formatMs(effectiveMs(s), precision) + (s.penalty === "+2" ? "+" : "");
}

export function formatDate(ts: number): string {
  if (ts < 1e9) return "No date";
  return new Date(ts).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
