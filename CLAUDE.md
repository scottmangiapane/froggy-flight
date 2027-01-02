# Notes for Claude

`README.md` lists what each file does and how to build. These are things that took measuring to find out.

## Drawing speed, especially on TVs

Phones draw the game easily, mostly. A Chromecast with Google TV (4K model, Mali-G31 graphics) managed 33 fps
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

- `src/draw/strokes.ts` swaps the slow ones for quick ones that look the same. It's only used on Android without a touchscreen, as it takes about 50% more script time.
- Set `lineCap` before drawing lots of lines, as otherwise it's whatever was used last. Rain sometimes came out with round ends, and 64 of those see-through
  took a 120 Hz phone's garden down to 66 fps. The pond's rings did it too. To find these, switch off one kind of drawing at a time on a real phone.
- Straight round-ended lines come out of `line` as long rounded boxes: the same shape, but that phone draws 900 of those in under 8 ms, and 900 lines in 16.
  Without that, the pond's frogs and reeds took it down to 96 fps. Bendy lines and curves are still slow, so go easy on those. Everything now holds 120 there.
  It can't help with clips, so avoid drawing patterns inside one: leave out the dots that don't fit instead.
- It doesn't simplify curved shapes with inward corners, nor see-through or gradient fills with them.
- Drawing the canvas on the processor (`willReadFrequently`) was slower at 1080p.
- After adding art, compare a frame with and without `useSimpleStrokes`, and if a TV is to hand, measure it there.
  A desktop browser with its processor slowed down doesn't show these problems.

## Smoothness and battery

Computers often draw 120 frames a second, so each has only 8 ms. Average times hide stutters: look at the slowest frames, with Chrome's processor slowed 4x.
Fitting art on a wall took 3 to 7 ms on a fast Mac and 16 to 24 ms slowed down, all in one frame, about once a second and worst in garages. So `lookAhead` (`src/draw/backdrop.ts`)
does it a little each frame, before it's in view. Anything else slow that happens now and then needs the same.
The wall rules look fussy, but each was tested by leaving it out: without moving art along, or trying another piece, about 3 in 10 pieces are lost;
looking at one moment instead of five nearly doubles the overlaps, and leaving no margin for `DEPTH` makes six times as many.
Chrome holds every page to 30 fps when a laptop's battery is at 20% or less, so plug in before measuring.
Nothing's redrawn while paused (`alreadyDrawn`), so anything new that shows or changes then must be added to `shows`. Hums stop once they've faded.
The Android app only keeps the screen on during a flight (`keepAwake`).
Measure in a Chrome profile without extensions. Wappalyzer doubled drawing time and dropped frames for the first 30 seconds after each load,
which looked just like a slow start in the game.

## Remotes

Android TV remotes send key events with an empty `code`, so `src/app/input.ts` falls back to `key`.

## Placing bugs

Each obstacle (`src/level/obstacles/`) puts its bugs at chosen spots. The frog's tongue always reaches 104 units.
Catching one must leave room to survive: spots low down in front of something tall look tempting but are often impossible,
as the plane can't climb out in time. Just past an obstacle works well.
Don't put one in front of something that strikes as you approach, like the knight: a test player can time it, but people can't.
`npm run check:levels` only proves that levels can be beaten, not that bugs can be caught.

## Staying high

