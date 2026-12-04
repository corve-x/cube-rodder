# Third-party material

## Guides

Case identification, case names, groupings, recognition views and suggested algorithms follow **CubeHead's** "OLL" and "PLL algs" PDF guides, supplied by the project owner. The copies reviewed state the author but no licence. Cube Rodder does not include the PDFs or any images from them; it contains transcribed move sequences, names, and sticker-state data used to draw its own diagrams. Ask CubeHead for permission before publishing widely if in doubt.

OLL numbers follow the conventional 1–57 numbering. Recognition tips are original.

## Software

| Package                                         | Licence                                                     |
| ----------------------------------------------- | ----------------------------------------------------------- |
| cubing.js (https://github.com/cubing/cubing.js) | MPL-2.0 OR GPL-3.0-or-later (used unmodified under MPL-2.0) |
| React, React DOM                                | MIT                                                         |
| Dexie.js, dexie-react-hooks                     | Apache-2.0                                                  |
| Tailwind CSS, Vite, vite-plugin-pwa, Workbox    | MIT                                                         |

| Tool                                                                                                  | How Cube Rodder uses it                                                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [React and React DOM](https://react.dev/) · [TypeScript](https://www.typescriptlang.org/)             | The timer, practice screens, statistics, and settings use React. TypeScript checks the data and events shared between them.                                                             |
| [Dexie.js and dexie-react-hooks](https://dexie.org/)                                                  | Save solves and practice history in the browser’s IndexedDB and refresh the interface when records change.                                                                              |
| [Tailwind CSS](https://tailwindcss.com/)                                                              | Styles the interface using the Tailwind plugin for Vite.                                                                                                                                |
| [Vite](https://vite.dev/) · [Vite React plugin](https://github.com/vitejs/vite-plugin-react)          | Run the local development server and build the production site.                                                                                                                         |
| [Vite PWA](https://vite-pwa-org.netlify.app/) · [Workbox](https://developer.chrome.com/docs/workbox/) | Generate the service worker and cache the files the timer needs for offline use.                                                                                                        |
| [Vitest](https://vitest.dev/) · [fake-indexeddb](https://github.com/dumbmatter/fakeIndexedDB)         | Test timer transitions, averages, cube moves, the case catalog, and saved data.                                                                                                         |
| [Playwright](https://playwright.dev/) · [Python](https://www.python.org/)                             | Playwright runs browser checks. A separate Python script uses Playwright to render the app’s SVG icon at the sizes needed for installation.                                             |
| [Node.js](https://nodejs.org/) · [npm](https://www.npmjs.com/) · [Vercel](https://vercel.com/)        | Node.js and npm run the project scripts and install dependencies. The repository includes a Vercel deployment configuration.                                                            |
| [Fontsource](https://fontsource.org/)                                                                 | Supplies local copies of [IBM Plex Sans and IBM Plex Mono](https://github.com/IBM/plex) and [JetBrains Mono](https://www.jetbrains.com/lp/mono/) so the app can load its fonts offline. |

## Fonts (via Fontsource)

JetBrains Mono, IBM Plex Sans, IBM Plex Mono — SIL Open Font License 1.1. Licence texts: `public/licenses/`.

## Artwork

The app icon and all diagrams are original to this project.
