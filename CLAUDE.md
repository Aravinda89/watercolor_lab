# Watercolor Lab

A web page that teaches watercolor on simulated wet paper. The goal is to **master real watercolor skills** with it, so every feature should make someone better on real paper. WebGL 2, plain JS modules, no build step, no libraries on the page. Sister projects: the Corolla Axio and Honda CD200 viewers.

## Files

| File | Holds |
|---|---|
| `js/shaders.js` | The physics and the drawing, as GPU programs |
| `js/sim.js` | `Sim`: the sheet. Steps the shaders, undo, reading the sheet back. Knows nothing about lessons |
| `js/studio.js` | `Studio`: brush, clock, tilt, diary of strokes (`log`). `Hand`: paints by itself, for examples and tests |
| `js/pigments.js` | The eight paints and the colour of a layer (same sum as the shader) |
| `js/measure.js` | `Sheet`: measures a dry sheet (tone, cover, fade, softness) |
| `js/data/lessons.js` | Every lesson: text, outline, example, and `check` |
| `js/data/paintings.js` | The list of practice paintings, from easy to hard, and what the fields mean |
| `js/data/paintings/` | One file per painting: steps on one sheet, each with text, ready brushes, example and `check`. `common.js` holds what they share |
| `img/` | The painting after every step, painted by the example. Made by `npm run sheet -- --only=sea,hills,pear,lake --keep` |
| `js/app.js` | The page |
| `docs/skill-path.md` | What there is to master, what is built, what comes next |

## Conventions

- Lengths are cells. The sheet is 1024 x 768, y points **down** everywhere, also in textures.
- Time is steps. Normal speed is 120 steps a second (60 ticks of 2). A wash stays shiny for about 25 seconds and dries in about a minute.
- Paint only ever moves between cells, settles or lifts. Anything a cell sends out, its neighbour must receive, or paint appears from nowhere.
- Only the area in `sim.rect` is simulated. Outside it the two copies of the state must be equal.
- Wetness has four names: puddle, wet (shown as "Shiny"), damp, dry. The limits are in `stageOf` in `js/sim.js`.
- A lesson part is `[name, score 0..100, one sentence]`. The sentence says what to do differently, not just what is wrong.
- A painting step is judged on its own paint: `stepViews` in `js/measure.js` gives what the step added, what it took off, and the whole sheet. The sheet always dries between steps, and `sim.keep` / `sim.back` go back to the start of a step.
- How dark something looks is `darkness` in `js/data/paintings/common.js`, not `tone`: tone counts yellow as dark.
- Text is plain English for beginners: short sentences, painter's words explained.
- Every lesson ends with a task on real paper.
- No dark theme, and a neutral grey desk: colours have to be judged.
- Do not claim more realism than there is. Paints and drying are tuned by eye.

## Testing

- `npm run check`: the page. `npm run lessons`: the judging. `npm run sheet`: pictures of all effects. All take `--only=`. The graphics chip is the limit: all lessons take about five minutes, so run the ones you changed, and everything before publishing.
- After changing the physics, run `lessons` and `sheet` and look at `tools/out/`: every threshold in the lessons depends on it.
- A new lesson or painting step needs at least one beginner mistake in `tools/lessons.mjs` (`MISTAKES`, `SLIPS`). `--raw` prints the measured values, for setting limits.
- After changing a painting's example or the physics, make the pictures in `img/` again.
- The tests use the real graphics chip. Never take a browser screenshot while the simulation runs: it took over 30 seconds. Use the canvas's own pixels, or hold the clock first (`lab.S.hold`).
- The judging was tuned with scripted painters. Adjust it when real people's results feel unfair.

## Ideas for later

The "Later" rows in `docs/skill-path.md`, starting with blooms and a lifting lesson.
