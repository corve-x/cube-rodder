import { useState } from "react";
import { Sheet } from "../../components/Sheet";
import { checkAlg } from "../../cube/lastLayer";
import { NotationError, parseAlg } from "../../cube/notation";
import { newId } from "../../core/id";
import type { CustomAlg } from "../../core/types";
import { db, reviseAlg, updateCaseMeta } from "../../db/db";
import { stateFromDiagram, type CubeCase } from "../../data/catalog";

function check(c: CubeCase, notation: string) {
  if (!notation.trim()) return { error: "" };
  try {
    if (!parseAlg(notation).length)
      return { error: "Enter at least one move." };
    return {
      result: checkAlg(c.kind, stateFromDiagram(c.kind, c.diagram), notation),
      error: "",
    };
  } catch (e) {
    if (e instanceof NotationError) return { error: e.message };
    throw e;
  }
}

export function CustomAlgForm({
  cubeCase: c,
  existing,
  onClose,
}: {
  cubeCase: CubeCase;
  existing?: CustomAlg;
  onClose: (savedId?: string) => void;
}) {
  const [name, setName] = useState(existing?.name ?? "");
  const [notation, setNotation] = useState(existing?.notation ?? "");
  const { result, error } = check(c, notation);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!result || !name.trim()) return;
    const fields = {
      name: name.trim(),
      notation: notation.trim(),
      preAuf: result.preAuf,
      finalAuf: result.finalAuf,
      verified: result.ok,
    };
    if (existing) {
      if (
        existing.name === fields.name &&
        existing.notation === fields.notation
      )
        return onClose(existing.id);
      return onClose((await reviseAlg(existing, fields)).id);
    }
    const id = `custom-${newId()}`;
    await db.customAlgs.add({
      id,
      caseId: c.id,
      lineageId: id,
      revision: 1,
      createdAt: Date.now(),
      archived: false,
      ...fields,
    });
    await updateCaseMeta(c.id, { preferredAlgId: id });
    onClose(id);
  };
  return (
    <Sheet
      title={
        existing ? `Edit ${existing.name}` : `Your algorithm for ${c.name}`
      }
      onClose={() => onClose()}
    >
      <form onSubmit={save} className="grid gap-3">
        {existing && (
          <p className="muted m-0 text-sm">
            Saving creates revision {existing.revision + 1}. Results already
            recorded stay with revision {existing.revision}.
          </p>
        )}
        <label>
          <span className="label">Name</span>
          <input
            className="field"
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </label>
        <label>
          <span className="label">
            Moves (face, wide, slice and rotation notation; brackets allowed)
          </span>
          <textarea
            className="field mono"
            rows={3}
            value={notation}
            maxLength={600}
            onChange={(e) => setNotation(e.target.value)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
          />
        </label>
        <p
          role="status"
          className="m-0 min-h-12 text-sm"
          data-testid="alg-check"
          style={{
            color: error
              ? "var(--bad)"
              : result?.ok
                ? "var(--good)"
                : "var(--warn)",
          }}
        >
          {error
            ? `✕ ${error}`
            : !result
              ? ""
              : result.ok
                ? `✓ Solves this case from the diagram orientation${result.preAuf ? `, after a ${result.preAuf} first` : ""}${result.finalAuf ? `; finish with ${result.finalAuf}` : ""}.`
                : "! Valid notation, but it does not solve this case from the diagram orientation (also tried each U turn first). You can still save it; the setup will then come from Algorithm A."}
        </p>
        <button
          type="submit"
          className="btn btn-accent justify-self-start"
          disabled={!result || !name.trim()}
        >
          {result && !result.ok ? "Save unverified" : "Save algorithm"}
        </button>
      </form>
    </Sheet>
  );
}
