import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { createSession, db, deleteSession, saveSettings } from "../db/db";
import { useSettings } from "../ui/hooks";
import { Sheet } from "./Sheet";

export function SessionPicker({
  value,
  onChange,
  manage = true,
}: {
  value?: string;
  onChange?: (id: string) => void;
  manage?: boolean;
}) {
  const settings = useSettings();
  const sessions = useLiveQuery(
    () => db.sessions.orderBy("createdAt").toArray(),
    [],
  );
  const [dialog, setDialog] = useState<"new" | "rename" | null>(null);
  const [name, setName] = useState("");
  const id = value ?? settings.activeSessionId;
  const select =
    onChange ??
    ((next: string) => void saveSettings({ activeSessionId: next }));
  const current = sessions?.find((s) => s.id === id);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (dialog === "new") select(await createSession(name));
    else if (name.trim()) await db.sessions.update(id, { name: name.trim() });
    setDialog(null);
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        className="field !w-auto max-w-48"
        aria-label="Session"
        data-testid="session-select"
        value={id}
        onChange={(e) => {
          select(e.target.value);
          e.target.blur();
        }}
      >
        {sessions?.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      {manage && (
        <>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setName("");
              setDialog("new");
            }}
          >
            New session
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setName(current?.name ?? "");
              setDialog("rename");
            }}
          >
            Rename
          </button>
          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={async () => {
              const count = await db.solves
                .where("sessionId")
                .equals(id)
                .count();
              if (
                confirm(
                  `Delete “${current?.name}” and its ${count} solves? This cannot be undone.`,
                )
              )
                await deleteSession(id);
            }}
          >
            Delete
          </button>
        </>
      )}
      {dialog && (
        <Sheet
          title={dialog === "new" ? "New session" : "Rename session"}
          onClose={() => setDialog(null)}
        >
          <form onSubmit={submit}>
            <label className="label" htmlFor="session-name">
              Session name
            </label>
            <input
              id="session-name"
              className="field"
              autoFocus
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
            />
            <button type="submit" className="btn btn-accent mt-3">
              {dialog === "new" ? "Create" : "Save name"}
            </button>
          </form>
        </Sheet>
      )}
    </div>
  );
}
