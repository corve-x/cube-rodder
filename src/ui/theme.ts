import type { LayoutSettings } from "../core/types";

export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

export function readableAccent(accent: string, background: string): string {
  const towards = luminance(background) < 0.2 ? 255 : 0;
  let out = accent;
  for (let step = 1; contrast(out, background) < 4.5 && step <= 20; step++) {
    out =
      "#" +
      [1, 3, 5]
        .map((i) =>
          Math.round(
            parseInt(accent.slice(i, i + 2), 16) * (1 - step / 20) +
              towards * (step / 20),
          )
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
  }
  return out;
}

export function applyTheme(s: LayoutSettings) {
  const root = document.documentElement;
  root.dataset.theme = s.theme;
  const bg = s.theme === "light" ? "#f4f3ef" : "#16181b";
  const accent = readableAccent(s.accent, bg);
  root.style.setProperty("--accent", accent);
  root.style.setProperty(
    "--on-accent",
    contrast(accent, "#101113") >= contrast(accent, "#ffffff")
      ? "#101113"
      : "#ffffff",
  );
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", bg);
}
