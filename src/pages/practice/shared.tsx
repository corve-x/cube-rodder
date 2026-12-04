import { SCOPE_NOTE } from "../../content";

export function PracticeNav({ current }: { current?: string }) {
  return (
    <nav
      aria-label="Practice sections"
      className="focus-hide flex flex-wrap gap-2"
    >
      {(
        [
          ["cross", "Cross"],
          ["f2l", "F2L"],
          ["oll", "OLL"],
          ["pll", "PLL"],
        ] as const
      ).map(([id, name]) => (
        <a
          key={id}
          href={`#/practice/${id}`}
          className={`btn btn-sm ${current === id ? "btn-on" : ""}`}
          aria-current={current === id ? "page" : undefined}
        >
          {name}
        </a>
      ))}
    </nav>
  );
}
export const ScopeNote = () => (
  <p className="panel m-0 text-sm" data-testid="scope-note">
    {SCOPE_NOTE}
  </p>
);
