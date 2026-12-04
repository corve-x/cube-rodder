export type Base =
  | "U"
  | "R"
  | "F"
  | "D"
  | "L"
  | "B"
  | "u"
  | "r"
  | "f"
  | "d"
  | "l"
  | "b"
  | "M"
  | "E"
  | "S"
  | "x"
  | "y"
  | "z";

/** amount: quarter turns clockwise (1, 2 or 3 where 3 means prime). */
export interface Move {
  base: Base;
  amount: 1 | 2 | 3;
}

export class NotationError extends Error {}

const MAX_MOVES = 200;

export function parseAlg(input: string): Move[] {
  const s = input.replace(/[’‘′`´]/g, "'");
  let i = 0;
  const skip = () => {
    while (i < s.length && /[\s,·]/.test(s[i])) i++;
  };
  const readCount = () => {
    let digits = "";
    while (i < s.length && /\d/.test(s[i])) digits += s[i++];
    let prime = false;
    if (s[i] === "'") {
      prime = true;
      i++;
    }
    return { digits, prime };
  };
  function sequence(depth: number): Move[] {
    const out: Move[] = [];
    for (;;) {
      skip();
      if (i >= s.length) {
        if (depth > 0) throw new NotationError("A bracket is not closed.");
        return out;
      }
      const ch = s[i];
      if (ch === ")" || ch === "]") {
        if (depth === 0)
          throw new NotationError(
            "There is a closing bracket without an opening one.",
          );
        return out;
      }
      if (ch === "(" || ch === "[") {
        i++;
        const inner = sequence(depth + 1);
        i++;
        const { digits, prime } = readCount();
        const times = digits ? Number(digits) : 1;
        if (times < 1 || times > 12)
          throw new NotationError("A group can repeat 1 to 12 times.");
        const unit = prime ? invertMoves(inner) : inner;
        for (let k = 0; k < times; k++) out.push(...unit);
      } else {
        if (!/[URFDLBurfdlbMESxyz]/.test(ch))
          throw new NotationError(`Unknown move "${ch}" at position ${i + 1}.`);
        i++;
        let base = ch as Base;
        if (s[i] === "w") {
          if (!/[URFDLB]/.test(ch))
            throw new NotationError(`"${ch}w" is not a move.`);
          base = ch.toLowerCase() as Base;
          i++;
        }
        const { digits, prime } = readCount();
        if (digits && !["1", "2", "3"].includes(digits))
          throw new NotationError(`"${ch}${digits}" is not a supported turn.`);
        let amount = digits ? Number(digits) : 1;
        if (prime) amount = 4 - amount;
        out.push({ base, amount: amount as 1 | 2 | 3 });
      }
      if (out.length > MAX_MOVES)
        throw new NotationError(`Sequences are limited to ${MAX_MOVES} moves.`);
    }
  }
  return sequence(0);
}

export function invertMoves(moves: Move[]): Move[] {
  return [...moves]
    .reverse()
    .map((m) => ({ base: m.base, amount: (4 - m.amount) as 1 | 2 | 3 }));
}

export function formatMove(m: Move): string {
  return m.base + (m.amount === 2 ? "2" : m.amount === 3 ? "'" : "");
}

export const formatMoves = (moves: Move[]) => moves.map(formatMove).join(" ");

export function simplify(moves: Move[]): Move[] {
  const out: Move[] = [];
  for (const m of moves) {
    const last = out[out.length - 1];
    if (last && last.base === m.base) {
      out.pop();
      const total = (last.amount + m.amount) % 4;
      if (total) out.push({ base: m.base, amount: total as 1 | 2 | 3 });
    } else out.push({ ...m });
  }
  return out;
}

export const normalizeAlg = (input: string) => formatMoves(parseAlg(input));
