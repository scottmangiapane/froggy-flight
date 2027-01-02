import type { Display } from '../app/display.ts';
import { LAUNCH_SECONDS, LAUNCH_SPEED, SHELF } from '../flight/intro.ts';
import type { Plane } from '../flight/plane.ts';
import { type Bird, birdPose, bugPose } from '../world/animals.ts';
import { dominoEnd } from '../world/dominoes.ts';
import { fanPower } from '../world/machines.ts';
import { WORLD_HEIGHT, WORLD_TOP } from '../world/space.ts';
import { gustPower } from '../world/weather.ts';
import { roomAt, type World } from '../world/world.ts';
import { bugNear, drawBird, drawBug, drawCat, drawMouse } from './animals.ts';
import { drift, hasRoom, lookAhead } from './backdrop.ts';
import { drawBed } from './beds.ts';
import { drawCrumple, drawPlane, drawTongue, drawTrail } from './frog.ts';
import { drawSolid } from './furniture/index.ts';
import { drawGadget, drawGadgetBehind } from './gadgets/index.ts';
import {
  drawAgain, drawChosen, drawConfetti, drawFullScreenButton, drawModeSwitch, drawOver, drawPauseButton, drawPaused, drawPopups,
  drawPrivacyButton, drawScore, drawSoundButton, fullScreenButton, soundButton,
} from './interface.ts';
import {
  drawAir, drawPullCord, drawSockPup, drawSockPupPaws, drawSteam, drawStove, drawToast, drawToasterGlow, drawVacuum, drawVent,
} from './machines.ts';
import { drawDoor, drawWeather } from './outside.ts';
import { type Palette, paletteFor } from './palettes.ts';
import { drawChair, drawPersonArm, drawPersonBody, type Watched } from './people.ts';
import { drawDishwasherBody, drawDishwashing, drawDominoes, drawFreshPaint, drawPerformer } from './performers.ts';
import { drawClutter, drawPlant, isClutter } from './plants.ts';
import { drawRoom } from './room.ts';
import { scaleOf, type Scene, viewOf, type Wake } from './scene.ts';
import type { Ctx } from './shapes.ts';
import { drawShower } from './shower.ts';
import { drawSwing } from './swings.ts';
import { drawEscape, drawHint, drawShelf, drawTitle, temptingPose } from './title.ts';
import { drawGust, drawMirror, drawWindow } from './windows.ts';

/** Draws each frame, from the back to the front. */

/** Everything the drawing below shares for one frame. */
export interface Frame {
  ctx: Ctx;
  scene: Scene;
  world: World;
  /** What's in view, in world units. */
  left: number;
  right: number;
  middle: number;
  top: number;
  height: number;
  /** World time, which stops while paused, and the scene's, which doesn't. */
  now: number;
  time: number;
  /** Where everyone's looking: at the plane, or whatever's left of it. */
  watched: Watched;
  wake: Wake;
}

const visible = ({ left, right }: Frame, x0: number, x1: number) => x1 > left - 80 && x0 < right + 80;

/** Draws each of these that's in view, in its own room's colours. They reach this far to the left and right of their x. */
function each<T extends { x: number }>(
  frame: Frame,
  list: readonly T[],
  [before, after]: readonly [number, number] | readonly ((o: T) => number)[],
  draw: (o: T, p: Palette, dark: boolean) => void,
): void {
  for (const o of list) {
    const x0 = typeof before === 'function' ? before(o) : o.x - before!;
    const x1 = typeof after === 'function' ? after(o) : o.x + after!;
    if (!visible(frame, x0, x1)) continue;
    const { palette, dark } = roomAt(frame.world, o.x);
    draw(o, paletteFor(palette, dark), dark);
  }
}

/** For whatever's as wide as it says it is. */
const WIDTH = [(o: { x: number }) => o.x, (o: { x: number; w: number }) => o.x + o.w] as const;

const SPOT = [0, 0] as const;

