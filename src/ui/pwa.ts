import { useSyncExternalStore } from "react";
import { registerSW } from "virtual:pwa-register";

export interface PwaState {
  offline: "unsupported" | "preparing" | "ready" | "failed";
  updateReady: boolean;
  online: boolean;
}

let state: PwaState = {
  offline: "preparing",
  updateReady: false,
  online: typeof navigator === "undefined" || navigator.onLine,
};
const listeners = new Set<() => void>();
const set = (patch: Partial<PwaState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
let update: ((reload?: boolean) => Promise<void>) | null = null;

export function startPwa() {
  window.addEventListener("online", () => set({ online: true }));
  window.addEventListener("offline", () => set({ online: false }));
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) {
    set({ offline: "unsupported" });
    return;
  }
  update = registerSW({
    immediate: true,
    onNeedRefresh: () => set({ updateReady: true }),
    onRegisterError: () => {
      if (state.offline !== "ready") set({ offline: "failed" });
    },
  });
  // An active worker means installation, and therefore precaching of every asset, has finished
  void navigator.serviceWorker.ready.then(async (reg) => {
    const worker = reg.active!;
    if (worker.state !== "activated")
      await new Promise<void>((done) =>
        worker.addEventListener("statechange", () => {
          if (worker.state === "activated") done();
        }),
      );
    set({ offline: "ready" });
    void navigator.storage?.persist?.();
  });
}

export const applyUpdate = () => void update?.(true);

export const usePwa = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );

export const offlineLabel = (p: PwaState) =>
  p.offline === "ready"
    ? p.online
      ? "Ready for offline use"
      : "Offline · ready"
    : p.offline === "preparing"
      ? "Preparing offline files…"
      : p.offline === "failed"
        ? "Offline setup failed"
        : "Offline mode needs the production build";
