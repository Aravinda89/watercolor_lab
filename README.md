# Watercolor Lab

Learn watercolor by practising on simulated wet paper. Paint flows, settles, granulates, dries with a dark rim and blooms when you add water at the wrong moment. Eight exercises and four practice paintings measure your work and tell you what to change next time. It runs in the browser.

| Evening sea | Sky and hills | Pear | Lake in the mist |
|---|---|---|---|
| ![A boat on a calm sea at sunset](img/sea-3.jpg) | ![Sky, three hills and pine trees](img/hills-5.jpg) | ![A yellow pear with a red side on a table](img/pear-4.jpg) | ![A misty lake with pines and reeds](img/lake-5.jpg) |
| Easy, 3 steps | Medium, 5 steps | Hard, 4 steps | Very hard, 5 steps |

## What is in it

- **Paper you can see into.** The Wetness view colours the sheet by how wet it is: puddle, shiny, damp or dry. Knowing this is most of watercolor.
- **Eight lessons**: five strengths, flat wash, graded wash, softening an edge, wet on wet, glazing, dry brush, and matching a colour. Each has steps, an example that paints itself, a score with advice, and a task for real paper.
- **Four practice paintings, from easy to hard**: Evening sea, Sky and hills, Pear, and Lake in the mist. Each is painted in three to five steps on one taped sheet. Each step uses skills from the lessons and is scored on its own. You can watch a step on your own painting, or do it again. At the end the tape comes off, and you hear which skill to practise next.
- **Three dots per skill.** You fill one with each score of 80 or more. The last one has to be done without help.
- **Free painting** with eight paints, mixing, a round and a flat brush, clean water, a lifting brush, a board you can tilt, three papers, and an Undo that also brings back how wet the paper was.

The whole learning plan, and what a simulator cannot teach, is in [docs/skill-path.md](docs/skill-path.md).

## Run it

You need Node.js. Then:

```
npm run serve
```

Open http://localhost:8092. It works with a mouse, a finger or a pen. A pen that reports pressure is best.

| Key | Does |
|---|---|
| 1 to 8 | Pick a paint (with Shift: add it to the mix) |
| P, C, L | Paint, Clean water, Lift |
| [ and ] | Smaller or bigger brush |
| W, T, Space | Wetness view, tilt the board, pause the water |
| Ctrl+Z | Undo |
| B | Next ready brush (in a painting) |

## Check it

The first two lines are needed only once.

```
npm install
npm run setup
npm run check
npm run lessons
npm run sheet
```

`check` uses the page like a person. `lessons` lets a good painter, a shaky painter and typical beginner mistakes try every lesson and every step of the paintings, and fails if one is judged wrongly. `sheet` paints all the effects for you to look at. Pictures go to `tools/out/`.

## How true is it

The water and paint follow the ideas of Curtis and others, "Computer-Generated Watercolor" (SIGGRAPH 1997): a film of water on rough paper, paint that floats and settles, and Kubelka-Munk colour mixing. It is simplified, and everything is tuned by eye. The paints behave like their real namesakes in character, but no real brand was measured. Drying is much faster than in real life.