/** Draws everything, from the back to the front. */
export function render(display: Display, scene: Scene): void {
  const { ctx, width, height } = display;
  const { run, time, crashTime } = scene;
  const { world, plane } = run;
  const scale = scaleOf(display);
  const viewH = height / scale;
  const left = leftOf(display, scene);
  const right = left + width / scale;
  const frame: Frame = {
    ctx, scene, world, left, right, time,
    middle: (left + right) / 2,
    // The whole room is always in view. Any height to spare becomes more floor and ceiling.
    top: WORLD_TOP - (viewH - WORLD_HEIGHT) / 2,
    height: viewH,
    now: world.time,
    watched: crashTime === null ? plane : { ...plane, x: scene.crashPose.x, y: scene.crashPose.y, down: crashTime },
    wake: wakeOf(plane),
  };
  const shake = crashTime === null ? 0 : 9 * Math.max(0, 1 - crashTime / 0.3);
  const inWorld = (draw: () => void) => {
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-left + Math.sin(time * 90) * shake, -frame.top + Math.cos(time * 77) * shake);
    draw();
    ctx.restore();
  };

  inWorld(() => {
    drawWalls(frame);
    drawFloorLevel(frame);
    drawThings(frame);
    lookAhead(world, right + 140);
    drawFlight(frame);
  });
  if (scene.wipe > 0) {
    ctx.globalAlpha = scene.wipe;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
  }
  drawOver(display, scene);
  // The frog keeps its colours.
  if (crashTime !== null) inWorld(() => drawCrumple(ctx, scene.crashPose, time));
  drawInterface(display, scene, left);
}

/** Where the shelf by the first flight ends, on the screen. */
const shelfEndOf = (display: Display, left: number): number => (SHELF.x + SHELF.w - left) * scaleOf(display);

/** That, before the first flight. */
export const shelfEnd = (display: Display, scene: Pick<Scene, 'intro' | 'run'>): number => shelfEndOf(display, leftOf(display, scene));

/** The left edge of what's in view. It starts further back, then gets up to speed just as the flight begins. */
function leftOf(display: Display, { intro, run }: Pick<Scene, 'intro' | 'run'>): number {
  const usual = viewOf(display, run.plane.x).left;
  if (intro === null) return usual;
  const back = Math.max(110, usual - (SHELF.x - 24));
  const seconds = Math.min(LAUNCH_SECONDS, (2 * back) / LAUNCH_SPEED);
  const u = Math.max(0, 1 - (LAUNCH_SECONDS - intro) / seconds);
  return usual - back * (1 - u * u);
}

/**
 * Things sway as the plane goes by. Distance past them stands in for time, as
 * the plane never turns back, and only stops out in the garden.
 */
const wakeOf = (plane: Plane): Wake => (x, y) => {
  const past = plane.x - x;
  if (past < 0 || past > 900) return 0;
  const closeness = Math.max(0, 1 - Math.abs(plane.y - y) / 380);
  return Math.exp(-past / 210) * Math.sin(past / 27) * closeness;
};

/** Rooms, and what's on or against their walls. */
function drawWalls(frame: Frame): void {
  const { ctx, scene, world, left, right, middle, now, time, wake } = frame;
  for (const room of world.rooms) if (visible(frame, room.x0, room.x1)) drawRoom(frame, room);
  each(frame, world.doors, [300, 330], (o) => drawDoor(ctx, o, world));
  each(frame, world.storms, WIDTH, (s, p, dark) => drawWindow(ctx, s, p, now, time, dark, wake, left, right));
  each(frame, world.performers.filter((a) => a.kind === 'painter'), [60, 260], (a, p) => drawFreshPaint(ctx, a, p));
  each(frame, world.mirrors, WIDTH, (m, p) => {
    if (hasRoom(world, m)) drawMirror(ctx, { ...m, x: m.x + drift(m.x + m.w / 2, middle) }, p, scene);
  });
  each(frame, world.plants, [120, 120], (plant, p, dark) => {
    if (!hasRoom(world, plant)) return;
    ctx.save();
    ctx.translate(drift(plant.x, middle), 0);
    if (isClutter(plant)) drawClutter(ctx, plant, p, dark);
    else drawPlant(ctx, plant, p, dark, time, wake);
    ctx.restore();
  });
}

