# Froggy Flight

An endless game about a frog riding a paper plane and catching bugs, drawn on canvas with Vite and TypeScript.
Hold (touch, mouse, Space, Up or W) to climb; release to dive.

- `npm run dev`: start the dev server
- `npm run dev:lan`: same, but reachable from a phone on your network
- `npm run build`: type-check and build to `dist/`
- `npm run preview`: serve the production build
- `npm run check:levels`: search generated runs for impossible layouts (takes a while)

## Layout

- `src/plane.ts`: flight physics; tune the feel here
- `src/world.ts`: themed rooms, difficulty, wind, and everything that moves
- `src/run.ts`: one attempt: collisions, catching bugs and score
- `src/game.ts`: launching, crashing, restarting and saving the best score
- `src/render.ts`, `src/palettes.ts`: all drawing and colours
- `src/display.ts`: canvas sizing, pixel density and safe areas
- `src/input.ts`: the single hold control
- `src/loop.ts`: frame timing
- `src/platform.ts`: saves, haptics and app lifecycle; the only file that should know about native APIs
- `public/`: files copied into the build as they are

## Adding Capacitor later

```sh
npm install @capacitor/core @capacitor/ios @capacitor/android
npm install -D @capacitor/cli
npx cap init --web-dir dist
npx cap add ios
npx cap add android
npm run build && npx cap sync
```

Then add a native implementation in `src/platform.ts`, using
`@capacitor/preferences`, `@capacitor/haptics` and `@capacitor/app`.
