# Notes for Claude

`README.md` lists what each file does and how to build. These are things that took measuring to find out.

## Drawing speed, especially on TVs

Phones draw the game easily. A Chromecast with Google TV (4K model, Mali-G31 graphics) managed 33 fps
until lines and shapes were simplified, and now runs at 57 to 60. **Resolution made no difference**; the kind of shape did.
Rough cost of each on the Chromecast at 1080p, where a whole frame has 16.7 ms:

| Shape | Cost |
|---|---|
| Rectangles, circles, upright ovals, rounded boxes, triangles, simple leaves | about 0.05 ms or less |
| Straight lines with `butt` ends | very cheap |
| Tilted ovals (`ellipse` with a rotation) | 0.3 ms |
| Whole rings stroked with `lineCap = 'round'` | 0.4 to 0.7 ms |
| Filled shapes with a corner that points inwards | 0.5 ms |
| Curved or round-ended lines | slow; they were the biggest cost |
| Many small shapes inside a `clip()` that isn't a rectangle | very slow |

- `src/strokes.ts` swaps the slow ones for quick ones that look the same. It's only used on Android without a touchscreen.
  It can't help with clips, so avoid drawing patterns inside one: leave out the dots that don't fit instead.
- It doesn't simplify curved shapes with inward corners, nor see-through or gradient fills with them.
- Drawing the canvas on the processor (`willReadFrequently`) was slower at 1080p.
- After adding art, compare a frame with and without `useSimpleStrokes`, and if a TV is to hand, measure it there.
  A desktop browser with its processor slowed down doesn't show these problems.

## Remotes

Android TV remotes send key events with an empty `code`, so `src/input.ts` falls back to `key`.

## Placing bugs

Each obstacle in `addChunk` (`src/world.ts`) puts its bugs at chosen spots. The frog's tongue reaches 120 to 150 units.
Catching one must leave room to survive: spots low down in front of something tall look tempting but are often impossible,
as the plane can't climb out in time. Just past an obstacle works well.
Don't put one in front of something that strikes as you approach, like the knight: a test player can time it, but people can't.
`npm run check:levels` only proves that levels can be beaten, not that bugs can be caught.

## Staying high

Most furniture can be passed by hugging the ceiling: 72% of obstacles once could, 2 or 3 in a row. So `choosePattern` allows at
most `HIGH_RUN` of those running before picking one from `LOW`, which must block the way over the top.
Each room has something of its own that hangs down (`HANGINGS`), sometimes over furniture (`pairUp`).
Add new patterns to `LOW` or `PAIRS` if they belong there. About 1 doorway in 4 between rooms is a cat flap near the floor.

## Outside

Every few rooms, `addOutside` in `src/world.ts` puts a garden between two front doors: a room with the theme 'outside'.
It has no vents. An updraft across the whole garden every 4 seconds keeps the plane up instead.
It must fade near the next house (`SHELTER`), or it throws planes at the wall above the door.
What's out there is dealt from two shuffled decks, `garden.obstacles` and `garden.treats`, so everything comes up before anything repeats.
Each garden has exactly one treat (something friendly to bounce on). It's drawn by `src/draw-garden.ts`.

## Randomness

Levels come from one seeded sequence, so an extra or missing `rng()` call changes every level after it.
Run `npm run check:levels` after changing anything about how levels are made.
