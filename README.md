# Cube Rodder

A timer for your 3×3 solves. Hold Space until the timer is ready, release to go into inspction and the again Hold to start, press space when done.

- The dedicated CFOP practice lets you time your cross, F2L, OLL and PLL.
- All 57 OLL and 21 PLL cases are already present in the timer. You can select a particular case and time it.
- Multiple sessions, all times and saves are local to the browser can be either imported from cstimer or exported.
- Seperate statistics details.
- Schematic diagrams for scrambles and practice modes.
- All features highly customizable from settings.
- Timer delay, 3 fonts to choose from, customize appearence for app and cube.
- Save presets and switch between at any time.

## Credits and acknowledgements

I built Cube Rodder alongside [Claude](https://claude.ai/), used as a coding partner for working with reference material and reasoning through implementation details. As there are a lot of cases and the scramble logic makes it convinient to use it.

### Speedcubing sources

- **CubeHead’s OLL and PLL guides** are the main references for the 57 OLL and 21 PLL cases. I used them for case names, groupings, recognition patterns, and suggested algorithms. Cube Rodder draws the diagrams from sticker data and includes its own recognition tips. PLL algorithms marked “added alternative” are separate from the guide material. [CubeHead’s full OLL walkthrough](https://www.youtube.com/watch?v=Ysy1S8ADzqw) · [CubeHead’s OLL and PLL resources](https://www.cube.academy/intermediate-last-layer)
- **cubing.js** generates the random-state 3×3 scrambles used by the timer. [Source code](https://github.com/cubing/cubing.js)
- **csTimer** is the reference for the solve-export format supported by Cube Rodder’s importer. This lets cubers bring their existing solve history into the app. [csTimer](https://cstimer.net/) · [Source code](https://github.com/cs0x7f/cstimer)

### Software and tools

The details credits table is present at [THIRD_PARTY.md](THIRD_PARTY.md)

The app icon and cube diagrams were created for Cube Rodder. Third-party credits are in [THIRD_PARTY.md](./THIRD_PARTY.md), and the font licences are in [public/licenses/](./public/licenses/).
