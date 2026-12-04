import Dexie, { type EntityTable } from "dexie";
import { TABLES, type BackupData } from "../core/backup";
import type { CsSession } from "../core/cstimer";
import { hashId, newId } from "../core/id";
import {
  DEFAULT_LAYOUT,
  DEFAULT_SESSION_ID,
  DEFAULT_SETTINGS,
  type AlgAttempt,
  type CaseMeta,
  type CustomAlg,
  type LayoutPreset,
  type Session,
  type Settings,
  type Solve,
  type StageAttempt,
} from "../core/types";

export class CubeDb extends Dexie {
  sessions!: EntityTable<Session, "id">;
  solves!: EntityTable<Solve, "id">;
  stageAttempts!: EntityTable<StageAttempt, "id">;
  customAlgs!: EntityTable<CustomAlg, "id">;
  algAttempts!: EntityTable<AlgAttempt, "id">;
  caseMeta!: EntityTable<CaseMeta, "caseId">;
  presets!: EntityTable<LayoutPreset, "id">;
  settings!: EntityTable<Settings & { id: string }, "id">;

  constructor(name = "cube-rodder") {
    super(name);
    this.version(1).stores({
      sessions: "id, createdAt",
      solves: "id, sessionId, createdAt, [sessionId+createdAt]",
      stageAttempts: "id, stage, createdAt",
      customAlgs: "id, caseId, lineageId",
      algAttempts: "id, caseId, algId, setId, createdAt",
      caseMeta: "caseId",
      presets: "id",
      settings: "id",
    });
    this.on("populate", (tx) => {
      tx.table("sessions").add({
        id: DEFAULT_SESSION_ID,
        name: "Session 1",
        createdAt: Date.now(),
      });
    });
  }
}

export const db = new CubeDb();

export const loadSettings = async (d = db): Promise<Settings> => ({
  ...DEFAULT_SETTINGS,
  ...(await d.settings.get("app")),
});

export async function saveSettings(patch: Partial<Settings>, d = db) {
  await d.transaction("rw", d.settings, async () => {
    await d.settings.put({ ...(await loadSettings(d)), ...patch, id: "app" });
  });
}

export async function resetSettings(d = db): Promise<void> {
  await d.transaction("rw", d.settings, async () => {
    const { activeSessionId } = await loadSettings(d);

    await d.settings.put({
      ...DEFAULT_SETTINGS,
      activeSessionId,
      id: "app",
    });
  });
}

export const sessionSolves = (sessionId: string, d = db) =>
  d.solves
    .where("[sessionId+createdAt]")
    .between([sessionId, Dexie.minKey], [sessionId, Dexie.maxKey])
    .toArray();

export async function createSession(name: string, d = db): Promise<string> {
  const id = newId();
  await d.sessions.add({
    id,
    name: name.trim() || "New session",
    createdAt: Date.now(),
  });
  return id;
}

export async function deleteSession(id: string, d = db) {
  await d.transaction("rw", d.sessions, d.solves, d.settings, async () => {
    await d.solves.where("sessionId").equals(id).delete();
    await d.sessions.delete(id);
    let next = await d.sessions.orderBy("createdAt").first();
    if (!next) {
      next = {
        id: DEFAULT_SESSION_ID,
        name: "Session 1",
        createdAt: Date.now(),
      };
      await d.sessions.add(next);
    }
    if ((await loadSettings(d)).activeSessionId === id)
      await saveSettings({ activeSessionId: next.id }, d);
  });
}

export const defaultMeta = (caseId: string): CaseMeta => ({
  caseId,
  favorite: false,
  status: "none",
  viewTurns: 0,
  updatedAt: 0,
});

export async function updateCaseMeta(
  caseId: string,
  patch: Partial<CaseMeta>,
  d = db,
) {
  await d.transaction("rw", d.caseMeta, async () => {
    await d.caseMeta.put({
      ...defaultMeta(caseId),
      ...(await d.caseMeta.get(caseId)),
      ...patch,
      updatedAt: Date.now(),
    });
  });
}

/** Save an edit as a new revision with its own id; the old one keeps its attempts. */
export async function reviseAlg(
  previous: CustomAlg,
  next: Pick<
    CustomAlg,
    "name" | "notation" | "preAuf" | "finalAuf" | "verified"
  >,
  d = db,
): Promise<CustomAlg> {
  const revised: CustomAlg = {
    ...previous,
    ...next,
    id: `custom-${newId()}`,
    revision: previous.revision + 1,
    createdAt: Date.now(),
    archived: false,
  };
  await d.transaction("rw", d.customAlgs, d.caseMeta, async () => {
    await d.customAlgs.update(previous.id, { archived: true });
    await d.customAlgs.add(revised);
    const meta = await d.caseMeta.get(previous.caseId);
    if (meta?.preferredAlgId === previous.id)
      await updateCaseMeta(previous.caseId, { preferredAlgId: revised.id }, d);
  });
  return revised;
}