Most furniture can be passed by hugging the ceiling: 72% of obstacles once could, 2 or 3 in a row. So `choosePattern` allows at
most `openRun` of those running before picking one marked `low`, which must block the way over the top.
Hugging the ceiling or the middle still scored too well, so what hangs down gets lower with distance, a `weave` goes under one thing and straight over the next,
and every garden has something from `SKY`. To judge changes to this, see how far a perfect pilot gets when it's not allowed below 300, or outside 285 to 395:
simply measuring how much of the way is blocked misses anything slanted or moving.
Each room has at least two things that hang down (`HANGINGS`), sometimes over furniture (`pairUp`), and never the same one twice running (`lastHung`).
Whatever a room's had already is much less likely to come again (`AGAIN`). A room with few obstacles marked `middle` repeats them, as `openRun` keeps asking for one:
the workshop had only a canoe, a lamp and a swing, so it could have three canoes. Give each room at least four. Birds count as `low`, but not `middle`.
Nobody can stand on the floor holding a rope from the ceiling without it closing off the whole way past, unless they let go, as with the canoe. So the airer is balanced by a puppy in a basket instead.
The cat does the leaping and swiping, and the puppy is the friendly one, socks aside. Doorways' flaps are the puppy's (still `catflap` in the code, as the tally counts them by that name).
A spider's thread can be cut, but the yo-yo's string can't, so one is fine and pale and the other is as dark as an outline.
Mark new obstacles `low`, `middle`, `pairs` or `gentle` if they are (`Obstacle` in `src/level/obstacles/kit.ts`), and list them under their rooms in `PATTERNS` (`src/level/patterns.ts`). Every doorway stands on the floor, and about 1 in 4 between rooms is a cat flap instead.
A `weave` needs the vent in its gap: without it, one straight after a cat flap couldn't be passed. That only showed up in long checks
(`npm run check:levels 16 60000`), so run some of those too. Moving its furniture further away made it worse, as slow planes just sink.
Something tall needs room after it (`finish`) before anything that hangs low. A vent in between makes that worse, as it holds the plane up.
A swinging lamp is at least 360 past whatever came before: any closer without a vent, and only 1 in 10 to 4 in 10 planes just past that got by. At 420 it's too easy.
After a vent it's 310 further on. At 230, planes came off the vent fast and high with no time to see which way it was swinging.
A low way out is always followed by a vent: without one, anything solid and wide just after it can't be passed.
Robot vacuums and kettles bring their own rising air instead of a vent, so they're `ventless` and never come first in a room: straight after a flap, about 1 in 50 had no way past.
The chef is the same (`towering`): nobody gets from a flap to over their pancakes with one vent.
They stand close to it, too: 60 further on, slow planes that reached the vent at 470 had sunk again by then, and only 1 in 5 had a way past, rather than nearly all. So more room isn't always the answer: after a vent, it can be less.
Nor do they follow anything `tiring`, which ends a long way from its vent: a kettle after a ladder that had skipped its vent couldn't be passed. Leave `weave` out of those, as it has a second vent.
The airer is long and low, so it never skips its vent.
Nor does the toolbox, as its springs stay up: with lamps and toolboxes made common, half of levels had no way past one that did.
The tuba doesn't either, for the same reason.
Nothing skips its vent more than `LONGEST_GLIDE` after the last one, or `DUCKED_GLIDE` for a table just after something to duck under:
pipes down to 434, 700 after a vent, then a table up to 437 couldn't be passed, and even 260 more room between them didn't help, as planes had run out of height.

## Getting harder

Indoors has its own curve (`indoorDifficulty`), which starts at 0 so beginners don't notice. Gardens keep the gentler `difficulty`.
Its half-way point was first 3800, and is now 2200, as `check:fair` showed there was room for it. Speed keeps to the gentler `difficulty`, and never more than 1.6 times (`SPEED_UP`): at 1.8, rising sooner, it no longer felt like a paper plane, and people noticed it speeding up. Small steps make a big difference, so run that after each.
It also brings obstacles closer together (`CLOSER`), and things that keep still get rarer (`STILL`).
To judge how hard it is, don't count a test player's crashes: a minute of flying has too few to tell versions apart. At each moment try 22 ways of flying on, as far as a phone shows, and count how many survive.
Weaves were 13% of obstacles and a fifth of the way, as few other things block both the top and the middle. Making repeats rarer didn't help, only cutting their weight did.

People who've played a lot know every trap, so some never go the same way twice (`strays.ts`): the tennis ball machine aims at you, then holds still before it fires, and the rocket and lumpy ball follow `rolls`.
Never use `Math.random`: everything has to come from the seed, or levels can't be checked. A test player mustn't see rolls that haven't shown yet.
Whatever varies shows it first: the cannon tips, the pan dips, and a hand is held high or low. Throws vary more with distance (`wild`, `howHigh`).
A deadly balloon was considered, but balloons are friendly here.

## Fair, not just possible

