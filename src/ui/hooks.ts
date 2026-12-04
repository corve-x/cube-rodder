import { useLiveQuery } from "dexie-react-hooks";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { scrambles } from "../core/scramble";
import type { Settings } from "../core/types";
import { db } from "../db/db";

export const SettingsContext = createContext<Settings | null>(null);
export const useSettings = () => useContext(SettingsContext)!;

const subscribeHash = (l: () => void) => {
  window.addEventListener("hashchange", l);
  return () => window.removeEventListener("hashchange", l);
};
export function useRoute() {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash);
  const [path, query = ""] = hash.replace(/^#\/?/, "").split("?");
  return {
    parts: path.split("/").filter(Boolean),
    query: new URLSearchParams(query),
  };
}
export const go = (path: string) => {
  window.location.hash = path;
};

export function useScramble() {
  const [scramble, setScramble] = useState("");
  const [error, setError] = useState(false);
  const advance = useCallback(() => {
    setScramble("");
    setError(false);
    scrambles.take().then(setScramble, () => setError(true));
  }, []);
  useEffect(() => {
    advance();
  }, [advance]);
  return { scramble, error, advance };
}

export const useCustomAlgs = (caseId?: string) =>
  useLiveQuery(
    () =>
      caseId
        ? db.customAlgs.where("caseId").equals(caseId).sortBy("createdAt")
        : db.customAlgs.toArray(),
    [caseId],
  );

export const useCaseMeta = () =>
  useLiveQuery(
    async () =>
      new Map((await db.caseMeta.toArray()).map((m) => [m.caseId, m])),
    [],
  );
