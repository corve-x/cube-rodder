import { useCallback, useEffect, useRef, useState } from "react";
import {
  keyToEvent,
  TimerController,
  type TimerConfig,
  type TimerResult,
  type TimerState,
} from "../core/timer";

const isTyping = (el: Element | null) =>
  !!el?.closest('input, textarea, select, [contenteditable="true"]');

export interface TimerHandle {
  controller: TimerController;
  state: TimerState;
  pressPointer: (e: React.PointerEvent) => void;
}

export function useTimer(
  config: TimerConfig,
  onResult: (r: TimerResult) => void,
  disabled = false,
): TimerHandle {
  const [controller] = useState(() => new TimerController(config));
  controller.config = config;
  const [state, setState] = useState(controller.state);
  const resultRef = useRef(onResult);
  resultRef.current = onResult;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  useEffect(
    () =>
      controller.subscribe((next, prev) => {
        setState(next);
        if (
          next.result &&
          next.result !== prev.result &&
          next.phase === "stopped" &&
          prev.phase === "running"
        )
          resultRef.current(next.result);
      }),
    [controller],
  );

  const focus =
    state.phase === "running" ||
    state.phase === "inspecting" ||
    state.phase === "ready" ||
    state.phase === "arming";
  useEffect(() => {
    document.body.dataset.focus = String(focus);
    return () => {
      delete document.body.dataset.focus;
    };
  }, [focus]);

  useEffect(() => {
    if (state.phase !== "arming") return;
    const id = window.setTimeout(
      () => controller.dispatch({ type: "tick", t: performance.now() }),
      Math.max(
        0,
        controller.config.holdMs - (performance.now() - state.holdStart),
      ) + 1,
    );
    return () => window.clearTimeout(id);
  }, [controller, state.phase, state.holdStart]);

  useEffect(() => {
    let swallowSpace = false;
    const key = (kind: "down" | "up") => (e: KeyboardEvent) => {
      const t = performance.now();
      const target = e.target instanceof Element ? e.target : null;
      const blocked =
        disabledRef.current ||
        isTyping(target) ||
        !!document.querySelector('dialog[open], [role="menu"]');
      const onControl = !!target?.closest("button:not(.surface), a, summary");
      if (kind === "down" && e.repeat && e.code === "Space" && swallowSpace) {
        e.preventDefault();
        return;
      }
      const event = keyToEvent(
        kind,
        e,
        { blocked, onControl },
        controller.state,
        t,
      );
      if (e.code === "Space") {
        if (kind === "down" && event) swallowSpace = true;
        if (swallowSpace) e.preventDefault();
        if (kind === "up") swallowSpace = false;
      }
      if (event) controller.dispatch(event);
    };
    const down = key("down"),
      up = key("up");
    const pointerUp = (e: PointerEvent) =>
      controller.dispatch({
        type: "release",
        source: `pointer-${e.pointerId}`,
        t: performance.now(),
      });
    const pointerCancel = (e: PointerEvent) => {
      if (controller.state.held === `pointer-${e.pointerId}`)
        controller.dispatch({ type: "interrupt" });
    };
    const blur = () => controller.dispatch({ type: "interrupt" });
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("pointerup", pointerUp);
    window.addEventListener("pointercancel", pointerCancel);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("pointerup", pointerUp);
      window.removeEventListener("pointercancel", pointerCancel);
      window.removeEventListener("blur", blur);
    };
  }, [controller]);

  const pressPointer = useCallback(
    (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      if (disabledRef.current && controller.state.phase !== "running") return;
      e.preventDefault();
      (document.activeElement as HTMLElement | null)?.blur?.();
      const el = e.target as Element;
      if (el.hasPointerCapture?.(e.pointerId))
        el.releasePointerCapture(e.pointerId);
      controller.dispatch({
        type: "press",
        source: `pointer-${e.pointerId}`,
        t: performance.now(),
      });
    },
    [controller],
  );

  return { controller, state, pressPointer };
}