The aim: someone skilled, who knows how everything behaves but not what's coming or which way random things will go, could fly for ever. Learning each thing's rhythm is part of the fun, so the check is allowed to know those.
It's now about one unfair crash every 280,000 at max, and rarer in normal flights. If that gets much lower, something new is unfair; if there's room, things can be made harder.
`npm run check:levels` knows everything in advance, so it only proves there's some way through. `npm run check:fair [seconds] [normal|max] [obstacles]` flies like a person who knows the game:
it can't see past the edge of a phone (880), reacts 0.27 seconds late, and has to guess any `rolls` that haven't shown. It replays each crash to say why. Run both after changing obstacles, and name the ones you changed, as each only comes up a few times otherwise.
It knows its own flight perfectly, which nobody does. `even` in place of names makes everything come up about equally often, and the last line shows what leaves the most room for error. Anything new that varies needs adding to `shown` and `varies` there.
**Never fix what it finds by adding lift.** Flying well is the point of the game: how low, how slow and how steep you take a vent is worth about 160 units of height over the next 700.
A vent nearly twice as wide, or two in a row, makes up for any sort of flying, and then only dodging matters. Both were tried, and people said so straight away.
Most of those vents were never needed: the test pilot was flying badly. It has to value height and speed together (`energy`), as diving swaps one for the other, and plan for everything it can see (`THINKS`).
What does work is space: a lamp down to 460 just before a table up to 416 couldn't be passed at all, nor could planes at the ceiling get down to a lamp with no vent before it. Both only needed more room.
So when it says "no way out" but "Possible: true", improve the pilot before touching the level.
Storms blow planes at whatever's next, so they need more room after them as it gets harder, not less.
Dodging something thrown by going under it does the same, if whoever threw it is standing behind: give those a vent partway, as `hoops` has.
A long line to fly over is worse than a tall one, as planes sink onto its far end.

## Hard, not just fair

`check:fair` never slips, so it can't say how hard the game is: a version it liked let a good player score 2817 at max on their first go. For that, run `npm run check:fair 30 max all 0.22`.
Its last number makes it lose track now and then, like a person. At 0.22 it crashed every 4,076 on a version where 30 real flights at max averaged 4,676 (best score 959), so compare new versions with that. It's now about 3,300 (the pilot has got a little better since). 58 later flights at max, with more speed and vents, averaged 6,092, with 10 of them over 1000.
Check it against real flights again (the `tally`) whenever there are more of them.
It also counts obstacles passed without coming down from two thirds of the way up, which is how good players avoid most things. Keep that under about 7%, and never two in a row: making things fairer once took it from 4% to 9%, and that alone made the game feel soft.
`BLOCKED` (`src/level/level.ts`) is what keeps it down. It counts furniture with something hung over it (`pairs`), which keeps variety up: without that, the same things came back within five obstacles 23% of the time, rather than 8%. So count repeats too.
Make it harder with the shape of the way through, not with more things thrown. Once things that keep still fell from 27% of obstacles to 16%, it felt as if only timing the next one mattered. They're now about 35%.
Packing things closer together (`CLOSER`) hardly changes how hard it is.
Blocking that strip by choosing only things that do crowded out the characters, and rooms felt empty though the count had gone up: cats, sheep and the knight turned up less than once in ten flights.
So often anything can come, and something's hung after it instead (`follow`), with low furniture under most things that hang (`addUnder`). Nothing's hung after something `low`, or far from a vent (`RUNS_OUT`), or planes run out of height.
If someone says it's empty, count how often each thing turns up, not just how many there are.

## Birds and pop-ups

Each bird behaves differently (`src/world/gadgets/birds.ts`, and `animals.ts` for the ordinary one): the ordinary one flies at where you were, the parrot copies your height before it goes, so it can be tricked,
the hummingbird has a rhythm and isn't after you, the wind-up bird loops once, and the pigeons burst up from the floor. Give any new one its own habit too.
The parrot took some of the ordinary birds' turns, so that birds don't take over.
The wind-up bird winds for a different time each time (`phase`): always the same, and it was at the top of its loop whenever a plane got there.
One kind of room comes up in about a quarter of levels to 20,000, so the usual check hardly meets anything new. Check a copy with its weight 30 times higher and only its rooms in `THEMES`.

## Staying in the middle

