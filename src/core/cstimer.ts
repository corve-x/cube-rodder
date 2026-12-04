/** Reader for the JSON file csTimer produces with "Export to file". */
import { hashId } from "./id";
import type { Penalty, Solve } from "./types";

export class ImportError extends Error {}

export type CsSolve = Omit<Solve, "sessionId">;
export interface CsSession {
  key: string;
  name: string;
  solves: CsSolve[];
}

const FORMAT_HELP =
  "Choose the JSON file from csTimer’s Export → “Export to file”.";

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text.replace(/^﻿/, ""));
  } catch {
    throw new ImportError(
      `This file is not valid JSON. CSV and text exports are not supported. ${FORMAT_HELP}`,
    );
  }
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function sessionNames(data: Record<string, unknown>): Map<string, string> {
  const names = new Map<string, string>();
  const props = data.properties;
  if (!isObject(props)) return names;
  let meta = props.sessionData;
  if (typeof meta === "string") {
    try {
      meta = JSON.parse(meta);
    } catch {
      return names;
    }
  }
  if (!isObject(meta)) return names;
  for (const [key, value] of Object.entries(meta)) {
    if (
      isObject(value) &&
      (typeof value.name === "string" || typeof value.name === "number")
    )
      names.set(key, String(value.name));
  }
  return names;
}

export function parseCsTimer(text: string): CsSession[] {
  const data = parseJson(text);
  if (!isObject(data))
    throw new ImportError(`This is not a csTimer export. ${FORMAT_HELP}`);
  if (data.format === "cube-rodder-backup")
    throw new ImportError(
      "This is a Cube Rodder backup. Use “Restore backup” instead.",
    );
  const keys = Object.keys(data)
    .filter((k) => /^session\d+$/.test(k))
    .sort((a, b) => Number(a.slice(7)) - Number(b.slice(7)));
  if (!keys.length)
    throw new ImportError(
      `No csTimer sessions were found in this file. ${FORMAT_HELP}`,
    );
  const names = sessionNames(data);
  const seen = new Map<string, number>();
  const sessions: CsSession[] = [];
  for (const key of keys) {
    let rows = data[key];
    if (typeof rows === "string") rows = rows.trim() ? parseJson(rows) : [];
    if (!Array.isArray(rows))
      throw new ImportError(
        `“${key}” is not a list of solves. Nothing was imported.`,
      );
    if (!rows.length) continue;
    const number = key.slice(7);
    const solves = rows.map((row, index): CsSolve => {
      const bad = () =>
        new ImportError(
          `Solve ${index + 1} in “${key}” is not in csTimer’s format. Nothing was imported.`,
        );
      if (!Array.isArray(row) || !Array.isArray(row[0])) throw bad();
      const [pen, raw, ...phaseTimes] = row[0] as unknown[];
      if (typeof pen !== "number" || (pen !== 0 && pen !== 2000 && pen !== -1))
        throw bad();
      if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0)
        throw bad();
      if (!phaseTimes.every((p) => typeof p === "number" && Number.isFinite(p)))
        throw bad();
      for (const i of [1, 2])
        if (
          row[i] !== undefined &&
          row[i] !== null &&
          typeof row[i] !== "string"
        )
          throw bad();
      if (
        row[3] !== undefined &&
        row[3] !== null &&
        !(
          typeof row[3] === "number" &&
          Number.isFinite(row[3]) &&
          row[3] >= 0 &&
          row[3] < 1e11
        )
      )
        throw bad();
      const scramble = (row[1] as string | null) ?? "";
      const comment = (row[2] as string | null) ?? "";
      const createdAt =
        typeof row[3] === "number" ? Math.round(row[3] * 1000) : 0;
      const penalty: Penalty =
        pen === -1 ? "dnf" : pen === 2000 ? "+2" : "none";
      // Identity ignores penalty and comment so that later edits do not create duplicates.
      const signature = `${createdAt}|${raw}|${scramble}`;
      const occurrence = seen.get(`${key}|${signature}`) ?? 0;
      seen.set(`${key}|${signature}`, occurrence + 1);
      return {
        id: `cst-${hashId(signature)}${occurrence ? `-${occurrence}` : ""}`,
        rawMs: raw,
        penalty,
        scramble,
        comment,
        // Rows without a timestamp keep their file order; values this small are shown as "No date".
        createdAt: createdAt || index,
        ...(phaseTimes.length ? { phases: phaseTimes as number[] } : {}),
      };
    });
    sessions.push({
      key,
      name: names.get(number) ?? `Session ${number}`,
      solves,
    });
  }
  if (!sessions.length)
    throw new ImportError(
      "The export contains sessions, but none of them has any solves.",
    );
  return sessions;
}
