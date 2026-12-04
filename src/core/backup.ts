import { ImportError } from "./cstimer";
import {
  DEFAULT_SETTINGS,
  type AlgAttempt,
  type CaseMeta,
  type CustomAlg,
  type LayoutPreset,
  type Session,
  type Settings,
  type Solve,
  type StageAttempt,
} from "./types";

export const BACKUP_FORMAT = "cube-rodder-backup";
export const BACKUP_VERSION = 1;

export interface BackupData {
  sessions: Session[];
  solves: Solve[];
  stageAttempts: StageAttempt[];
  customAlgs: CustomAlg[];
  algAttempts: AlgAttempt[];
  caseMeta: CaseMeta[];
  presets: LayoutPreset[];
  settings: Settings | null;
}

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  data: BackupData;
}

type Check = (v: unknown) => boolean;
const str: Check = (v) => typeof v === "string";
const text: Check = (v) => typeof v === "string" && v.length > 0;
const num: Check = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;
const bool: Check = (v) => typeof v === "boolean";
const oneOf =
  (...a: unknown[]): Check =>
  (v) =>
    a.includes(v);
const opt =
  (c: Check): Check =>
  (v) =>
    v === undefined || c(v);
const listOf =
  (c: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(c);
const obj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const shape =
  (fields: Record<string, Check>): Check =>
  (v) =>
    obj(v) && Object.entries(fields).every(([k, c]) => c(v[k]));

const penalty = oneOf("none", "+2", "dnf");
const color = oneOf("white", "yellow", "green", "blue", "red", "orange");
const auf = oneOf("", "U", "U2", "U'");
const hex: Check = (v) => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);

const layoutFields: Record<string, Check> = {
  theme: oneOf("charcoal", "light"),
  accent: hex,
  timerFont: oneOf("jetbrains", "plex", "system"),
  timerScale: (v) => num(v) && (v as number) >= 0.5 && (v as number) <= 2,
  precision: oneOf(0, 1, 2, 3),
  cubeColors: shape({
    white: hex,
    yellow: hex,
    green: hex,
    blue: hex,
    red: hex,
    orange: hex,
  }),
  topColor: color,
  frontColor: color,
  holdMs: (v) => num(v) && (v as number) <= 2000,
  inspection: bool,
  cues: oneOf("off", "visual", "sound"),
  showScrambleDiagram: bool,
  showHistory: bool,
  stats: shape({
    best: bool,
    ao5: bool,
    ao12: bool,
    bestAo5: bool,
    bestAo12: bool,
    count: bool,
    mean: bool,
  }),
};

const validators: Record<Exclude<keyof BackupData, "settings">, Check> = {
  sessions: shape({ id: text, name: str, createdAt: num }),
  solves: shape({
    id: text,
    sessionId: text,
    rawMs: num,
    penalty,
    scramble: str,
    comment: str,
    createdAt: num,
    inspectionMs: opt(num),
    phases: opt(listOf(num)),
  }),
  stageAttempts: shape({
    id: text,
    stage: oneOf("cross", "f2l"),
    scramble: str,
    crossColor: opt(color),
    rawMs: num,
    splits: listOf(num),
    note: str,
    createdAt: num,
    inspectionMs: opt(num),
  }),
  customAlgs: shape({
    id: text,
    caseId: text,
    lineageId: text,
    revision: num,
    name: str,
    notation: str,
    preAuf: auf,
    finalAuf: auf,
    verified: bool,
    createdAt: num,
    archived: bool,
  }),
  algAttempts: shape({
    id: text,
    caseId: text,
    algId: text,
    mode: oneOf("execution", "recognition"),
    createdAt: num,
    rawMs: num,
    hintUsed: bool,
    miss: bool,
    note: str,
    auf,
    setId: str,
  }),
  caseMeta: shape({
    caseId: text,
    favorite: bool,
    status: oneOf("none", "learning", "learned"),
    preferredAlgId: opt(str),
    viewTurns: num,
    updatedAt: num,
  }),
  presets: shape({
    id: text,
    name: str,
    layout: shape(layoutFields),
    createdAt: num,
  }),
};

const settingsCheck = shape({
  ...layoutFields,
  activeSessionId: text,
  crossColor: color,
  f2lSplits: bool,
  stageInspection: bool,
  randomAuf: bool,
  setSize: num,
  pools: shape({ oll: listOf(str), pll: listOf(str) }),
});

export const TABLES = Object.keys(validators) as Exclude<
  keyof BackupData,
  "settings"
>[];

export function makeBackup(data: BackupData, now = new Date()): Backup {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    data,
  };
}

export function parseBackup(raw: string): Backup {
  let v: unknown;
  try {
    v = JSON.parse(raw.replace(/^﻿/, ""));
  } catch {
    throw new ImportError("This file is not valid JSON.");
  }
  if (!obj(v) || v.format !== BACKUP_FORMAT) {
    if (obj(v) && Object.keys(v).some((k) => /^session\d+$/.test(k)))
      throw new ImportError(
        "This looks like a csTimer export. Use “Import from csTimer” instead.",
      );
    throw new ImportError("This is not a Cube Rodder backup file.");
  }
  if (v.version !== BACKUP_VERSION)
    throw new ImportError(
      `Backup version ${String(v.version)} is not supported by this app (it reads version ${BACKUP_VERSION}).`,
    );
  if (!obj(v.data)) throw new ImportError("The backup has no data section.");
  const data = v.data;
  for (const table of TABLES) {
    const rows = data[table];
    if (!Array.isArray(rows))
      throw new ImportError(
        `The backup is missing “${table}”. Nothing was imported.`,
      );
    const bad = rows.findIndex((r) => !validators[table](r));
    if (bad >= 0)
      throw new ImportError(
        `Record ${bad + 1} in “${table}” is damaged. Nothing was imported.`,
      );
  }
  if (
    data.settings !== null &&
    !settingsCheck({
      ...DEFAULT_SETTINGS,
      ...(obj(data.settings) ? data.settings : { theme: 0 }),
    })
  ) {
    throw new ImportError(
      "The settings in this backup are damaged. Nothing was imported.",
    );
  }
  const sessionIds = new Set((data.sessions as Session[]).map((s) => s.id));
  if ((data.solves as Solve[]).some((s) => !sessionIds.has(s.sessionId)))
    throw new ImportError(
      "Some solves refer to a session that is not in the backup. Nothing was imported.",
    );
  return v as unknown as Backup;
}
