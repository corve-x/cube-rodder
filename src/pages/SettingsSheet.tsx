import { useLiveQuery } from "dexie-react-hooks";
import { useState, type ReactNode } from "react";
import { DataPanel } from "../components/DataPanel";
import { Sheet } from "../components/Sheet";
import { COLORS, frontChoices, gripColors } from "../cube/colors";
import { newId } from "../core/id";
import {
  DEFAULT_LAYOUT,
  type CubeColor,
  type LayoutSettings,
  type Settings,
} from "../core/types";
import { db, resetSettings, saveSettings } from "../db/db";
import { useSettings } from "../ui/hooks";
import { offlineLabel, usePwa } from "../ui/pwa";

const layoutOf = (s: Settings): LayoutSettings =>
  Object.fromEntries(
    (Object.keys(DEFAULT_LAYOUT) as (keyof LayoutSettings)[]).map((k) => [
      k,
      s[k],
    ]),
  ) as unknown as LayoutSettings;
const set = (patch: Partial<Settings>) => void saveSettings(patch);

function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex min-h-9 items-center gap-2">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset
      className="mb-4 rounded-xl border p-3"
      style={{ borderColor: "var(--line)" }}
    >
      <legend className="px-1 font-semibold">{title}</legend>
      <div className="grid gap-3">{children}</div>
    </fieldset>
  );
}
function Select<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <select
        className="field"
        value={value}
        onChange={(e) =>
          onChange(options.find((o) => String(o[0]) === e.target.value)![0])
        }
      >
        {options.map(([v, n]) => (
          <option key={String(v)} value={v}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function Presets() {
  const settings = useSettings();
  const presets = useLiveQuery(
    () =>
      db.presets
        .filter((preset) => !["preset-daily", "preset-pll"].includes(preset.id))
        .toArray(),
    [],
  );
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (name.trim().toLowerCase() === "original") {
      setMessage("Original is the built-in preset. Choose another name.");
      return;
    }
    await db.presets.add({
      id: `preset-${newId()}`,
      name: name.trim(),
      layout: layoutOf(settings),
      createdAt: Date.now(),
    });
    setMessage(`Saved “${name.trim()}”.`);
    setName("");
  };
  return (
    <Group title="Layout presets">
      <ul className="m-0 grid list-none gap-2 p-0">
        <li className="flex flex-wrap items-center gap-2">
          <span className="flex-1">Original</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={async () => {
              try {
                await resetSettings();
                setMessage("Original settings restored.");
              } catch {
                setMessage("Couldn't reset settings. Please try again.");
              }
            }}
          >
            Reset to defaults
          </button>
        </li>
        {presets
          ?.sort((a, b) => a.createdAt - b.createdAt)
          .map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2">
              <span className="flex-1">{p.name}</span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  set(p.layout);
                  setMessage(`Applied “${p.name}”.`);
                }}
              >
                Apply
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  void db.presets.update(p.id, { layout: layoutOf(settings) });
                  setMessage(`“${p.name}” now holds the current layout.`);
                }}
              >
                Overwrite
              </button>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => {
                  if (confirm(`Delete preset “${p.name}”?`))
                    void db.presets.delete(p.id);
                }}
              >
                Delete
              </button>
            </li>
          ))}
      </ul>
      <form className="flex gap-2" onSubmit={save}>
        <input
          className="field"
          aria-label="New preset name"
          placeholder="New preset name"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="btn" disabled={!name.trim()}>
          Save current
        </button>
      </form>
      <p className="muted m-0 text-sm" role="status">
        {message}
      </p>
    </Group>
  );
}

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const s = useSettings();
  const pwa = usePwa();
  const grip = gripColors(s.topColor, s.frontColor);
  return (
    <Sheet title="Settings" onClose={onClose}>
      <Group title="Timer">
        <label className="block">
          <span className="label">Hold before start: {s.holdMs} ms</span>
          <input
            type="range"
            min={0}
            max={1000}
            step={50}
            value={s.holdMs}
            onChange={(e) => set({ holdMs: Number(e.target.value) })}
          />
        </label>
        <Check
          label="15-second inspection for full solves"
          checked={s.inspection}
          onChange={(v) => set({ inspection: v })}
        />
        <Select
          label="Cues at 8 and 12 seconds"
          value={s.cues}
          options={[
            ["off", "Off"],
            ["visual", "Visual"],
            ["sound", "Visual, sound and vibration"],
          ]}
          onChange={(v) => set({ cues: v })}
        />
        <Select
          label="Displayed precision"
          value={s.precision}
          options={[
            [0, "Seconds"],
            [1, "0.1"],
            [2, "0.01"],
            [3, "0.001"],
          ]}
          onChange={(v) => set({ precision: v })}
        />
        <Check
          label="Show scramble cube diagram"
          checked={s.showScrambleDiagram}
          onChange={(v) => set({ showScrambleDiagram: v })}
        />
        <Check
          label="Show recent solves panel (wide screens)"
          checked={s.showHistory}
          onChange={(v) => set({ showHistory: v })}
        />
      </Group>
      <Group title="Visible statistics">
        <div className="grid grid-cols-2">
          {(
            [
              ["best", "Best single"],
              ["ao5", "Current Ao5"],
              ["bestAo5", "Best Ao5"],
              ["ao12", "Current Ao12"],
              ["bestAo12", "Best Ao12"],
              ["mean", "Mean"],
              ["count", "Solve count"],
            ] as const
          ).map(([k, n]) => (
            <Check
              key={k}
              label={n}
              checked={s.stats[k]}
              onChange={(v) => set({ stats: { ...s.stats, [k]: v } })}
            />
          ))}
        </div>
      </Group>
      <Group title="Appearance">
        <Select
          label="Theme"
          value={s.theme}
          options={[
            ["charcoal", "Charcoal"],
            ["light", "Light"],
          ]}
          onChange={(v) => set({ theme: v })}
        />
        <label className="flex items-center gap-3">
          Accent colour
          <input
            type="color"
            value={s.accent}
            onChange={(e) => set({ accent: e.target.value })}
            aria-label="Accent colour"
          />
        </label>
        <Select
          label="Timer font"
          value={s.timerFont}
          options={[
            ["jetbrains", "JetBrains Mono"],
            ["plex", "IBM Plex Mono"],
            ["system", "System monospace"],
          ]}
          onChange={(v) => set({ timerFont: v })}
        />
        <label className="block">
          <span className="label">
            Timer size: {Math.round(s.timerScale * 100)}%
          </span>
          <input
            type="range"
            min={0.6}
            max={1.3}
            step={0.05}
            value={s.timerScale}
            onChange={(e) => set({ timerScale: Number(e.target.value) })}
          />
        </label>
      </Group>
      <Group title="Cube">
        <div className="grid grid-cols-3 gap-2">
          {COLORS.map((c) => (
            <label key={c} className="flex items-center gap-2 text-sm">
              <input
                type="color"
                aria-label={`${c} sticker shade`}
                value={s.cubeColors[c]}
                onChange={(e) =>
                  set({ cubeColors: { ...s.cubeColors, [c]: e.target.value } })
                }
              />
              {cap(c)}
            </label>
          ))}
        </div>
        <Select<CubeColor>
          label="Last-layer colour for OLL and PLL (top)"
          value={s.topColor}
          options={COLORS.map((c) => [c, cap(c)])}
          onChange={(v) =>
            set({
              topColor: v,
              frontColor: frontChoices(v).includes(s.frontColor)
                ? s.frontColor
                : frontChoices(v)[0],
            })
          }
        />
        <Select<CubeColor>
          label="Front colour for OLL and PLL"
          value={grip.F}
          options={frontChoices(s.topColor).map((c) => [c, cap(c)])}
          onChange={(v) => set({ frontColor: v })}
        />
        <button
          type="button"
          className="btn"
          onClick={() =>
            set({
              cubeColors: DEFAULT_LAYOUT.cubeColors,
              topColor: "yellow",
              frontColor: "green",
            })
          }
        >
          Reset cube colours
        </button>
      </Group>
      <Presets />
      <DataPanel />
      {pwa.offline !== "unsupported" && (
        <p className="muted mb-0 text-sm">{offlineLabel(pwa)}</p>
      )}
    </Sheet>
  );
}