Nobody can hug the ceiling for long, as they run out of lift. Halfway to two thirds of the way up (313 to 403) is where people really stay,
and about 60 of 85 obstacles can nearly always be passed there. So `openRun` limits those running too, before one marked `middle`.
Three or more in a row that leave it open went from 13% of the time to 3%. Mark one `middle` only if it really blocks that strip more than half the time:
spiders, tubas and flytraps look as if they do, but don't. Whatever hangs uses `lowEnough`, so it reaches the middle when that's its job.
Measure this over hundreds of levels: 40 gave a completely wrong answer. Clothes lines start lower early on, as higher ones left no way past just after the vent.
These limits leave little room for plain furniture: once things get going, whatever's marked neither `low` nor `middle` is hardly ever picked, whatever its weight.
Televisions had all but vanished (6% of levels had a screen by 10,000, and doubling their weight barely helped). Rooms were dealt them for a while, but aren't any more: they're in 17% of flights without it, or 18% with.
A few hang from the ceiling (`hungtv`), but only in gyms, laundries and garages: they look odd at home, and should stay about 1 in 4 of all screens.
Every room needs a few of them, or the same one keeps coming back. Balloons and bubbles don't count, as they only bounce.

## How much is in view

Most people play on phones, so rooms are only as tall as they need to be: the ceiling is at 178 and the floor at 672. It was at 134 until everything was made 8% bigger.
15% was tried on a copy, and was cramped, with too little warning. A phone sees about 880 ahead of the plane.
Whatever hangs from `CEILING` moves with it, but its lowest point is what matters, so change its length to match. Lamps have to be at least 68 below it.
To find anything cut off, look for the highest point of every gadget's `shapesOf` over a few seconds.

## In a browser

It's only played sideways. A phone held upright just shows a phone turning (`drawPleaseTurn`), and nothing else works until it's turned.
Drawing the game sideways on it instead was tried: good with rotation locked, but it looked very odd as the phone turned the page as well. Keep this simple.
Folding or opening a phone keeps the flight going but changes the screen's shape all at once, so it pauses (`RESHAPED` in `src/app/display.ts`), as turning it does.
Opened out, the screen's nearly square, so the title has to fit between the best score and the terrarium (`titlePlace`). Check both on the foldable emulator: `adb emu fold` and `unfold`.
iPhones don't let pages fill the screen, so the full-screen button is hidden there. A browser without a window refuses it: test it in Chrome on an emulator.
Opened from an iPhone's home screen, `height: 100%` stops short and leaves a yellow bar along the bottom, so `src/style.css` uses `100vh` there.
Safari itself doesn't show this, so check it in the simulator from the home screen, turning the phone both ways.

## Solid things

Anything that can be hit must look solid down to whatever holds it up. Tables once had pale legs you could fly between,
but they looked like floating shelves. Moving air shows in dark rooms as faint streaks (`DARK_AIR`), with no pale block behind.
The other way round too: whatever looks solid can be hit, apart from the background, which is paler. So the ghost is see-through exactly when it can't be.

Nothing in the background overlaps anything else (`src/draw/backdrop.ts`). Obstacles come first (`obstacles` asks `hitsAt`, so new ones need nothing extra), then mirrors and plants, which are left out if there's no room (`hasRoom`), then wall art, which moves along to fit. Only things that roam or get thrown, and moving air, may cross it.
Whatever a plane can fly past but is always there, like windows, showers and mouse holes, is listed in `fixtures` there. New plants need their size in `REACH`.

Everything on or against a wall goes by slightly slower than what's in front of it (`DEPTH`), so it slides behind things. `backdrop.ts` leaves room for that,
so a bigger `DEPTH` means barer rooms: at 0.08, about 1 in 11 pieces of wall art and 1 in 4 plants and mirrors no longer fit.
Anything that can be hit, or that pushes the plane like a storm window, has to stay where it really is.

Art on walls is one thing you'd know at a glance, with two or three small details: usually 10 to 25 shapes. Detail creeps up with each new piece, so compare it with older ones side by side.

Screens (`src/draw/furniture/screens.ts`) once showed falling blocks, but Tetris's owners have won in court over lookalikes, so it's chess now. Keep anything on them generic or our own.

Outlines are the same thickness all round. For anything but circles, ovals and boxes, stroke the shape itself with round joins:
a slightly bigger copy drawn behind comes out thick in some places and thin in others. Details inside stop exactly at the edges.

## People

Everyone's drawn at one of two sizes: full size, or `CHILD`. The mechanic under the car was once child-sized by mistake, to fit under it, and plainly looked wrong.
If someone doesn't fit, change what they're next to. Cars have to look as if a grown-up could get in: both were once only half as tall as people, and looked like toys.
The same goes for other things people use: a bicycle's saddle is level with their hips, and the tyre being pumped up is as big as the cars' wheels. If one grows, compare it with the rest of its room.
Anything round and neat on top of something round looks like a head of hair, as the hanging plant did twice. Big leaves that point every way don't.
Hands are plain circles. Only whoever's grabbing at the plane has fingers (`open` in `drawArm`), so that fingers always mean danger.

