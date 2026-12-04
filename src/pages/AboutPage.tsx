import { CREATOR, SCOPE_NOTE } from "../content";
import { offlineLabel, usePwa } from "../ui/pwa";

export default function AboutPage() {
  const pwa = usePwa();
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-4 p-3">
      <h1 className="h1">About Cube Rodder</h1>
      <p className="m-0">
        Cube Rodder is offline-first speedcube timer. It runs entirely in your
        browser: no account, no server, no tracking.
      </p>
      <p className="panel m-0 text-sm">{SCOPE_NOTE}</p>
      <section className="panel">
        <h2 className="h2">Creator</h2>
        <p>{CREATOR}</p>
        <a
          className="btn"
          href="https://github.com/corve-x"
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub · @corve-x
        </a>
      </section>
      <section className="panel text-sm">
        <h2 className="h2">Guide credits</h2>
        <p>
          For the OLL and PLL case identification, case names and groupings and
          schematics, I referred to <strong>CubeHead's</strong> OLL and PLL
          guides. Note that I am not using any schematics or images directly
          from the PDF, instead I have functions to create the schematics for.
          Hence the guide remains authors work and are not included in this
          app.{" "}
        </p>
        <p className="mb-0">
          All case diagrams are drawn by Cube Rodder from cube-state data
          checked in tests. Recognition tips are written for this app.
          Algorithms labelled “added alternative” are not from the guides. Cube
          Rodder is not affiliated with CubeHead or csTimer.
        </p>
      </section>
      <section className="panel text-sm">
        <h2 className="h2">Third-party software and fonts</h2>
        <ul className="m-0 pl-5">
          <li>
            cubing.js (random-state scrambles) — MPL-2.0 or GPL-3.0-or-later ·{" "}
            <a
              href="https://github.com/cubing/cubing.js"
              target="_blank"
              rel="noreferrer"
            >
              source
            </a>
          </li>
          <li>React — MIT · Dexie.js and dexie-react-hooks — Apache-2.0</li>
          <li>Tailwind CSS, Vite, vite-plugin-pwa — MIT · Workbox — MIT</li>
          <li>
            JetBrains Mono, IBM Plex Sans and IBM Plex Mono (via Fontsource) —
            SIL Open Font License 1.1 (
            <a
              href="/licenses/jetbrains-mono-OFL.txt"
              target="_blank"
              rel="noreferrer"
            >
              licence texts
            </a>{" "}
            ship in /licenses)
          </li>
        </ul>
      </section>
      <section className="panel text-sm">
        <h2 className="h2">Your data</h2>
        <p className="mb-0">
          Records are stored in this browser only. Use Settings → Data for
          backups.
        </p>
      </section>
    </div>
  );
}
