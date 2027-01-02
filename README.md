# Froggy Flight

![A cartoon frog riding a paper plane, chasing bugs](store/feature-graphic.png)

An endless game about a frog riding a paper plane and catching bugs, drawn on canvas with Vite and TypeScript.
Hold (touch, mouse, Space, Up or W) to climb; release to dive. Escape, P or the corner button pauses. M mutes everything and N just the music. F fills the screen in browsers that allow it.
On a game controller, A, X, Y, the triggers and bumpers, or up all climb. Start pauses, and left and right choose the buttons on screen.

**Play it at [froggyflight.com](https://froggyflight.com/).**

| | |
|---|---|
| ![Startling someone who was hoisting a canoe with a cat in it](store/screenshot-2-workshop.png) | ![A hummingbird, a butterfly and fishing gnomes in the greenhouse](store/screenshot-5-greenhouse.png) |
| ![Following geese over a frog pond in the rain](store/screenshot-3-garden.png) | ![Catching a bug just above a leaping cat](store/screenshot-1-playroom.png) |

- `npm run dev`: start the dev server
- `npm run dev:lan`: same, but reachable from a phone on your network
- `npm run build`: type-check and build to `dist/`
- `npm run preview`: serve the production build
- `npm run check:levels`: search generated runs for impossible layouts (takes a while)
- `npm run check:fair`: look for anything people couldn't react to in time, and say why. Add `60 max` for the hardest it gets
- `npm run fingerprint`: codes for the levels, flights, pictures and sounds, which stay the same if a tidy-up changed nothing

## Layout

Each folder in `src/` only uses the ones listed after it. The exceptions are types, `level/` asking `draw/palettes.ts` how many colours there are,
and the dog in `world/`, whose bark rattles the plane in `flight/`.

- `app/`: the page or phone app around the game: `game.ts` (launching, pausing, crashing, restarting, saving), the screen, input, frame timing,
  `platform.ts` and `native.ts` (what differs between the web and the app), and `tally.ts` (what ends each flight, kept only on the device)
- `audio/`: `listen.ts` works out what can be heard, `sound.ts` plays it. `synth.ts` and `music.ts` make every sound in code, so there are no files or credits to keep track of
- `draw/`: everything you see. `render.ts` draws each frame from the back to the front, `room.ts` the empty room, and `backdrop.ts` fits things on its walls without overlaps
  - `furniture/`, `decor/` (wall art) and `gadgets/`: one file for each group of rooms, a `kit.ts` they share, and an `index.ts` that gathers them
  - `shapes.ts`, `palettes.ts`, `soft.ts` and `strokes.ts`: shapes, colours, soft edges, and quicker lines for TVs
  - `notes.ts`: the notes that drift out of anything playing music
- `flight/`: `plane.ts` (tune the feel here), `run.ts` (one attempt and its score), `hits.ts` (collisions), and the frog's escape and recovery
- `level/`: endless generation. `past.ts` remembers what earlier flights met, so that everything gets a turn. `patterns.ts` says what each kind of room can have, `obstacles/` builds it, and `garden.ts` makes what's between houses
- `world/`: what's in the houses and how it all moves, with no drawing. `space.ts` has the sizes that everything uses
  - `gadgets/`: anything that moves in its own way. The files match those in `draw/gadgets/`
- `maths.ts`: small sums

`public/` is copied into the build as it is. `privacy.html` there is the privacy policy, on the website and in the app. It links to `licenses.html`, for the libraries the game comes with: update that if they change.

`store/` has the pictures for the Google Play page. The screenshots are from real flights, in Roboto, as Android shows it. The `tv-` and `foldable-` ones were taken on Android's emulators.

### Adding a gadget

1. Name it in `GadgetKind` (`world/gadgets/gadget.ts`). The type checker then lists what's missing.
2. Give it rules in its room's file in `world/gadgets/`: what can be hit, and any wind, noticing or scares.
3. Draw it in the file of the same name in `draw/gadgets/`.
4. Build an obstacle with it in `level/obstacles/`, and list that in `level/patterns.ts`.
5. If it makes a noise, add that to `audio/listen.ts`.

Then run `npm run check:levels` and `npm run check:fair`. Furniture and wall art work the same way, starting from `SolidKind` and `Decor`.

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
left and right choose the buttons on screen while paused or between flights. `drawable-xxhdpi/tv_banner.png` is its picture there.
The logo is `ic_launcher_foreground.xml`; `public/favicon.svg` is the same drawing.

### Releasing on Google Play

Once, make an upload key and keep a backup of it and its password somewhere safe:

```sh
"$JAVA_HOME/bin/keytool" -genkeypair -v -keystore /path/to/froggy-flight.jks -alias key0 -keyalg RSA -keysize 4096 -validity 18250
```

Then say where it is in `android/keystore.properties`, which git ignores:

```properties
storeFile=/path/to/froggy-flight.jks
storePassword=...
keyAlias=key0
```

For each release, raise `versionCode` in `android/app/build.gradle` (and `versionName`, which people see), then `npm run release`.
Upload `android/app/build/outputs/bundle/release/app-release.aab`. It's signed with a different key from the debug version,
so a phone can't swap one for the other without uninstalling it first, which loses the scores.

For iOS, `npm install @capacitor/ios && npx cap add ios`.