## The pets

There's one dog and one cat, wherever they turn up. They began as the real Zoe and Maya, but looking good and matching each other matters more than a likeness.
The dog and puppy are scruffy and wheat-coloured, with a tan muzzle and legs, a nearly black back, dark ears that fold over at the tips, and a red collar with a pink bone.
The cat is brown, with dark ears, legs and tail, white paws, a pale face with a black patch over one pale blue eye, and a pink collar. Use those on any new ones (`DOG` and `CAT` in `src/draw/pets.ts`),
even if only eyes show, as in the loft's hatch. More colours around its eyes muddled its expression.
Fluff is separate triangles (`tufts`), as TVs are slow at shapes with inward corners. Long, thin tufts looked like a hedgehog.
Collars use `drawCollar`, which finds the body's edges and stops exactly there. Plain arcs left gaps or stuck out.
The cat in the cat tree only leans out as far as its shoulders: any further and it looked like a worm. A pale edge on just its arm in the dark looked as if it glowed.

## Fading

Something solid only fades if it comes or goes with nothing in the way to hide it, like the sheep, or the cat behind its flap.
If something does hide it, it slides behind that instead, like the train in its tunnels, or toast in its toaster.
Anything on a loop needs this at both ends: a new basketball fades in as the last one fades out. It can only be hit while it's more than half there. Light, air and smoke always fade, and are never cut off at an edge.
Light switches are instant.
Lightning never changes a room's own colours, as that looks like faulty lights. It glows from a window that's well in view, and only thunders if it's seen (`lightningSeen`).
In the dark, only bugs and real lights glow (`drawGlow`), so whatever shines is worth flying to or is a lamp. Bees don't, as they aren't for eating. Lights can be hazards (chandelier, lanterns, stove), as long as they're plainly what they are.
Anything lit is either big or not bug-coloured, and disco lights on the wall have no glow. Ceiling lamps stay off, as they're what the switch turns off.
The projector's picture lands a little past the screen (`SCREEN.past`), always on the far side from the projector, and stays put on the wall, faint as it can be flown past, and only the screen that catches it is bright and solid.
The screen takes over the picture bit by bit, so none of it is left on the wall behind. Light cords do, as real ones often do and they need finding.
Anything else that moves gets night-time colours (`moonlit`), or pale lilac if it's white. Keep those flat: edges lit by the moon were tried, and looked like shading, which nothing else has. Small, quick things need to stay brighter than people do.
The tyre has a child's head torch on it.

## Beginners

Until someone has scored 100, their first room is gentle (obstacles marked `gentle`): a row of bugs, then only things that keep still.
The plane also flies level until the first press, as otherwise it's on the floor within two seconds.

## Unfrogiving

As hard as it gets from the start (`flatOut` on the world, so levels can be checked: `npm run check:levels 60 40000 unfrogiving`). It's hidden until someone's scored 2,000 the usual way (`UNLOCKS` in `src/app/game.ts`),
as friends reach the high hundreds on their first few tries, and it should feel earned. About 1 in 20 of a very good player's flights score that.
It has its own best score and tally (`bestUnfrogiving` and `tallyUnfrogiving`). Going again stays in the same mode.
Flights never go back to the title, so the switch between the two is at the end of each flight too. The side that's lit is the one being flown:
a button named after the other one left people asking how to get back. Presses just beside it do nothing (`MODE_MISS`), as a near miss would otherwise start another flight the same way. It's not shown while paused, where it would throw a flight away.
The frog looks cross all the way through, so it's plain which one you're in. There's no choice of easy, medium or hard, as picking one before flying would only get in the way.

Its music is a remix of the usual tune (`playFiercely` in `src/audio/music.ts`): the same melody, half as fast again, over minor chords from the same notes, so bugs' notes still fit.
It only needs to be about as loud as the usual one. To record either, queue notes bit by bit with `suspend`: all at once took 30 times as long, and made it look too slow for phones.
Keep its peaks below `ROUNDED`, or they get bent. That isn't what popped, though: a gain is 1 until it's told otherwise, so noise that started a hair before its volume was set let out one sample at full volume.
It took 10 to 15 seconds of playing to begin, so listen for longer than that. `Voice` now starts silent, and anything new must too.

