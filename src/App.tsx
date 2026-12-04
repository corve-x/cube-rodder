import { useLiveQuery } from "dexie-react-hooks";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { SettingsContext, useRoute } from "./ui/hooks";
import { db, loadSettings } from "./db/db";
import { TimerPage } from "./pages/TimerPage";
import { applyUpdate, usePwa } from "./ui/pwa";
import { applyTheme } from "./ui/theme";
import { SettingsSheet } from "./pages/SettingsSheet";

const PracticePages = lazy(() => import("./pages/practice/PracticeRoutes"));
const StatsPage = lazy(() => import("./pages/StatsPage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));

const NAV = [
  ["", "Timer"],
  ["practice", "CFOP Practice"],
  ["stats", "Statistics"],
  ["about", "About"],
] as const;

export function App() {
  // Opening the database seeds the first session and the built-in presets.
  const settings = useLiveQuery(() => loadSettings(db), []);
  const [dbError, setDbError] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const { parts } = useRoute();
  const pwa = usePwa();
  const section = parts[0] ?? "";
  const main = useRef<HTMLElement>(null);
  const path = parts.join("/");
  const previousPath = useRef(path);

  useEffect(() => {
    db.open().catch((e) => setDbError(String(e?.message ?? e)));
  }, []);
  useEffect(() => {
    if (settings) applyTheme(settings);
  }, [settings]);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = `${NAV.find((n) => n[0] === section)?.[1] ?? "Timer"} · Cube Rodder`;
    // After navigating, focus the new page so the Space bar belongs to its timer, not to the link used to get there.
    if (previousPath.current !== path) {
      previousPath.current = path;
      main.current?.focus({ preventScroll: true });
    }
  }, [section, path]);
  useEffect(() => {
    // After a mouse or touch click, hand the Space bar back to the timer. Keyboard users keep their focus.
    const click = (e: MouseEvent) => {
      const button = (e.target as Element).closest?.("button, a");
      if (e.detail > 0 && button && !button.closest("dialog"))
        (button as HTMLElement).blur();
    };
    window.addEventListener("click", click);
    return () => window.removeEventListener("click", click);
  }, []);

  if (dbError)
    return (
      <main className="p-6">
        <h1 className="h1">Cube Rodder cannot open its local database</h1>
        <p>{dbError}</p>
        <p className="muted">
          Private browsing modes and blocked site storage can cause this.
        </p>
      </main>
    );
  if (!settings) return <p className="muted p-6">Loading Cube Rodder…</p>;

  return (
    <SettingsContext.Provider value={settings}>
      <div className="flex min-h-dvh flex-col pb-16 sm:pb-0">
        <header
          className="focus-hide flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2"
          style={{ borderColor: "var(--line)" }}
        >
          <a
            href="#/"
            className="flex items-center gap-2 font-semibold no-underline"
            style={{ color: "var(--text)" }}
          >
            <img src="/icon.svg" alt="" width={26} height={26} />
            Cube Rodder
          </a>
          <nav
            aria-label="Main"
            className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 gap-1 border-t p-1 sm:static sm:flex sm:border-0 sm:p-0"
            style={{
              borderColor: "var(--line)",
              background: "var(--bg)",
              paddingBottom: "max(.25rem, env(safe-area-inset-bottom))",
            }}
          >
            {NAV.map(([path, name]) => (
              <a
                key={path}
                href={`#/${path}`}
                className={`btn btn-sm !min-h-11 text-center sm:!min-h-9 ${section === path ? "btn-on" : ""}`}
                aria-current={section === path ? "page" : undefined}
              >
                {name}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {pwa.updateReady && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={applyUpdate}
              >
                Update and reload
              </button>
            )}
            {section !== "" && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowSettings(true)}
              >
                Settings
              </button>
            )}
          </div>
        </header>
        <main
          ref={main}
          tabIndex={-1}
          className="flex flex-1 flex-col outline-none"
        >
          <Suspense fallback={<p className="muted p-6">Loading…</p>}>
            {section === "practice" ? (
              <PracticePages />
            ) : section === "stats" ? (
              <StatsPage />
            ) : section === "about" ? (
              <AboutPage />
            ) : (
              <TimerPage openSettings={() => setShowSettings(true)} />
            )}
          </Suspense>
        </main>
      </div>
      {showSettings && <SettingsSheet onClose={() => setShowSettings(false)} />}
    </SettingsContext.Provider>
  );
}