/** Moving air, and what's behind the furniture. */
function drawFloorLevel(frame: Frame): void {
  const { ctx, scene, world, middle, now, time, wake, watched } = frame;
  each(frame, world.vents, WIDTH, (v, p, dark) => drawVent(ctx, v, p, time, dark));
  each(frame, world.fans, WIDTH, (f, _, dark) => {
    if (f.up > 0) drawSteam(ctx, f, time, dark);
    else drawAir(ctx, f, fanPower(f, now), time, dark);
  });
  each(frame, world.vacuums, WIDTH, (v, p, dark) => drawVacuum(ctx, v, p, now, time, dark));
  each(frame, world.beds, WIDTH, (b, p, dark) => {
    const jumper = world.performers.find((a) => a.kind === 'jumper' && a.x > b.x && a.x < b.x + b.w);
    // The bed gives a little each time they land.
    const landed = jumper ? ((now / jumper.period + jumper.phase) % 1) * jumper.period : Infinity;
    drawBed(ctx, b, p, now, dark, landed);
  });
  each(frame, [SHELF], WIDTH, (_, p) => drawShelf(ctx, scene, p, wake));
  each(frame, world.showers, WIDTH, (s, p) => drawShower(ctx, s, p, time));
  each(frame, world.gadgets, [320, 320], (g, p, dark) => drawGadgetBehind(ctx, g, { p, dark, plane: watched, now }, drift(g.x, middle)));
  each(frame, world.mice, [150, 60], (m, p) => drawMouse(ctx, m, p, now, watched.x));
}

/** People, furniture and gadgets, some of which are in pieces, as others go between them. */
function drawThings(frame: Frame): void {
  const { ctx, scene, world, now, time, wake, watched } = frame;
  const seats = world.solids.filter((s) => s.kind === 'seat');
  const furniture = world.solids.filter((s) => s.kind !== 'seat');
  each(frame, world.dishwashers, [200, 200], (o, _, dark) => drawDishwasherBody(ctx, o, dark, watched, now));
  // Chairs go behind the people sitting on them.
  each(frame, seats, WIDTH, (s, p) => drawChair(ctx, s, p));
  each(frame, world.people, SPOT, (o, _, dark) => drawPersonBody(ctx, o, dark, watched, now));
  each(frame, world.dominoes, [(o) => o.x - 60, dominoEnd], (o, p, dark) => drawDominoes(ctx, o, p, dark, watched, now));
  each(frame, world.performers, [430, 400], (a, p, dark) => drawPerformer(ctx, a, p, dark, watched, now));
  each(frame, world.toasters, SPOT, (t, p, dark) => {
    drawToast(ctx, t, now, dark);
    drawSockPup(ctx, t, p, now, dark);
  });
  each(frame, furniture, WIDTH, (s, p, dark) => drawSolid(ctx, s, { p, dark, time, wake, planeX: scene.run.plane.x }));
  each(frame, world.toasters, SPOT, (t, p, dark) => {
    drawToasterGlow(ctx, t, now);
    drawSockPupPaws(ctx, t, p, now, dark);
  });
  // Wide enough for a bat that has flown off.
  each(frame, world.gadgets, [900, 320], (g, p, dark) => drawGadget(ctx, g, { p, dark, plane: watched, now }));
  each(frame, world.stoves, SPOT, (s, p, dark) => drawStove(ctx, s, p, now, time, dark));
  each(frame, world.people, [200, 200], (o, p, dark) => drawPersonArm(ctx, o, p, dark, now));
  each(frame, world.dishwashers, [300, 200], (o, p, dark) => drawDishwashing(ctx, o, p, dark, time));
  each(frame, world.cords, SPOT, (c, p, dark) => drawPullCord(ctx, c, p, now, time, dark));
  each(frame, world.cats, SPOT, (c, p, dark) => {
    // Bugs lose their charm once there's a crash to look at.
    const bug = (watched.down ?? 0) < 2 ? bugNear(world.bugs, c, now) : null;
    drawCat(ctx, c, p, dark, now, time, bug, watched, watched.down !== undefined);
  });
  each(frame, world.swings, [250, 250], (s, p, dark) => drawSwing(ctx, s, p, now, dark));
  const flownTo = (b: Bird) => birdPose(b, now).x;
  each(frame, world.birds, [(b) => Math.min(flownTo(b), b.x), (b) => Math.max(flownTo(b), b.x)], (b, p) => drawBird(ctx, b, p, now, time));
}