## When a flight ends

It has to be plain that it's over: a friend wasn't sure, when all that changed was a slightly bigger score. So the room dims a little (but not the frog), the score grows,
and a button to go again pops up (`drawOver`, `drawAgain`) exactly when presses start to work (`RESTART_DELAY`).
A spotlight on the frog and a huge score in the middle were tried, and drowned out the frog getting over it.
Pressing anywhere works, and there's no trip back to the title, so having another go stays quick.

## What people really crash into

`src/app/tally.ts` counts what's met and what ends each flight. It's saved under `tally` on the device and never sent anywhere.
Its `last` list has each recent flight's ending, distance, height, seconds and score.
To read it from a phone running a debug build, call `Capacitor.Plugins.Preferences.get({ key: 'tally' })` through the WebView debugger.
Prefer it to a test player's crash rates when deciding what's too hard. In the first 41 real flights, moving things did nearly
all the damage and furniture none. Things thrown in an arc need to go high enough to fly under, with a long pause between throws.
Timing a throw so there's always a gap under it (tried with the pillow fight) is too easy. Starting it as the plane gets near, without aiming, is better.
If a test player keeps crashing somewhere, print its speed: below about 150 it has run out of height, and needs a vent nearer.

## Falling

Everything thrown or dropped falls at `FALL` (`src/world/fall.ts`). Choose how high it goes, and let `airTime` say how long that takes.
Leaping cats, dream sheep and the umbrella go their own way.

## Steady sounds

Wind and rain have to sound like the real thing. A harp for riding vents, in time with the music, was repetitive and clashed with it, and rain made of ringing drops was no better.
White noise sounds like static, so they're made of softer noise (`softNoise`): wind swells, and gets higher as it lifts the plane, and rain has a patter.
Some air can always be heard. Without it, each vent stood out more.
To judge a change, record the same flight before and after in an `OfflineAudioContext`, with `suspend` calling `update` each frame, as hums can't be stopped ahead of time.

Whatever plays a tune has notes drifting out of it (`drawNotes`), and the background music makes way for it (`bandNear`). Give anything new both.

## The player's own music

Coming back to the game always looks for it afresh (`lookForMusic` in `src/main.ts`), whatever the sound button last said, then every second until the first press.
One button steps through everything on, sounds only, and silent (`nextSound`), as nobody wanted music without sounds. Its first picture has a note in it, so it's plain what the next press drops.
With their own music on, it starts at sounds only, and going round again brings ours back.
It can only be told apart from ours while the game's silent. To test it, play a tone from outside the game on an emulator, and leave and come back.

## Load order

Nothing in `src/` imports in a circle, apart from types. Keep it that way: a constant used while loading, before its file has run, just shows a blank screen,
and the type checker doesn't notice. Sizes that everything needs go in `src/world/space.ts`.

## Outside

Every few rooms, `addOutside` in `src/level/garden.ts` puts a garden between two front doors: a room with the theme 'outside'.
It has no vents. An updraft across the whole garden every 2.6 seconds keeps the plane up instead.
It was every 3.4 seconds and a quarter stronger, which punished people too much when one caught them out. The lift over time is the same. Before that, it was every 4 seconds and stronger, with more wind from behind, which was a bit hard: a fallible test player crashed in 14% of gardens, and now in 9%.
It must fade near the next house (`SHELTER`), or it throws planes at the wall above the door.
Someone it leaves low down can't always get over what's next (about 1 in 5 tries from mid-height or lower for the dog, umbrella and tube man). That's accepted: staying high is up to the player.
Geese fly just low enough to stop anyone hugging the top, in a line that's all in view. 65 lower, about 1 in 5 planes couldn't get past them and then a clothes line.
The kite swoops 64 at most: at 80, about 1 in 15 planes had no way past it.
When changing what's out there, check that there's always a way past from high up, at many wind timings, and that starting low is no worse than those. Don't fix it with rising air that has no visible cause.
Moving air is strongest where it comes from and weakens with distance (`rush`, `jet`), apart from storm windows, which blow through the whole window.
What's out there is dealt from two shuffled decks, `garden.obstacles` and `garden.treats`, so everything comes up before anything repeats.
Each garden has exactly one treat (something friendly to bounce on). It's drawn by `src/draw/gadgets/garden.ts`.
Arriving gently on the pond's lily pad (`isGentle`) lands there instead of bouncing: the only place the plane ever stops. It must stay safe to sit there for as long as anyone likes, and a fresh press must always give a good start.
Rain starts above the top of the screen (`frame.top`), not the ceiling, as squarer screens show more sky.
It's always a stormy night out there, so anything that looks like a window must show that too (`drawView`, `drawGlasshouse`).
Paintings hang from a nail (`drawFrame`) so they aren't taken for windows.