const allTables = (d: CubeDb) => [
  d.sessions,
  d.solves,
  d.stageAttempts,
  d.customAlgs,
  d.algAttempts,
  d.caseMeta,
  d.presets,
  d.settings,
];

export async function exportData(d = db): Promise<BackupData> {
  return d.transaction("r", allTables(d), async () => {
    const stored = await d.settings.get("app");
    const settings = stored
      ? (({ id: _id, ...rest }) => rest)(stored)
      : { ...DEFAULT_SETTINGS };
    return {
      sessions: await d.sessions.toArray(),
      solves: await d.solves.toArray(),
      stageAttempts: await d.stageAttempts.toArray(),
      customAlgs: await d.customAlgs.toArray(),
      algAttempts: await d.algAttempts.toArray(),
      caseMeta: await d.caseMeta.toArray(),
      presets: await d.presets.toArray(),
      settings,
    };
  });
}

export async function clearAllLocalData(d = db): Promise<void> {
  const tables = allTables(d);

  await d.transaction("rw", tables, async () => {
    for (const table of tables) {
      await table.clear();
    }

    await d.sessions.add({
      id: DEFAULT_SESSION_ID,
      name: "Session 1",
      createdAt: Date.now(),
    });
  });
}

export interface ImportPlan {
  table: string;
  incoming: number;
  fresh: number;
}

const keyOf = (table: string, row: object) =>
  (row as Record<string, string>)[table === "caseMeta" ? "caseId" : "id"];

export async function previewBackup(
  data: BackupData,
  d = db,
): Promise<ImportPlan[]> {
  const out: ImportPlan[] = [];
  for (const table of TABLES) {
    const rows = data[table];
    const have = new Set(
      (await d.table(table).toCollection().primaryKeys()) as string[],
    );
    out.push({
      table,
      incoming: rows.length,
      fresh: new Set(
        rows.map((r) => keyOf(table, r)).filter((k) => !have.has(k)),
      ).size,
    });
  }
  return out;
}

/** Merge a validated backup in one transaction. Existing records are never overwritten, except newer case markers. */
export async function restoreBackup(
  data: BackupData,
  options: { settings: boolean },
  d = db,
): Promise<number> {
  return d.transaction("rw", allTables(d), async () => {
    let added = 0;
    // An untouched first-run session takes the backup's name for it.
    const incomingDefault = data.sessions.find(
      (s) => s.id === DEFAULT_SESSION_ID,
    );
    if (
      incomingDefault &&
      (await d.solves.where("sessionId").equals(DEFAULT_SESSION_ID).count()) ===
        0
    )
      await d.sessions.put(incomingDefault);
    for (const table of TABLES) {
      const t = d.table(table);
      for (const row of data[table]) {
        const existing = await t.get(keyOf(table, row));
        if (!existing) {
          await t.add(row);
          added++;
        } else if (
          table === "caseMeta" &&
          (row as CaseMeta).updatedAt > (existing as CaseMeta).updatedAt
        )
          await t.put(row);
      }
    }
    if (options.settings && data.settings) {
      const merged = { ...DEFAULT_SETTINGS, ...data.settings, id: "app" };
      if (!(await d.sessions.get(merged.activeSessionId)))
        merged.activeSessionId = DEFAULT_SESSION_ID;
      await d.settings.put(merged);
    }
    return added;
  });
}

export interface CsPreview {
  name: string;
  total: number;
  fresh: number;
}

export async function previewCsTimer(
  sessions: CsSession[],
  d = db,
): Promise<CsPreview[]> {
  const out: CsPreview[] = [];
  for (const s of sessions) {
    const found = await d.solves.bulkGet(s.solves.map((x) => x.id));
    out.push({
      name: s.name,
      total: s.solves.length,
      fresh: found.filter((x) => !x).length,
    });
  }
  return out;
}

export async function importCsTimer(
  sessions: CsSession[],
  d = db,
): Promise<number> {
  return d.transaction("rw", d.sessions, d.solves, async () => {
    let added = 0;
    for (const s of sessions) {
      const found = await d.solves.bulkGet(s.solves.map((x) => x.id));
      const fresh = s.solves.filter((_, i) => !found[i]);
      if (!fresh.length) continue;
      // Solves seen before tell us which session this one continues.
      let sessionId = found.find((x) => x)?.sessionId;
      if (!sessionId || !(await d.sessions.get(sessionId))) {
        sessionId = `cst-session-${hashId(`${s.key}|${s.name}|${s.solves[0].id}`)}`;
        if (!(await d.sessions.get(sessionId))) {
          await d.sessions.add({
            id: sessionId,
            name: s.name,
            createdAt:
              s.solves[0].createdAt > 1e9 ? s.solves[0].createdAt : Date.now(),
          });
        }
      }
      await d.solves.bulkAdd(
        fresh.map((x) => ({ ...x, sessionId: sessionId! })),
      );
      added += fresh.length;
    }
    return added;
  });
}
