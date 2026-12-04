import { useState } from "react";
import { makeBackup, parseBackup, type Backup } from "../core/backup";
import { parseCsTimer, type CsSession } from "../core/cstimer";
import {
  exportData,
  importCsTimer,
  previewBackup,
  previewCsTimer,
  restoreBackup,
  clearAllLocalData,
  type CsPreview,
  type ImportPlan,
} from "../db/db";

const NAMES: Record<string, string> = {
  sessions: "Sessions",
  solves: "Full solves",
  stageAttempts: "Cross and F2L attempts",
  customAlgs: "Custom algorithms",
  algAttempts: "Algorithm attempts",
  caseMeta: "Case markers",
  presets: "Layout presets",
};
const MAX_BYTES = 50 * 1024 * 1024;

type Pending =
  | { kind: "backup"; backup: Backup; plan: ImportPlan[] }
  | { kind: "cstimer"; sessions: CsSession[]; plan: CsPreview[] };

export function DataPanel() {
  const [pending, setPending] = useState<Pending | null>(null);
  const [withSettings, setWithSettings] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [message, setMessage] = useState<{
    text: string;
    bad?: boolean;
  } | null>(null);

  const handleClearData = async () => {
    const confirmed = window.confirm(
      "Clear all Cube Rodder data in this browser?\n\n" +
        "This permanently deletes your solves, sessions, practice history, " +
        "case markers, custom algorithms, and saved presets. " +
        "Your settings will return to their defaults.\n\n" +
        "To keep a copy, choose Cancel and download a backup first.",
    );

    if (!confirmed) return;

    setClearing(true);
    try {
      await clearAllLocalData();
      setPending(null);
      setMessage({ text: "Data cleared. Session 1 is ready." });
    } catch {
      setMessage({
        text: "Couldn’t clear your data. Please try again.",
        bad: true,
      });
    } finally {
      setClearing(false);
    }
  };

  const download = async () => {
    const blob = new Blob([JSON.stringify(makeBackup(await exportData()))], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `cube-rodder-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMessage({ text: `Backup saved as ${a.download}.` });
  };

  const choose =
    (kind: Pending["kind"]) =>
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      setPending(null);
      setMessage(null);
      try {
        if (file.size > MAX_BYTES)
          throw new Error("That file is larger than 50 MB.");
        const text = await file.text();
        if (kind === "backup") {
          const backup = parseBackup(text);
          setPending({ kind, backup, plan: await previewBackup(backup.data) });
        } else {
          const sessions = parseCsTimer(text);
          setPending({ kind, sessions, plan: await previewCsTimer(sessions) });
        }
      } catch (error) {
        setMessage({
          text: `${(error as Error).message} Your existing data is unchanged.`,
          bad: true,
        });
      }
    };

  const confirmImport = async () => {
    if (!pending) return;
    try {
      if (pending.kind === "backup") {
        const added = await restoreBackup(pending.backup.data, {
          settings: withSettings,
        });
        setMessage({
          text: `Restored ${added} new records.${withSettings ? " Settings were applied." : ""}`,
        });
      } else {
        const added = await importCsTimer(pending.sessions);
        setMessage({ text: `Imported ${added} new solves from csTimer.` });
      }
      setPending(null);
    } catch (error) {
      setMessage({
        text: `Import failed: ${(error as Error).message} Nothing was changed.`,
        bad: true,
      });
    }
  };

  return (
    <fieldset
      className="mb-4 rounded-xl border p-3"
      style={{ borderColor: "var(--line)" }}
      disabled={clearing}
    >
      <legend className="px-1 font-semibold">Data</legend>
      <p className="muted mt-0 text-sm">
        Everything stays in this browser. Download a backup now and then:
        clearing site data erases it.
      </p>
      <div className="grid gap-3">
        <button type="button" className="btn" onClick={download}>
          Download backup (JSON)
        </button>
        <label className="block">
          <span className="label">Restore backup</span>
          <input
            className="field"
            type="file"
            accept=".json,application/json"
            data-testid="restore-file"
            onChange={choose("backup")}
          />
        </label>
        <label className="block">
          <span className="label">Import from csTimer (exported JSON)</span>
          <input
            className="field"
            type="file"
            accept=".json,.txt,application/json,text/plain"
            data-testid="cstimer-file"
            onChange={choose("cstimer")}
          />
        </label>
      </div>
      {pending && (
        <div className="panel mt-3" data-testid="import-preview">
          <h3 className="h2">Preview — nothing written yet</h3>
          <table className="table">
            <thead>
              <tr>
                <th>{pending.kind === "backup" ? "Records" : "Session"}</th>
                <th>In file</th>
                <th>New</th>
              </tr>
            </thead>
            <tbody>
              {pending.kind === "backup"
                ? pending.plan.map((p) => (
                    <tr key={p.table}>
                      <td>{NAMES[p.table]}</td>
                      <td>{p.incoming}</td>
                      <td>{p.fresh}</td>
                    </tr>
                  ))
                : pending.plan.map((p, i) => (
                    <tr key={i}>
                      <td>{p.name}</td>
                      <td>{p.total}</td>
                      <td>{p.fresh}</td>
                    </tr>
                  ))}
            </tbody>
          </table>
          {pending.kind === "backup" && (
            <label className="mt-2 flex items-center gap-2">
              <input
                type="checkbox"
                checked={withSettings}
                onChange={(e) => setWithSettings(e.target.checked)}
              />
              Also replace settings with the backup’s
            </label>
          )}
          <p className="muted text-sm">Records already here are skipped.</p>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-accent"
              onClick={confirmImport}
            >
              Import
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setPending(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      <div className="mt-4">
        <button
          type="button"
          className="btn btn-danger"
          onClick={handleClearData}
        >
          {clearing ? "Clearing…" : "Clear all local data"}
        </button>
      </div>
      {message && (
        <p
          role={message.bad ? "alert" : "status"}
          data-testid="import-message"
          style={{ color: message.bad ? "var(--bad)" : "var(--good)" }}
        >
          {message.text}
        </p>
      )}
    </fieldset>
  );
}