People fly at whatever's brightest. A lamp over the way back in had them hitting the bricks beside it, so the light comes from the doorway itself,
with a bug just outside. Doors always swing away from the plane: swung towards it, they looked shut.

## The garage

One house in every three ends with one (dealt from `garages`, like dark rooms), and it's never found anywhere else, as its big door leads outside.
It always has a car first (`mustHave`): the one being mended a third of the time (`MENDED`), as left to chance it was in only 4% of garages. Never after a puppy's flap, though: planes come through so low that it sometimes couldn't be passed, and moving it further away made that worse. Both cars are about as tall as they can be: 280 to 290, which leaves about 205 over the top.
Making them half as big again left the family's car no harder (a fallible test player hit about 2% of them either way), and took the one being mended from about 4% to 10%.
Only the `mattress` on its roof bounces, and touching the car is a crash, because anything that bounces has to look soft or springy.
Bicycles are nearly as tall as the gap `pairUp` needs, so they rarely have anything hung over them. One on the ceiling, like the hanging plant, never goes above 340, as its top would be through the ceiling.
Tyres are never bouncy, as the one that's being pumped up is deadly. It's pumped up quickly, or planes are past before it gets away.
The door starts down as you get near and always stops with room to get under, so being late is only tighter, never impossible.
It stops low (a gap of 190, down to 160), which needs about 700 between it and the vent before it: any closer and a plane that's still high can't dive in time.
Whoever lives there used to be a racing driver. Keep the car, number and colours our own.

## Moving code around

To prove a tidy-up changes nothing, run `npm run fingerprint` before and after (`npm run fingerprint 100` is plenty while working). It flies levels, and prints a code each for
the levels, flights, pictures and sounds. It also lists anything drawn with a missing number or colour. The type checker didn't notice four collision checks
with their arguments swapped, but this did. If only pictures differ, something's usually inheriting a line's ends or colour from whatever was drawn before it.
So set `lineCap` and colours before drawing anything.

## Seeing everything

Real flights are short: half end before 9,000, after two or three rooms. Each used to start afresh, so some things were hardly ever seen: two thirds of people would have met no bed in 30 flights.
So the game remembers (`src/level/past.ts`, saved as `past`): rooms dealt but not reached come next time, and whatever's been missed for longest is likelier.
That only ever swaps something for another that's `alike`, blocking the same heights. Without that rule, plain furniture crept in, and the top was left open twice running 13% of the time rather than 9%.
Different things met in 30 flights went from 77 to about 85 of 124, with heights, stillness and how hard it is unchanged. Storms keep their turns, as they're worth having often: letting them be swapped too made it 92, but they fell from 40% of flights to 12%.
Rooms with one more obstacle each were tried. They made it about 15% harder at normal, as there's less space between houses, for only 2 more things in 30 flights. One fewer was easier, and showed less.
Leaving out the other rules for choosing was tried as well, and they're all still needed: without `STALE` or `AGAIN`, repeats more than double; without `STILL`, or with every weight the same, far more keeps still; without `FOLLOWED`, only 71 things are met.
To judge changes, replay the distances in a real `tally`, 30 flights at a time, each with the last one's `past`. Counting single levels misses all this. The checks make up earlier flights (`scripts/earlier.ts`), so they see levels like real ones.

## Randomness

Levels come from one seeded sequence, so an extra or missing `rng()` call changes every level after it.
Run `npm run check:levels` after changing anything about how levels are made.
Count how often something new turns up, too: `after` with two obstacles in it meant a bed with a fan over it was never seen in 146 bedrooms.
Even one made armchairs all but vanish, as most flights only have a few rooms, so hardly use it.
A new flight never opens in the same kind of room as the last (`newRun`), so a test version with only one kind of room hangs after the first crash.
