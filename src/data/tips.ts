const SIDE_NAMES = ["back", "right", "front", "left"];

function ollSide(bits: string, side: string): string | null {
  const ends =
    side === "back" || side === "front" ? ["left", "right"] : ["rear", "near"];
  switch (bits) {
    case "000":
      return null;
    case "111":
      return `a full bar on the ${side}`;
    case "101":
      return `headlights on the ${side}`;
    case "010":
      return `a lone middle sticker on the ${side}`;
    case "100":
      return `one sticker on the ${side}, ${ends[0]} end`;
    case "001":
      return `one sticker on the ${side}, ${ends[1]} end`;
    case "110":
      return `a pair on the ${side}, ${ends[0]} half`;
    default:
      return `a pair on the ${side}, ${ends[1]} half`;
  }
}

export function ollTip(diagram: string): string {
  const [top, ...sides] = diagram.split(".");
  const edges = [1, 3, 5, 7].filter((i) => top[i] === "1");
  const corners = [0, 2, 6, 8].filter((i) => top[i] === "1").length;
  const shape =
    edges.length === 4
      ? "a full cross"
      : edges.length === 0
        ? "only the centre among the edges"
        : edges[0] + edges[1] === 8
          ? "a straight line through the centre"
          : "a bent two-edge hook";
  const cues = sides.map((b, i) => ollSide(b, SIDE_NAMES[i])).filter(Boolean);
  return `On top: ${shape}, with ${corners === 0 ? "no corners" : corners === 1 ? "one corner" : `${corners} corners`} turned up. Around the sides: ${cues.join("; ")}.`;
}

export function pllTip(diagram: string): string {
  const sides = diagram.split(".");
  const bars: string[] = [],
    lights: string[] = [],
    blocks: string[] = [];
  sides.forEach((s, i) => {
    const side = SIDE_NAMES[i];
    if (s[0] === s[1] && s[1] === s[2]) bars.push(side);
    else if (s[0] === s[2]) lights.push(side);
    else if (s[0] === s[1] || s[1] === s[2]) blocks.push(side);
  });
  const list = (a: string[]) =>
    a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}` : a[0];
  const out: string[] = [];
  if (bars.length)
    out.push(
      `${bars.length > 1 ? "Solid bars" : "A solid bar"} on the ${list(bars)}`,
    );
  if (lights.length)
    out.push(
      `${lights.length === 4 ? "Headlights on every side" : `Headlights on the ${list(lights)}`}`,
    );
  if (blocks.length)
    out.push(
      `${blocks.length > 1 ? "Two-sticker blocks" : "A two-sticker block"} on the ${list(blocks)}`,
    );
  if (!out.length) out.push("No matching neighbours on any side");
  if (!bars.length && !lights.length) out.push("no headlights anywhere");
  return `${out.join(". ")}.`;
}