/** The plane, the bugs, and whatever's in front of them. */
function drawFlight(frame: Frame): void {
  const { ctx, scene, world, left, right, now, time } = frame;
  const { intro, crashTime } = scene;
  const planeX = scene.run.plane.x;
  const here = roomAt(world, planeX);
  const p = paletteFor(here.palette, here.dark);
  drawTrail(ctx, scene.trail);
  if (intro !== null) drawEscape(ctx, scene, paletteFor(world.rooms[0]!.palette, world.rooms[0]!.dark));
  else if (crashTime === null) drawPlane(ctx, scene, 0);
  else drawCrumple(ctx, scene.crashPose, time);
  each(frame, world.bugs, [130, 130], (b, p, dark) => {
    const pose = bugPose(b, now);
    // The first one was teasing the frog through the glass.
    if (intro !== null && b === world.bugs[0]) drawBug(ctx, b.kind, temptingPose(pose, intro, time), p, false, time);
    else if (b.state !== 'caught') drawBug(ctx, b.kind, pose, p, dark, time);
  });
  for (const room of world.rooms) {
    if (room.theme === 'outside' && visible(frame, room.x0, room.x1)) drawWeather(ctx, room, [left, right, frame.top], time, now);
  }
  each(frame, world.storms, WIDTH, (s, _, dark) => drawGust(ctx, s, gustPower(s, now), time, dark));
  if (crashTime === null) drawTongue(ctx, scene, p, here.dark);
  if (scene.cheer) drawConfetti(ctx, scene.cheer.x, scene.cheer.since);
  drawPopups(ctx, scene, p);
}

/** The score, buttons and hints, in screen units. Left is the edge of the world that's in view. */
function drawInterface(display: Display, scene: Scene, left: number): void {
  const { ctx, width, height } = display;
  const { intro, paused, time } = scene;
  const { plane, world } = scene.run;
  const room = roomAt(world, plane.x);
  const p = paletteFor(room.palette, room.dark);
  const flying = scene.crashTime === null && !paused;
  drawScore(display, scene, p);
  drawAgain(display, scene);
  if (intro !== null) drawTitle(display, shelfEndOf(display, left), scene.mode.bests !== null, time, Math.max(0, 1 - intro / 0.3));
  drawModeSwitch(display, scene, intro === null ? null : shelfEndOf(display, left), p);
  const hint = () => drawHint(ctx, width * 0.62, height - display.safe.bottom - height * 0.16, time);
  // Nothing happens on a lily pad until there's a press.
  if (plane.resting > 2.6 && flying) hint();
  if (scene.beginner && flying && intro === null && plane.x < 1100) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1100 - plane.x) / 200);
    hint();
    ctx.restore();
  }
  if (paused) drawPaused(display);
  else if (flying && intro === null) drawPauseButton(display, p);
  if (!scene.buttons) return;
  drawSoundButton(display, p, scene.sound, scene.music);
  if (scene.fullScreen !== null) drawFullScreenButton(display, p, scene.fullScreen);
  if (intro === 0) drawPrivacyButton(display, p, scene.chosen === 'privacy');
  if (scene.chosen === 'fullScreen' || scene.chosen === 'sound') drawChosen(ctx, { fullScreen: fullScreenButton, sound: soundButton }[scene.chosen](display));
}
