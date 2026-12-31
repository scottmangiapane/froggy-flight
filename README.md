# Froggy Flight

An endless game about a frog riding a paper plane and catching bugs, drawn on canvas with Vite and TypeScript.
Hold (touch, mouse, Space, Up or W) to climb; release to dive. Escape, P or the corner button pauses. M mutes everything and N just the music. F fills the screen in browsers that allow it.
On a game controller, A, X, Y, the triggers and bumpers, or up all climb. Start pauses, and left and right choose the sound buttons.

**Play it at [froggyflight.com](https://froggyflight.com/).**

- `npm run dev`: start the dev server
- `npm run dev:lan`: same, but reachable from a phone on your network
- `npm run build`: type-check and build to `dist/`
- `npm run preview`: serve the production build
- `npm run check:levels`: search generated runs for impossible layouts (takes a while)

## Layout

- `src/plane.ts`: flight physics; tune the feel here
- `src/world.ts`: what's in the house, wind, and how everything moves
- `src/level.ts`: endless generation: which rooms come next, what they can have in them, and the garden
- `src/obstacle-kit.ts`, `src/obstacles-*.ts`: every obstacle, grouped by the rooms it's found in, and what they're built with
- `src/run.ts`: one attempt: collisions, catching bugs and score
- `src/intro.ts`: the frog's escape from its terrarium
- `src/recovery.ts`: the frog getting over a crash
- `src/game.ts`: launching, pausing, crashing, restarting and saving the best score
- `src/gadgets.ts`: toys, instruments, plants, ghosts and other things with their own routine: how they move and what they hit
- `src/surprises.ts`, `src/draw-surprises.ts`: the parrot, hummingbird, wind-up bird and pigeons, and what pops up: the book, duck, jukebox and toolbox
- `src/render.ts`: draws each frame, from the back to the front, using the `src/draw-*.ts` files
- `src/scene.ts`: what the screen shows, and how much of the world fits
- `src/palettes.ts`, `src/shapes.ts`, `src/maths.ts`: colours, basic shapes and small sums
- `src/strokes.ts`: a quicker way of drawing lines, for TVs
- `src/draw-outside.ts`: the stormy garden between houses, and their front doors
- `src/tally.ts`: counts what ends each flight, kept only on the device
- `src/draw-overhead.ts`: what hangs from ceilings, and the cat flap
- `src/draw-garage.ts`: the car, motorbike and everything else in the garage, and its big door
- `src/draw-workshop.ts`: the canoe, and whoever's working on things like it
- `src/draw-garden.ts`: what lives out there, from the owl to the inflatable man
- `src/backdrop.ts`: what's on each room's walls, and keeping it from overlapping
- `src/soft.ts`: air and water with edges that fade away
- `src/synth.ts`: every sound, made in code, so there are no audio files or credits to keep track of
- `src/music.ts`: the background tune, also made in code
- `src/listen.ts`, `src/sound.ts`: what can be heard near the plane, and playing it
- `src/draw-frog.ts`, `src/draw-animals.ts`, `src/draw-people.ts`, `src/draw-performers.ts`: the frog and its plane, bugs and animals, people, and people with something to do
- `src/draw-furniture.ts`, `src/draw-beds.ts`, `src/draw-machines.ts`, `src/draw-gadgets.ts`, `src/draw-rooms.ts`: what's in the rooms
- `src/draw-decor.ts`, `src/draw-wall-art.ts`, `src/draw-windows.ts`: what's on the walls
- `src/draw-title.ts`, `src/draw-interface.ts`: the title screen, score and buttons
- `src/display.ts`: canvas sizing, pixel density, safe areas, and whether a phone needs turning
- `src/input.ts`: the single hold control
- `src/loop.ts`: frame timing
- `src/fall.ts`: how fast everything thrown or dropped falls
- `src/draw-pets.ts`: the cat's head that every cat shares, and the puppy
- `src/platform.ts`, `src/native.ts`: saves, haptics and app lifecycle, on the web and in the app
- `public/`: files copied into the build as they are

## Website

Every push to `main` is built and published to GitHub Pages by `.github/workflows/pages.yml`.

## Android app

The web build runs inside a [Capacitor](https://capacitorjs.com) app in `android/`.
With the Android SDK installed and a phone attached:

```sh
export ANDROID_HOME=~/Library/Android/sdk
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
npm run android
```

That builds the game, copies it into the app and installs a debug version.
`MainActivity.java` handles full screen, the splash screen and pausing for the notification shade.
`OtherMusicPlugin.java` tells the game when the player has their own music on. `AwakePlugin.java` keeps the screen on during a flight.
It also runs on Android TV. On a remote, the centre button flies, back or play/pause pauses, and
left and right choose the music and sound buttons while paused. `drawable-xxhdpi/tv_banner.png` is its picture there.
The logo is `ic_launcher_foreground.xml`; `public/favicon.svg` is the same drawing.

For iOS, `npm install @capacitor/ios && npx cap add ios`.
