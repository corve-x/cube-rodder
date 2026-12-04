import { useEffect, useRef } from "react";
import { formatMs } from "../core/format";
import { inspectionPenalty } from "../core/timer";
import { useSettings } from "../ui/hooks";
import type { TimerHandle } from "../ui/useTimer";

const FONTS = {
  jetbrains: '"JetBrains Mono", ui-monospace, monospace',
  plex: '"IBM Plex Mono", ui-monospace, monospace',
  system: "ui-monospace, Consolas, monospace",
};

function beep(frequency: number) {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.frequency.value = frequency;
    gain.gain.value = 0.15;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
    osc.onended = () => void ctx.close();
  } catch {}
}

const split = (text: string) => {
  const dot = text.indexOf(".");
  return dot < 0 ? [text, ""] : [text.slice(0, dot), text.slice(dot)];
};

export function Digits({
  text,
  innerRef,
}: {
  text: string;
  innerRef?: React.Ref<HTMLDivElement>;
}) {
  const settings = useSettings();
  const [whole, frac] = split(text);
  return (
    <div
      className="digits"
      ref={innerRef}
      role="timer"
      data-testid="digits"
      style={{
        fontFamily: FONTS[settings.timerFont],
        ["--frac" as string]: `${settings.precision ? settings.precision + 1 : 0}ch`,
        ["--timer-scale" as string]: settings.timerScale,
      }}
    >
      <span>{whole}</span>
      <span>{frac}</span>
    </div>
  );
}

export function TimerSurface({
  timer,
  idleText,
  label,
  hint,
  className = "",
  disabledReason,
}: {
  timer: TimerHandle;
  // Shown when not timing (normally the last result)
  idleText: string;
  label: string;
  hint?: string;
  className?: string;
  disabledReason?: string;
}) {
  const settings = useSettings();
  const { state, controller, pressPointer } = timer;
  const digits = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLDivElement>(null);
  const inspecting = state.inspectionStart !== null;
  const surface = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (state.phase !== "arming" && state.phase !== "inspecting") return;
    const el = digits.current,
      box = el?.getBoundingClientRect();
    if (box && (box.top < 0 || box.bottom > window.innerHeight - 72))
      surface.current?.scrollIntoView({ block: "center" });
  }, [state.phase]);

  useEffect(() => {
    if (state.phase !== "running" && !inspecting) return;
    let frame = 0,
      lastCue = 0;
    const draw = () => {
      const now = performance.now();
      const el = digits.current;
      if (el) {
        let text: string;
        if (state.phase === "running")
          text = formatMs(now - state.runStart, settings.precision);
        else {
          const ms = now - state.inspectionStart!;
          const over = controller.config.inspectionPenalties
            ? inspectionPenalty(ms)
            : "none";
          text = !controller.config.inspectionPenalties
            ? String(Math.floor(ms / 1000))
            : over === "dnf"
              ? "DNF"
              : over === "+2"
                ? "+2"
                : String(Math.ceil((15000 - ms) / 1000));
          const reached = ms >= 12000 ? 12 : ms >= 8000 ? 8 : 0;
          if (settings.cues !== "off" && cue.current)
            cue.current.textContent =
              over === "dnf"
                ? "✕ Over 17 s: DNF"
                : over === "+2"
                  ? "! Over 15 s: +2"
                  : reached
                    ? `▲ ${reached} seconds`
                    : "";
          if (reached > lastCue) {
            lastCue = reached;
            if (settings.cues === "sound") {
              beep(reached === 8 ? 660 : 990);
              navigator.vibrate?.(80);
            }
          }
        }
        const [whole, frac] = split(text);
        el.children[0].textContent = whole;
        el.children[1].textContent = frac;
      }
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      if (cue.current) cue.current.textContent = "";
    };
  }, [
    controller,
    state.phase,
    state.runStart,
    state.inspectionStart,
    inspecting,
    settings.precision,
    settings.cues,
  ]);

  const status =
    state.phase === "arming"
      ? "○ Keep holding…"
      : state.phase === "ready"
        ? "● Ready — release to start"
        : state.phase === "running"
          ? controller.config.splits
            ? `Timing · S or Split marks a pair (${state.splits.length}/${controller.config.maxSplits}) · Space stops`
            : "Timing · tap or press Space to stop"
          : state.phase === "inspecting"
            ? "Inspecting · hold, then release to start"
            : (disabledReason ??
              hint ??
              (settings.inspection && controller.config.inspection
                ? "Tap or press Space to begin inspection"
                : "Hold Space or touch and hold, then release"));

  const live = state.phase === "running" || inspecting;
  //while live, the animation frame owns the digits
  const shown =
    live || state.phase === "ready" || state.phase === "arming"
      ? formatMs(0, settings.precision)
      : idleText;
  return (
    <>
      {(state.phase === "running" ||
        (state.phase === "stopped" && state.held?.startsWith("pointer"))) && (
        <div
          className="stop-layer"
          data-testid="stop-layer"
          onPointerDown={pressPointer}
        />
      )}
      <button
        type="button"
        ref={surface}
        className={`surface ${className}`}
        data-phase={state.phase}
        data-testid="surface"
        aria-label={label}
        onPointerDown={pressPointer}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Digits key={live ? "live" : "still"} text={shown} innerRef={digits} />
        <div
          ref={cue}
          className="status"
          style={{ color: "var(--warn)" }}
          aria-live="assertive"
        />
        <div
          className="status muted"
          aria-live="polite"
          data-testid="timer-status"
        >
          {status}
        </div>
      </button>
    </>
  );
}
