import { backdrop } from './backdrop.ts';
import { drawBolt, FLASH, drawBricks, drawDoor, drawGlasshouse, drawOutside, glassSky, drawView, drawWeather } from './draw-outside.ts';
import type { Display } from './display.ts';
import { blend, paletteFor, type Palette } from './palettes.ts';
import { introPose, LAUNCH_SECONDS, LAUNCH_SPEED, SHELF, TERRARIUM } from './intro.ts';
import { drawArm, drawChair, blinking, crashFace, drawHead, drawPersonArm, drawPersonBody, drawSurprise, features, figure, GASP_SECONDS, hairIn, skinIn, TROUSERS, type Watched } from './draw-people.ts';
import { drawGadget, drawGadgetBehind } from './draw-gadgets.ts';
import { drawOverheadSolid } from './draw-overhead.ts';
import { DOG, drawCatHead, drawPupHead, drawSock, furIn } from './draw-pets.ts';
import { drawRoomDecor, drawRoomSolid } from './draw-rooms.ts';
import { recoveryPose } from './recovery.ts';
import { box, circle, type Ctx, drawGlow, line, outline, type Point, polygon } from './shapes.ts';
import { DARK_AIR, softAir, softSpray } from './soft.ts';
import { type Catch, MAX_STREAK, mouthOf, type Run } from './run.ts';
import { flameHeight, roomAt, WINDOW_INSET, sizzle, pupY, sockPup, STOVE_DRAFT, toasterHeat, toastPoses } from './world.ts';
import { gustPower, gustWarning, lightningSeen, bedGive, stoveHeat } from './world.ts';
import type { PullCord, Storm, Stove, Toaster } from './world.ts';
import { birdPose, type BugKind, bugPose, CEILING, catPose, fanPower, FLOOR, VACUUM_DRAFT, VACUUM_HEIGHT } from './world.ts';
import { SWING_RADIUS, swingPose, VACUUM_WIDTH, vacuumX, WORLD_HEIGHT, WORLD_TOP } from './world.ts';
import { BALL_RADIUS, ballPose, CHILD, DRYER_REACH, dryerPose, LOOKS, pillowChild, PILLOW_RADIUS, pillowPose, TOSS } from './world.ts';
import { DISH_RADIUS, dishPose, SHOWER_HEAD } from './world.ts';
import type { Dishwasher, Mirror, Mouse, Shower } from './world.ts';
import { performerPose, BAG, bedTop, PLATE_RADIUS, TUCKED } from './world.ts';
import type { Performer, Bed, Bird, Bug, Plant, Cat, Swing, Fan, Room, Solid, Vacuum, Vent } from './world.ts';

import { BOOK_RADIUS, CASE_WIDTH, catBookPose, cuckooPose, type Domino, DOMINO_WOBBLE, dominoEnd, dominoPoses, dominoSway, flungBooks } from './world.ts';

/** How far something at this spot is swaying, -1 to 1. */
type Wake = (x: number, y: number) => number;

/** Always show at least this much of the world sideways, even in portrait. */
/** Always shows at least this much, so a squarer screen sees as far ahead as a phone does. */
const MIN_VIEW_WIDTH = 1200;
/** Held upright there isn't the width for that. */
const MIN_VIEW_WIDTH_UPRIGHT = 760;
const PLANE_SCREEN_X = 0.26;
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';

/** A button picked out without a pointer. */
export type Choice = 'music' | 'sound' | null;

export interface Scene {
  run: Run;
  time: number;
  trail: { x: number; y: number }[];
  /** Points floating up from eaten bugs; t is when they appeared. */
  popups: (Catch & { t: number })[];
  score: number;
  best: number;
  /** Seconds into the frog's escape: 0 until the first press, and null once flying. */
  intro: number | null;
  paused: boolean;
  /** Whether each is switched on. */
  sound: boolean;
  music: boolean;
  chosen: Choice;
  /** Seconds since the crash, or null while flying. */
  /** Whether the sound and music buttons are showing. */
  buttons: boolean;
  crashTime: number | null;
  crashPose: CrashPose;
  /** Where the best score was beaten, and how many seconds ago. */
  cheer: { x: number; since: number } | null;
  /** Still learning, so a reminder of how to fly wouldn't hurt. */
  beginner: boolean;
  /** Fades the new run in, from 1 to 0. */
  wipe: number;
}

const scaleOf = ({ width, height }: Display): number =>
  Math.min(height / WORLD_HEIGHT, width / (width > height ? MIN_VIEW_WIDTH : MIN_VIEW_WIDTH_UPRIGHT));

/** The part of the world that's on screen while flying. */
export function viewOf(display: Display, planeX: number): { left: number; right: number } {
  const across = display.width / scaleOf(display);
  const left = planeX - across * PLANE_SCREEN_X;
  return { left, right: left + across };
}

export function render(display: Display, scene: Scene): void {
  const { ctx, width, height } = display;
  const { run, time } = scene;
  const { world, plane } = run;
  const watched: Watched = scene.crashTime === null ? plane : { ...plane, x: scene.crashPose.x, y: scene.crashPose.y, down: scene.crashTime };
  const scale = scaleOf(display);
  const viewW = width / scale;
  const viewH = height / scale;
  // Starts further back, then gets up to speed just as the flight begins.
  const usual = viewOf(display, plane.x).left;
  let left = usual;
  if (scene.intro !== null) {
    const back = Math.max(110, usual - (SHELF.x - 24));
    const seconds = Math.min(LAUNCH_SECONDS, (2 * back) / LAUNCH_SPEED);
    const u = Math.max(0, 1 - (LAUNCH_SECONDS - scene.intro) / seconds);
    left -= back * (1 - u * u);
  }
  const right = left + viewW;
  // The whole room is always in view. Any height to spare becomes more floor and ceiling.
  const top = WORLD_TOP - (viewH - WORLD_HEIGHT) / 2;
  const visible = (x0: number, x1: number) => x1 > left - 80 && x0 < right + 80;

  let shake = 0;
  if (scene.crashTime !== null) shake = 9 * Math.max(0, 1 - scene.crashTime / 0.3);

  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-left + Math.sin(time * 90) * shake, -top + Math.cos(time * 77) * shake);

  const paletteAt = (x: number): Palette => {
    const room = roomAt(world, x);
    return paletteFor(room.palette, room.dark);
  };
  const darkAt = (x: number) => roomAt(world, x).dark;

  // Things sway as the plane goes by. Distance past them stands in for time, as
  // the plane never stops or turns back.
  const wake: Wake = (x, y) => {
    const past = plane.x - x;
    if (past < 0 || past > 900) return 0;
    const closeness = Math.max(0, 1 - Math.abs(plane.y - y) / 380);
    return Math.exp(-past / 210) * Math.sin(past / 27) * closeness;
  };
  for (const room of world.rooms) {
    if (visible(room.x0, room.x1)) drawRoom(ctx, scene, room, left, right, top, viewH, time);
  }
  for (const o of world.doors) {
    if (visible(o.x - 300, o.x + 330)) drawDoor(ctx, o, world);
  }
  for (const s of world.storms) {
    if (visible(s.x, s.x + s.w)) drawWindow(ctx, s, paletteAt(s.x), world.time, time, darkAt(s.x), wake, left, right);
  }
  for (const a of world.performers) {
    if (a.kind === 'painter' && visible(a.x - 60, a.x + 260)) drawFreshPaint(ctx, a, paletteAt(a.x));
  }
  for (const m of world.mirrors) {
    if (visible(m.x, m.x + m.w)) drawMirror(ctx, m, paletteAt(m.x), scene);
  }
  for (const p of world.plants) {
    if (visible(p.x, p.x)) drawPlant(ctx, p, paletteAt(p.x), darkAt(p.x), time, wake);
  }
  for (const v of world.vents) {
    if (visible(v.x, v.x + v.w)) drawVent(ctx, v, paletteAt(v.x), time, darkAt(v.x));
  }
  for (const f of world.fans) {
    if (!visible(f.x, f.x + f.w)) continue;
    if (f.up > 0) drawSteam(ctx, f, time, darkAt(f.x));
    else drawAir(ctx, f, fanPower(f, world.time), time, darkAt(f.x));
  }
  for (const v of world.vacuums) {
    if (visible(v.x, v.x + v.w)) drawVacuum(ctx, v, paletteAt(v.x), world.time, time, darkAt(v.x));
  }
  for (const b of world.beds) {
    if (visible(b.x, b.x + b.w)) {
      const jumper = world.performers.find((a) => a.kind === 'jumper' && a.x > b.x && a.x < b.x + b.w);
      // The bed gives a little each time they land.
      const landed = jumper ? ((world.time / jumper.period + jumper.phase) % 1) * jumper.period : Infinity;
      drawBed(ctx, b, paletteAt(b.x), world.time, darkAt(b.x), landed);
    }
  }
  if (visible(SHELF.x, SHELF.x + SHELF.w)) drawShelf(ctx, scene, paletteAt(0), wake);
  for (const s of world.showers) {
    if (visible(s.x, s.x + s.w)) drawShower(ctx, s, paletteAt(s.x), time);
  }
  const lightAt = (x: number) => ({ p: paletteAt(x), dark: darkAt(x), plane: watched, now: world.time });
  for (const g of world.gadgets) {
    if (visible(g.x - 320, g.x + 320)) drawGadgetBehind(ctx, g, lightAt(g.x));
  }
  for (const m of world.mice) {
    if (visible(m.x - 150, m.x + 60)) drawMouse(ctx, m, paletteAt(m.x), world.time);
  }
  for (const p of world.dishwashers) {
    if (visible(p.x - 200, p.x + 200)) drawDishwasherBody(ctx, p, darkAt(p.x), watched, world.time);
  }
  // Chairs go behind the people sitting on them.
  for (const s of world.solids) {
    if (s.kind === 'seat' && visible(s.x, s.x + s.w)) drawChair(ctx, s, paletteAt(s.x));
  }
  for (const p of world.people) {
    if (visible(p.x, p.x)) drawPersonBody(ctx, p, darkAt(p.x), watched, world.time);
  }
  for (const o of world.dominoes) {
    if (visible(o.x - 60, dominoEnd(o))) drawDominoes(ctx, o, paletteAt(o.x), darkAt(o.x), watched, world.time);
  }
  for (const a of world.performers) {
    if (visible(a.x - 430, a.x + 400)) drawPerformer(ctx, a, paletteAt(a.x), darkAt(a.x), watched, world.time);
  }
  for (const t of world.toasters) {
    if (visible(t.x, t.x)) drawToast(ctx, t, world.time, darkAt(t.x));
    if (visible(t.x, t.x)) drawSockPup(ctx, t, paletteAt(t.x), world.time, darkAt(t.x));
  }
  for (const s of world.solids) {
    if (s.kind !== 'seat' && visible(s.x, s.x + s.w)) drawSolid(ctx, s, paletteAt(s.x), time, darkAt(s.x), wake);
    if (s.kind === 'globe' && visible(s.x, s.x + s.w)) drawGlobe(ctx, s, paletteAt(s.x), darkAt(s.x), plane.x);
  }
  for (const t of world.toasters) {
    if (visible(t.x, t.x)) drawToasterGlow(ctx, t, world.time);
    if (visible(t.x, t.x)) drawSockPupPaws(ctx, t, paletteAt(t.x), world.time, darkAt(t.x));
  }
  for (const g of world.gadgets) {
    // Wide enough for a bat that has flown off.
    if (visible(g.x - 900, g.x + 320)) drawGadget(ctx, g, lightAt(g.x));
  }
  for (const s of world.stoves) {
    if (visible(s.x, s.x)) drawStove(ctx, s, paletteAt(s.x), world.time, time, darkAt(s.x));
  }
  for (const p of world.people) {
    if (visible(p.x - 200, p.x + 200)) drawPersonArm(ctx, p, paletteAt(p.x), darkAt(p.x), world.time);
  }
  for (const p of world.dishwashers) {
    if (visible(p.x - 300, p.x + 200)) drawDishwashing(ctx, p, paletteAt(p.x), darkAt(p.x), time);
  }
  for (const c of world.cords) {
    if (visible(c.x, c.x)) drawPullCord(ctx, c, paletteAt(c.x), world.time, time, darkAt(c.x));
  }
  for (const c of world.cats) {
    if (visible(c.x, c.x)) {
      // Bugs lose their charm once there's a crash to look at.
      const bug = (watched.down ?? 0) < 2 ? bugNear(world.bugs, c, world.time) : null;
      drawCat(ctx, c, paletteAt(c.x), world.time, time, bug, [(watched.x - c.x) / 150, (watched.y - c.y + 60) / 150], watched.down !== undefined);
    }
  }

  for (const s of world.swings) {
    if (visible(s.x - 250, s.x + 250)) drawSwing(ctx, s, paletteAt(s.x), world.time, darkAt(s.x));
  }
  for (const b of world.birds) {
    const x = birdPose(b, world.time).x;
    if (visible(Math.min(x, b.x), Math.max(x, b.x))) drawBird(ctx, b, paletteAt(b.x), world.time, time);
  }

  drawTrail(ctx, scene.trail);
  if (scene.crashTime === null && darkAt(plane.x)) drawGlow(ctx, plane.x, plane.y, 70, '#ffffff');
  if (scene.intro !== null) {
    drawEscape(ctx, scene, paletteAt(0));
  } else if (scene.crashTime === null) {
    drawPlane(ctx, scene, 0);
  } else {
    drawCrumple(ctx, scene.crashPose, time);
  }
  for (const b of world.bugs) {
    // The first one was teasing the frog through the glass.
    if (scene.intro !== null && b === world.bugs[0]) {
      drawBug(ctx, b.kind, temptingPose(bugPose(b, world.time), scene.intro, time), paletteAt(b.x), false, time);
      continue;
    }
    if (b.state !== 'caught' && visible(b.x - 130, b.x + 130)) {
      drawBug(ctx, b.kind, bugPose(b, world.time), paletteAt(b.x), darkAt(b.x), time);
    }
  }
  for (const room of world.rooms) {
    if (room.theme === 'outside' && visible(room.x0, room.x1)) drawWeather(ctx, room, left, right, time, world.time);
  }
  for (const s of world.storms) {
    if (visible(s.x, s.x + s.w)) drawGust(ctx, s, gustPower(s, world.time), time, darkAt(s.x));
  }
  if (scene.crashTime === null) drawTongue(ctx, scene, paletteAt(plane.x), darkAt(plane.x));
  if (scene.cheer) drawConfetti(ctx, scene.cheer.x, scene.cheer.since);
  drawPopups(ctx, scene, paletteAt(plane.x));
  ctx.restore();

  const palette = paletteAt(plane.x);
  if (scene.wipe > 0) {
    ctx.globalAlpha = scene.wipe;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
  }
  drawScore(display, scene, palette);
  if (scene.intro !== null) {
    const shelfEnd = (SHELF.x + SHELF.w - left) * scale;
    drawTitle(display, shelfEnd, time, Math.max(0, 1 - scene.intro / 0.3));
  }
  if (scene.beginner && !scene.paused && scene.crashTime === null && scene.intro === null && plane.x < 1100) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1100 - plane.x) / 200);
    drawHint(ctx, width * 0.62, height - display.safe.bottom - height * 0.16, time);
    ctx.restore();
  }
  if (scene.paused) drawPaused(display);
  else if (scene.crashTime === null && scene.intro === null) drawPauseButton(display, palette);
  if (scene.buttons) {
    drawSoundButton(display, palette, scene.sound);
    drawMusicButton(display, palette, scene.music);
    if (scene.chosen) drawChosen(ctx, scene.chosen === 'music' ? musicButton(display) : soundButton(display));
  }
}

function drawRoom(ctx: Ctx, scene: Scene, room: Room, left: number, right: number, top: number, viewH: number, time: number): void {
  const { world } = scene.run;
  const { dark } = room;
  const p = paletteFor(room.palette, dark);
  const x0 = Math.max(room.x0, left - 20);
  const x1 = Math.min(room.x1, right + 20);
  const y0 = top - 20;
  const y1 = top + viewH + 20;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, x1 - x0 + 0.5, y1 - y0);
  ctx.clip();
  if (room.theme === 'outside') {
    drawOutside(ctx, room, p, [x0, x1, y0, y1], left, time, world.time);
    ctx.restore();
    return;
  }
  ctx.fillStyle = p.wall;
  ctx.fillRect(x0, y0, x1 - x0 + 1, y1 - y0);

  if (room.theme === 'kitchen' || room.theme === 'bathroom' || room.theme === 'laundry') {
    // Tiles along the lower wall.
    const rows = room.theme === 'kitchen' ? 4 : room.theme === 'laundry' ? 3 : 6;
    const tile = 44;
    const from = FLOOR - rows * tile;
    ctx.fillStyle = p.decor2;
    ctx.fillRect(x0, from, x1 - x0 + 1, rows * tile);
    ctx.fillStyle = blend(p.decor2, p.decor, 0.55);
    for (let row = 0; row < rows; row++) {
      for (let i = Math.floor(x0 / tile); i * tile < x1; i++) {
        if ((i + row) % 2 === 0) ctx.fillRect(i * tile, from + row * tile, tile, tile);
      }
    }
    ctx.fillStyle = p.decor;
    ctx.fillRect(x0, from - 10, x1 - x0 + 1, 10);
  }

  if (room.theme === 'greenhouse') {
    // Glass from floor to ceiling, with the same storm beyond it as everywhere else.
    drawGlasshouse(ctx, p, [x0, x1, y0], left, right, dark, time, world.time);
    ctx.fillStyle = glassFrame(p, dark);
    for (let i = Math.floor(x0 / 215); i * 215 < x1; i++) ctx.fillRect(i * 215, y0, 13, FLOOR - y0);
    for (const y of [CEILING + 120, FLOOR - 150]) ctx.fillRect(x0, y, x1 - x0 + 1, 11);
  } else if (room.theme === 'attic') {
    // Boards along the walls, and rafters.
    ctx.fillStyle = blend(p.wall, p.decor, 0.45);
    for (let y = CEILING + 62; y < FLOOR; y += 74) ctx.fillRect(x0, y, x1 - x0 + 1, 4);
    ctx.fillStyle = p.decor;
    for (let i = Math.floor(x0 / 520) - 1; i * 520 < x1 + 200; i++) {
      const x = i * 520;
      ctx.fillRect(x - 13, CEILING, 26, FLOOR - CEILING);
      polygon(ctx, [[x, CEILING + 128], [x, CEILING + 98], [x - 92, CEILING], [x - 128, CEILING]].map(([a, b]): Point => [a!, b!]));
      polygon(ctx, [[x, CEILING + 128], [x, CEILING + 98], [x + 92, CEILING], [x + 128, CEILING]].map(([a, b]): Point => [a!, b!]));
    }
  }

  if (!['kitchen', 'bathroom', 'laundry', 'greenhouse', 'attic'].includes(room.theme)) {
    // Skirting board, behind everything.
    ctx.fillStyle = p.decor2;
    ctx.fillRect(x0, FLOOR - 24, x1 - x0 + 1, 24);
    ctx.fillStyle = p.decor;
    ctx.fillRect(x0, FLOOR - 28, x1 - x0 + 1, 5);
  }

  // Against the night, a room's own colours would look solid enough to hit.
  const sky = glassSky(p, dark);
  const faded = room.theme === 'greenhouse' && !dark ? { ...p, decor: blend(p.decor, sky, 0.5), decor2: blend(p.decor2, sky, 0.5) } : p;
  for (const { kind, x, drop } of backdrop(world, room, x0, x1)) {
    ctx.save();
    ctx.translate(0, drop);
    drawDecor(ctx, x, kind, faded, dark, scene);
    ctx.restore();
  }

  drawCeiling(ctx, room, p, dark, x0, x1, y0);
  drawFloor(ctx, room, p, x0, x1, y1);
  ctx.restore();
}

const glassFrame = (p: Palette, dark: boolean): string => (dark ? blend(p.decor2, '#ffffff', 0.08) : p.wall);

/** Pale, as it does no harm. Matching the floor made the pair look like a phone's own menu bars. */
function drawCeiling(ctx: Ctx, room: Room, p: Palette, dark: boolean, x0: number, x1: number, y0: number): void {
  const w = x1 - x0 + 1;
  if (room.theme === 'greenhouse') {
    // The roof is glass too, so there's only a beam to show how high a plane can go.
    ctx.fillStyle = glassFrame(p, dark);
    ctx.fillRect(x0, CEILING - 14, w, 16);
    return;
  }
  const timber = room.theme === 'attic';
  ctx.fillStyle = timber ? p.decor : p.decor2;
  ctx.fillRect(x0, y0, w, CEILING - y0);
  if (timber) return;
  // A moulding, with a tooth every so often.
  ctx.fillStyle = blend(p.decor2, p.decor, 0.5);
  ctx.fillRect(x0, CEILING - 5, w, 5);
  ctx.fillStyle = p.decor2;
  for (let i = Math.floor(x0 / 30); i * 30 < x1; i++) ctx.fillRect(i * 30, CEILING, 17, 8);
  ctx.fillStyle = p.decor;
  ctx.fillRect(x0, CEILING - 9, w, 4);
}

/** Bold, as touching it ends the run. What it's made of goes by with the room. */
function drawFloor(ctx: Ctx, room: Room, p: Palette, x0: number, x1: number, y1: number): void {
  const w = x1 - x0 + 1;
  const { theme } = room;
  const light = blend(p.floor, '#ffffff', 0.16);
  const deep = blend(p.floor, '#1b1b2f', 0.22);
  ctx.fillStyle = p.floor;
  ctx.fillRect(x0, FLOOR, w, y1 - FLOOR);
  const across = (spacing: number, each: (x: number, i: number) => void, shift = 0) => {
    for (let i = Math.floor((x0 - shift) / spacing) - 1; i * spacing + shift < x1; i++) each(i * spacing + shift, i);
  };
  if (theme === 'kitchen' || theme === 'bathroom' || theme === 'laundry') {
    // Tiles, seen from low down.
    ctx.fillStyle = light;
    for (let y = FLOOR, row = 0; y < y1; y += 22, row++) across(92, (x, i) => (i + row) % 2 === 0 && ctx.fillRect(x, y, 92, 22));
    ctx.fillStyle = deep;
    ctx.fillRect(x0, FLOOR, w, 3);
  } else if (theme === 'greenhouse') {
    // Earth, with pebbles in it and shoots coming up.
    ctx.fillStyle = light;
    for (let y = FLOOR + 10; y < y1; y += 17) across(47, (x, i) => circle(ctx, x + ((i * 29 + y) % 31), y + ((i * 13) % 7), 2.5 + (((i * 7) % 3) + 3) % 3), (y * 3) % 47);
    ctx.fillStyle = p.floor;
    across(64, (x, i) => {
      const at = x + ((i * 23) % 40);
      polygon(ctx, [[at - 5, FLOOR + 1], [at - 8, FLOOR - 9], [at, FLOOR - 3], [at + 7, FLOOR - 11], [at + 5, FLOOR + 1]]);
    });
  } else if (theme === 'bedroom' || theme === 'playroom') {
    // Deep carpet, with a tufted edge.
    across(15, (x) => circle(ctx, x, FLOOR + 2, 8.5));
    ctx.fillStyle = light;
    for (let y = FLOOR + 11; y < y1; y += 14) across(30, (x) => ctx.fillRect(x, y, 9, 4), (y % 28) - 11);
  } else if (theme === 'gym' || theme === 'office' || theme === 'workshop') {
    // Mats, butted together.
    ctx.fillStyle = light;
    ctx.fillRect(x0, FLOOR, w, 5);
    ctx.fillStyle = deep;
    across(210, (x) => ctx.fillRect(x, FLOOR, 5, y1 - FLOOR));
    for (let y = FLOOR + 12; y < y1; y += 13) across(35, (x) => ctx.fillRect(x, y, 5, 5), 15 + (y % 26));
  } else {
    // Floorboards.
    ctx.fillStyle = light;
    ctx.fillRect(x0, FLOOR, w, 4);
    ctx.fillStyle = deep;
    for (let y = FLOOR, row = 0; y < y1; y += 20, row++) {
      if (row > 0) ctx.fillRect(x0, y, w, 3);
      across(170, (x, i) => {
        ctx.fillRect(x, y + 4, 4, 16);
        // Nails either side of the join, and a bit of grain.
        for (const dx of [-9, 10]) ctx.fillRect(x + dx, y + 10, 4, 4);
        ctx.fillRect(x + 48 + ((i * 31) % 40), y + 11, 34, 3);
      }, (row % 2) * 85);
    }
  }
}

/** A hole in the skirting board, and someone in a hurry to get back to it. */
function drawMouse(ctx: Ctx, m: Mouse, p: Palette, now: number): void {
  ctx.fillStyle = blend(p.decor, '#1b1b2f', 0.45);
  box(ctx, m.x - 21, FLOOR - 38, 42, 38, [21, 21, 0, 0]);
  ctx.fill();
  const run = m.ranAt < 0 ? 0 : (now - m.ranAt) / 0.42;
  if (run >= 1) {
    // Safe inside, watching you go.
    ctx.fillStyle = '#ffffff';
    if (now - m.ranAt > 0.8) for (const dx of [-6, 6]) circle(ctx, m.x + dx, FLOOR - 17, 3.4);
    return;
  }
  ctx.save();
  ctx.translate(m.x - 118 * (1 - run), FLOOR);
  ctx.fillStyle = ctx.strokeStyle = blend(p.decor, '#5a5f78', 0.55);
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-18, -8);
  ctx.quadraticCurveTo(-36, -4, -42, -16 + Math.sin(now * (run > 0 ? 40 : 4)) * 5);
  ctx.stroke();
  // Sitting up over a crumb, until it isn't.
  const up = run > 0 ? 0 : 1;
  ctx.beginPath();
  ctx.ellipse(-3, -13 - up * 3, 18 - up * 4, 12 + up * 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const nibble = up * Math.sin(now * 17) * 1.2;
  circle(ctx, 11, -18 - up * 9 + nibble, 10);
  circle(ctx, 5, -28 - up * 9 + nibble, 7.5);
  ctx.fillStyle = p.decor2;
  circle(ctx, 5, -28 - up * 9 + nibble, 4);
  if (up) {
    ctx.fillStyle = '#ffd43b';
    polygon(ctx, [[17, -8], [32, -8], [32, -18]]);
  }
  ctx.fillStyle = '#1b1b2f';
  circle(ctx, 14, -20 - up * 9 + nibble, 2.2);
  circle(ctx, 21, -17 - up * 9 + nibble, 2.4);
  ctx.restore();
}

/** An empty picture frame, hung from a nail so that it can't be taken for a window. Leaves the paint set to p.decor. */
function drawFrame(ctx: Ctx, x: number, y: number, w: number, h: number, p: Palette): void {
  ctx.strokeStyle = p.decor;
  ctx.lineCap = 'butt';
  ctx.lineWidth = 4;
  line(ctx, [[x + w * 0.25, y + 2], [x + w / 2, y - 26], [x + w * 0.75, y + 2]]);
  ctx.fillStyle = p.decor;
  circle(ctx, x + w / 2, y - 26, 5);
  box(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = p.decor2;
  box(ctx, x + 9, y + 9, w - 18, h - 18, 3);
  ctx.fill();
  ctx.fillStyle = p.decor;
}

function drawDecor(ctx: Ctx, x: number, kind: number, p: Palette, dark: boolean, scene: Scene): void {
  const { time } = scene;
  ctx.fillStyle = p.decor;
  switch (kind) {
    case 0: // Painting of a sun and a hill.
      drawFrame(ctx, x, 165, 190, 215, p);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 15, 180, 160, 185);
      ctx.clip();
      circle(ctx, x + 125, 235, 32);
      circle(ctx, x + 50, 420, 105);
      ctx.restore();
      break;
    case 1: // Pictures.
      box(ctx, x, 170, 110, 140, 8);
      ctx.fill();
      box(ctx, x + 140, 210, 80, 80, 8);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      circle(ctx, x + 55, 240, 30);
      polygon(ctx, [[x + 155, 275], [x + 180, 228], [x + 205, 275]]);
      break;
    case 3: // Clock.
      circle(ctx, x + 80, 230, 62);
      ctx.strokeStyle = p.decor2;
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      line(ctx, [[x + 80, 192], [x + 80, 230], [x + 106, 246]]);
      break;
    case 5: // Shelf of paint tins.
      box(ctx, x, 300, 260, 14, 7);
      ctx.fill();
      for (const [cx, cw, ch] of [[18, 62, 74], [96, 48, 52], [160, 74, 96]] as const) {
        ctx.fillStyle = p.decor;
        box(ctx, x + cx, 300 - ch, cw, ch, 6);
        ctx.fill();
        ctx.fillStyle = p.decor2;
        ctx.fillRect(x + cx, 300 - ch * 0.68, cw, ch * 0.36);
      }
      break;
    case 8: // Pans on a rail.
      box(ctx, x, 150, 270, 10, 5);
      ctx.fill();
      for (const [px, r] of [[45, 40], [138, 30], [220, 36]] as const) {
        ctx.fillStyle = p.decor;
        ctx.fillRect(x + px - 5, 156, 10, 66);
        circle(ctx, x + px, 216 + r, r);
        ctx.fillStyle = p.decor2;
        circle(ctx, x + px, 216 + r, r * 0.68);
      }
      break;
    case 6: // Painting of the moon and stars.
      drawFrame(ctx, x + 5, 145, 200, 190, p);
      box(ctx, x + 20, 160, 170, 160, 3);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      circle(ctx, x + 105, 240, 46);
      ctx.fillStyle = p.decor;
      circle(ctx, x + 126, 226, 40);
      ctx.fillStyle = p.decor2;
      circle(ctx, x + 48, 205, 6);
      circle(ctx, x + 160, 290, 6);
      circle(ctx, x + 60, 295, 4);
      break;
    case 11: // Plates on a rack, and mugs hanging below.
      box(ctx, x, 262, 280, 12, 6);
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = p.decor;
        circle(ctx, x + 40 + i * 66, 230, 31);
        ctx.fillStyle = p.decor2;
        circle(ctx, x + 40 + i * 66, 230, 19);
        ctx.fillStyle = p.decor;
        box(ctx, x + 24 + i * 66, 292, 30, 32, [3, 3, 9, 9]);
        ctx.fill();
        ctx.fillRect(x + 37 + i * 66, 270, 4, 26);
      }
      break;
    case 12: // Utensils on a rail: ladle, spatula, whisk, spoon.
      box(ctx, x, 180, 230, 10, 5);
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(x + 30 + i * 54, 186, 8, 84);
        const cx = x + 34 + i * 54;
        if (i === 1) {
          box(ctx, cx - 17, 262, 34, 46, 6);
          ctx.fill();
          ctx.fillStyle = p.decor2;
          for (const slot of [-8, 0, 8]) ctx.fillRect(cx + slot - 2, 272, 4, 26);
          ctx.fillStyle = p.decor;
        } else {
          ctx.beginPath();
          ctx.ellipse(cx, 288, i === 2 ? 15 : 20, i === 0 ? 18 : 28, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    case 13: // Towels on a rail.
      box(ctx, x, 210, 240, 10, 5);
      ctx.fill();
      for (const [tx, tw, th] of [[24, 84, 150], [130, 70, 110]] as const) {
        ctx.fillStyle = p.decor;
        box(ctx, x + tx, 206, tw, th, [6, 6, 3, 3]);
        ctx.fill();
        ctx.fillStyle = p.decor2;
        ctx.fillRect(x + tx, 206 + th - 34, tw, 8);
        ctx.fillRect(x + tx, 206 + th - 20, tw, 8);
      }
      break;
    case 14: // Porthole with a little boat.
      circle(ctx, x + 100, 240, 96);
      ctx.fillStyle = p.decor2;
      circle(ctx, x + 100, 240, 78);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x + 100, 240, 78, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = p.decor;
      ctx.fillRect(x, 268, 200, 60);
      polygon(ctx, [[x + 66, 250], [x + 134, 250], [x + 120, 272], [x + 80, 272]]);
      polygon(ctx, [[x + 98, 188], [x + 98, 244], [x + 68, 244]]);
      polygon(ctx, [[x + 104, 200], [x + 104, 244], [x + 126, 244]]);
      ctx.restore();
      break;
    case 15: // Whiteboard with a rising chart.
      box(ctx, x, 150, 290, 190, 10);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      box(ctx, x + 11, 161, 268, 168, 5);
      ctx.fill();
      ctx.fillStyle = p.decor;
      for (let i = 0; i < 4; i++) ctx.fillRect(x + 32 + i * 30, 300 - i * 24, 20, 14 + i * 24);
      ctx.strokeStyle = p.decor;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      line(ctx, [[x + 178, 200], [x + 252, 200]]);
      line(ctx, [[x + 178, 226], [x + 232, 226]]);
      circle(ctx, x + 216, 280, 26);
      break;
    case 16: { // Shelves of books, almost to the ceiling.
      const [top, width] = [196, 410];
      box(ctx, x, top, width, FLOOR - top, [12, 12, 0, 0]);
      ctx.fill();
      ctx.fillStyle = p.wall;
      const row = 80;
      for (const side of [0, 1]) {
        for (let y = top + 16; y + row <= FLOOR; y += row) ctx.fillRect(x + 12 + side * 198, y, 188, row - 12);
      }
      // One colour at a time is much quicker.
      for (const shade of [0, 1]) {
        ctx.fillStyle = shade === 0 ? p.decor : p.decor2;
        for (const side of [0, 1]) {
          for (let y = top + 16, r = 0; y + row <= FLOOR; y += row, r++) {
            for (let i = 0; i < 11; i++) {
              const pick = (i * 7 + r * 5 + side * 3) % 10;
              // Gaps here and there.
              if (pick % 2 !== shade || pick === 9) continue;
              const h = 40 + ((i * 5 + r * 3 + side) % 4) * 6;
              ctx.fillRect(x + 16 + side * 198 + i * 16.5, y + row - 12 - h, 14, h);
            }
          }
        }
      }
      break;
    }
    case 17: { // A lit fireplace, with somebody's portrait over it.
      const middle = x + 200;
      box(ctx, middle - 118, 376, 236, FLOOR - 376, [6, 6, 0, 0]);
      ctx.fill();
      box(ctx, middle - 140, 364, 280, 24, 6);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      for (let r = 0; r < 4; r++) {
        for (const side of [-1, 1]) {
          box(ctx, middle + side * 95 - 17 + (r % 2) * 4, 404 + r * 66, 30, 44, 4);
          ctx.fill();
        }
      }
      ctx.fillStyle = blend(p.decor, dark ? '#080a1c' : '#5a3a3a', dark ? 0.6 : 0.3);
      box(ctx, middle - 70, 464, 140, FLOOR - 464, [70, 70, 0, 0]);
      ctx.fill();
      // Pale by day, so it doesn't look like something to dodge.
      const layers = [['#ff7b00', 1, 40], ['#ffb703', 0.72, 28], ['#fff3bf', 0.42, 16]] as const;
      if (dark) drawGlow(ctx, middle, 590, 230, '#ff9f43');
      for (const [color, tall, wide] of layers) {
        const h = (118 + Math.sin(time * 7 + wide) * 9 + Math.sin(time * 11.3) * 6) * tall;
        const tip = middle + Math.sin(time * 5 + wide) * 9;
        const base = FLOOR - 22;
        ctx.fillStyle = dark ? blend(color, p.wall, 0.15) : blend(color, p.decor2, 0.52);
        ctx.beginPath();
        ctx.moveTo(middle - wide * 0.8, base);
        ctx.bezierCurveTo(middle - wide * 1.6, base - h * 0.5, tip - wide * 0.3, base - h * 0.6, tip, base - h);
        ctx.bezierCurveTo(tip + wide * 0.3, base - h * 0.6, middle + wide * 1.6, base - h * 0.5, middle + wide * 0.8, base);
        ctx.fill();
      }
      ctx.strokeStyle = p.decor;
      ctx.lineWidth = 15;
      ctx.lineCap = 'round';
      line(ctx, [[middle - 46, FLOOR - 11], [middle + 42, FLOOR - 22]]);
      line(ctx, [[middle - 42, FLOOR - 22], [middle + 46, FLOOR - 11]]);
      // The frog's great-grandfather.
      ctx.translate(0, 50);
      ctx.fillStyle = p.decor;
      box(ctx, middle - 66, 118, 132, 164, 8);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      box(ctx, middle - 54, 130, 108, 140, 4);
      ctx.fill();
      ctx.fillStyle = p.decor;
      ctx.save();
      ctx.beginPath();
      ctx.rect(middle - 54, 130, 108, 140);
      ctx.clip();
      ctx.beginPath();
      ctx.ellipse(middle, 278, 44, 48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(middle, 214, 34, 25, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const side of [-1, 1]) circle(ctx, middle + side * 17, 191, 15);
      ctx.fillRect(middle - 21, 144, 42, 32);
      ctx.fillRect(middle - 32, 170, 64, 7);
      ctx.fillStyle = p.decor2;
      for (const side of [-1, 1]) circle(ctx, middle + side * 17, 191, 7);
      ctx.strokeStyle = p.decor2;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(middle, 208, 17, 0.4, Math.PI - 0.4);
      ctx.stroke();
      circle(ctx, middle, 252, 5);
      ctx.restore();
      ctx.translate(0, -50);
      break;
    }
    case 9: // Dumbbells on a rack.
      for (const y of [230, 310]) {
        ctx.fillStyle = p.decor;
        box(ctx, x, y, 260, 12, 6);
        ctx.fill();
        for (const dx of [20, 104, 188]) {
          ctx.fillStyle = p.decor;
          ctx.fillRect(x + dx + 8, y - 26, 38, 9);
          ctx.fillStyle = p.decor2;
          for (const end of [0, 38]) {
            box(ctx, x + dx + end, y - 42, 16, 40, 5);
            ctx.fill();
          }
        }
      }
      break;
    case 10: // Mirror.
      box(ctx, x, 130, 300, 330, 14);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      box(ctx, x + 12, 142, 276, 306, 6);
      ctx.fill();
      ctx.fillStyle = p.wall;
      polygon(ctx, [[x + 60, 420], [x + 190, 170], [x + 222, 170], [x + 92, 420]]);
      polygon(ctx, [[x + 112, 420], [x + 242, 170], [x + 254, 170], [x + 124, 420]]);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 12, 142, 276, 306);
      ctx.clip();
      drawReflection(ctx, scene, x + 12, 142, 276, 306);
      ctx.restore();
      break;
    case 7: { // Gears.
      for (const [gx, gy, gr] of [[80, 250, 56], [172, 316, 38]] as const) {
        ctx.fillStyle = p.decor;
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          circle(ctx, x + gx + Math.cos(a) * gr, gy + Math.sin(a) * gr, gr * 0.22);
        }
        circle(ctx, x + gx, gy, gr);
        ctx.fillStyle = p.decor2;
        circle(ctx, x + gx, gy, gr * 0.35);
      }
      break;
    }
    default:
      if (kind >= 18) return drawRoomDecor(ctx, x, kind, p, dark, time);
      // Arch.
      ctx.beginPath();
      ctx.arc(x + 100, 440, 100, Math.PI, 0);
      ctx.lineTo(x + 200, FLOOR);
      ctx.lineTo(x, FLOOR);
      ctx.fill();
  }
}

/** An even-looking but patternless 0 to 1 for each i. */
const scatter = (i: number) => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;

const RISING = { left: 0.35, right: 0.35, top: 0.4, bottom: 0.08 };

/** A tall window with a storm outside, and curtains that show the wind. */
function drawWindow(ctx: Ctx, s: Storm, p: Palette, worldTime: number, time: number, dark: boolean, wake: Wake, left: number, right: number): void {
  const power = gustPower(s, worldTime);
  const warning = gustWarning(s, worldTime);
  const x = s.x + WINDOW_INSET;
  const w = s.w - WINDOW_INSET * 2;
  const top = CEILING + 34;
  const bottom = FLOOR - 26;
  const direction = Math.sign(s.push);
  const flash = lightningSeen(s, worldTime, left, right);

  ctx.save();
  if (flash > 0) {
    // Its light spills onto the wall, strongest by the glass.
    const reach = w / 2 + 330;
    ctx.save();
    ctx.translate(x + w / 2, (top + bottom) / 2);
    ctx.scale(1, 0.8);
    const spill = ctx.createRadialGradient(0, 0, w * 0.3, 0, 0, reach);
    spill.addColorStop(0, FLASH);
    spill.addColorStop(1, `${FLASH}00`);
    ctx.fillStyle = spill;
    ctx.globalAlpha = flash * (dark ? 0.42 : 0.5);
    ctx.beginPath();
    ctx.rect(-reach, (CEILING - (top + bottom) / 2) / 0.8, reach * 2, (FLOOR - CEILING) / 0.8);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = p.decor2;
  box(ctx, x - 14, top - 14, w + 28, bottom - top + 28, 12);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, top, w, bottom - top);
  ctx.clip();
  const sky = blend(p.decor, '#3a4a78', 0.72);
  ctx.fillStyle = blend(sky, FLASH, flash * 0.45);
  ctx.fillRect(x, top, w, bottom - top);
  // Clouds, then the street.
  ctx.fillStyle = blend(sky, '#1d2647', 0.3);
  for (let cx = 40, i = 0; cx < w + 40; cx += 93, i++) circle(ctx, x + cx + Math.sin(time * 0.3 + cx) * 10, top + (i % 2 ? 13 : 32), i % 2 ? 72 : 64);
  drawBolt(ctx, x + 40 + ((Math.floor(worldTime / s.period + s.phase) * 97) % (w - 100)), top + 60, flash);
  drawView(ctx, x, x + w, bottom, left, sky, flash, direction * power * 14 + Math.sin(time * 9) * (2 + power * 5));
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.4;
  // It falls the way it slants, and wraps round so that every window is filled from edge to edge.
  const fall = bottom - top + 40;
  for (let i = 0; i < w / 13; i++) {
    const u = (time * 1.7 + i * 0.381) % 1;
    const rx = x - 12 + ((scatter(i) * (w + 12) + u * fall * RAIN_SLANT) % (w + 12));
    const ry = top - 40 + u * fall;
    line(ctx, [[rx, ry], [rx + direction * 32 * RAIN_SLANT, ry + 32]]);
  }
  ctx.restore();
  // Glazing bars.
  ctx.fillStyle = p.decor2;
  const panes = Math.max(1, Math.round(w / 170));
  for (let i = 1; i < panes; i++) ctx.fillRect(x + (w * i) / panes - 5, top, 10, bottom - top);
  ctx.fillRect(x, top + (bottom - top) * 0.38, w, 9);

  if (s.rain && power > 0) {
    // Each drop comes in somewhere within the window frame, then blows on a little way, behind the curtains.
    ctx.strokeStyle = '#4f9be8';
    ctx.lineWidth = 4;
    const drops = Math.round(12 + s.w / 14);
    for (let i = 0; i < drops; i++) {
      const u = (time * 2.6 + i * 0.381) % 1;
      const rx = x + scatter(i) * w + direction * u * 170 * RAIN_SLANT;
      const ry = CEILING + 40 + scatter(i * 7) * (FLOOR - CEILING - 250) + u * 170;
      ctx.globalAlpha = 0.9 * power * Math.sin(u * Math.PI);
      line(ctx, [[rx, ry], [rx + direction * 26 * RAIN_SLANT, ry + 26]]);
    }
    ctx.globalAlpha = 1;
  }

  // Curtains stir as a warning, then stream out with the gust.
  const cloth = blend(blend(p.decor2, '#ffffff', dark ? 0.12 : 0.5), FLASH, flash * 0.4);
  const fold = p.decor2;
  for (const edge of [x - 26, x + w - 44]) {
    const flutter = Math.sin(time * 15 + edge) * (warning * 9 + power * 13) + wake(edge + 35, 400) * 34;
    const blow = direction * power * 120 + flutter;
    const lift = power * 60;
    for (const [from, to, color] of [[0, 70, cloth], [18, 28, fold], [46, 56, fold]] as const) {
      const hem = bottom + 20 - lift;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(edge + from, top - 16);
      ctx.bezierCurveTo(edge + from, top + 180, edge + from + blow * 0.35 - flutter, hem - 160, edge + from + blow, hem);
      ctx.lineTo(edge + to + blow, hem + flutter * 0.6);
      ctx.bezierCurveTo(edge + to + blow * 0.35 - flutter, hem - 160, edge + to, top + 180, edge + to, top - 16);
      ctx.fill();
    }
  }
  ctx.fillStyle = p.decor;
  box(ctx, x - 40, top - 24, w + 80, 10, 5);
  ctx.fill();
  ctx.restore();
}

/** How far rain blows sideways as it falls, as in the garden. */
const RAIN_SLANT = 0.36;

/** Wind coming in through the window. */
function drawGust(ctx: Ctx, s: Storm, power: number, time: number, dark: boolean): void {
  if (power === 0) return;
  const direction = Math.sign(s.push);
  const height = FLOOR - CEILING;
  const from = s.x + WINDOW_INSET;
  const reach = s.w - WINDOW_INSET;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ffffff';
  if (!dark) softAir(ctx, [from, CEILING, reach, height], 0.16 * power, { left: 0.3, right: 0.3, top: 0.12, bottom: 0.12 });
  ctx.lineWidth = 5;
  for (let i = 0; i < 12; i++) {
    const u = (time * 1.5 + i * 0.381) % 1;
    const y = CEILING + 40 + ((i * 0.7549) % 1) * (height - 90) - s.up * u * 0.6;
    const x = from + (direction > 0 ? u : 1 - u) * (reach - 80);
    ctx.globalAlpha = 0.85 * power * (dark ? DARK_AIR : 1) * Math.sin(u * Math.PI);
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) ctx.lineTo(x + k * 10, y + Math.sin(k * 0.5 + i) * 7);
    ctx.stroke();
  }
  ctx.restore();
}

/** Flat rings of light, for things that glow in the dark. */
/** Puffs drifting up and away from a kettle. */
function drawSteam(ctx: Ctx, f: Fan, time: number, dark: boolean): void {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  if (!dark) softAir(ctx, [f.x, f.y, f.w, f.h], 0.15, { left: 0.3, right: 0.3, top: 0.35, bottom: 0.25 });
  for (let i = 0; i < 9; i++) {
    const u = (time * 0.45 + i * 0.381) % 1;
    const drift = 0.1 + u * (0.25 + (i % 3) * 0.28);
    ctx.globalAlpha = 0.6 * (dark ? DARK_AIR : 1) * Math.sin(u * Math.PI);
    circle(ctx, f.x + drift * f.w, f.y + (1 - u) * f.h, 8 + u * 22);
  }
  ctx.restore();
}

function drawToast(ctx: Ctx, t: Toaster, worldTime: number, dark: boolean): void {
  for (const pose of toastPoses(t, worldTime)) {
    if (t.kind === 'paper') {
      if (dark) drawGlow(ctx, pose.x, pose.y, 40, '#ffffff');
      ctx.save();
      ctx.translate(pose.x, pose.y);
      ctx.rotate(pose.angle);
      ctx.fillStyle = '#26324a';
      box(ctx, -18, -23, 36, 46, 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      box(ctx, -15.5, -20.5, 31, 41, 2);
      ctx.fill();
      ctx.fillStyle = '#9aa7bf';
      for (const y of [-12, -4, 4, 12]) ctx.fillRect(-9, y, y === 12 ? 11 : 18, 3);
      ctx.restore();
      continue;
    }
    if (t.kind === 'sock') {
      ctx.save();
      ctx.translate(pose.x, pose.y);
      ctx.rotate(pose.angle);
      drawSock(ctx, dark ? '#8e98d8' : pose.x < t.x ? '#ef476f' : '#ffc300');
      ctx.restore();
      continue;
    }
    if (dark) drawGlow(ctx, pose.x, pose.y, 44, '#ffb347');
    ctx.save();
    ctx.translate(pose.x, pose.y);
    ctx.rotate(pose.angle);
    ctx.fillStyle = '#8a4b20';
    box(ctx, -19, -20, 38, 40, [14, 14, 6, 6]);
    ctx.fill();
    ctx.fillStyle = '#f0b768';
    box(ctx, -13, -14, 26, 29, [9, 9, 3, 3]);
    ctx.fill();
    ctx.restore();
  }
}

/** A light that blinks faster as paper is about to shoot out. */
function drawPrinterLight(ctx: Ctx, t: Toaster, worldTime: number): void {
  const heat = toasterHeat(t, worldTime);
  const on = heat > 0 && Math.sin(heat * heat * 40) > 0;
  ctx.fillStyle = on ? '#ff4d4d' : '#5ad17a';
  circle(ctx, t.x + 44, t.y + 16, 5);
  if (on) drawGlow(ctx, t.x + 44, t.y + 16, 34, '#ff4d4d');
  if (heat > 0) {
    // The next sheet creeps out.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(t.x - 16, t.y - 16 * heat, 32, 16 * heat);
  }
}

/** Who's been digging the socks out. It goes behind the basket, with its paws and its own sock in front. */
function drawSockPup(ctx: Ctx, t: Toaster, p: Palette, worldTime: number, dark: boolean): void {
  const pup = sockPup(t, worldTime);
  if (pup === 0) return;
  const sock = toastPoses(t, worldTime)[0];
  ctx.save();
  ctx.translate(t.x, pupY(t, pup));
  // Its ears fly up as it drops back down.
  const flap = Math.min(1, 0.12 + Math.abs(Math.sin(worldTime * 9)) * 0.16 + (1 - pup) * 0.9);
  drawPupHead(ctx, p, dark, sock ? [(sock.x - t.x) / 40, (sock.y - t.y + 90) / 90] : [0, 0], flap);
  ctx.restore();
}

function drawSockPupPaws(ctx: Ctx, t: Toaster, p: Palette, worldTime: number, dark: boolean): void {
  const pup = sockPup(t, worldTime);
  if (pup < 0.5) return;
  // One it's keeping, swinging from its mouth.
  ctx.save();
  ctx.translate(t.x, pupY(t, pup) + 17);
  ctx.rotate(Math.sin(worldTime * 8) * 0.16);
  ctx.scale(0.78, 0.78);
  ctx.translate(5, 16);
  drawSock(ctx, dark ? '#8e98d8' : '#3a86ff');
  ctx.restore();
  for (const side of [-1, 1]) {
    ctx.fillStyle = p.solid;
    box(ctx, t.x + side * 40 - 12, t.y - 9, 24, 22, 10);
    ctx.fill();
    ctx.fillStyle = furIn(DOG.cream, dark);
    box(ctx, t.x + side * 40 - 8.5, t.y - 5.5, 17, 15, 7);
    ctx.fill();
  }
}

/** The slots glow as the toast is about to pop. */
function drawToasterGlow(ctx: Ctx, t: Toaster, worldTime: number): void {
  if (t.kind === 'paper') return drawPrinterLight(ctx, t, worldTime);
  const heat = toasterHeat(t, worldTime);
  if (heat === 0) return;
  if (t.kind === 'sock') {
    // The washing wriggles first.
    ctx.fillStyle = '#ef476f';
    ctx.strokeStyle = '#26324a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    const lump = t.x + Math.sin(worldTime * 34) * 7 * heat;
    ctx.moveTo(lump - 24, t.y + 1);
    ctx.ellipse(lump, t.y + 2 - heat * 10, 24, 16, 0, Math.PI, 0);
    ctx.lineTo(lump + 24, t.y + 1);
    ctx.stroke();
    ctx.fill();
    return;
  }
  const rattle = Math.sin(worldTime * 70) * 2 * heat;
  ctx.save();
  ctx.fillStyle = '#ff6b35';
  ctx.globalAlpha = heat;
  box(ctx, t.x - 29 + rattle, t.y - 4, 58, 8, 4);
  ctx.fill();
  ctx.restore();
  drawGlow(ctx, t.x, t.y, 30 + heat * 40, '#ff6b35');
}

function drawStove(ctx: Ctx, s: Stove, p: Palette, worldTime: number, time: number, dark: boolean): void {
  const height = flameHeight(s, worldTime);
  const heat = sizzle(s, worldTime);
  ctx.save();
  ctx.lineCap = 'round';
  if (height > 0) {
    drawGlow(ctx, s.x, s.y - height * 0.45, dark ? 260 : 150, '#ffb703');
    const layers = [['#e63946', 1, 36], ['#ff7b00', 0.76, 26], ['#ffd60a', 0.48, 15]] as const;
    for (const [color, tall, wide] of layers) {
      const tip = s.x + Math.sin(time * 17 + wide) * 9;
      const top = s.y - height * tall;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(s.x - wide * 0.7, s.y);
      ctx.bezierCurveTo(s.x - wide * 1.5, s.y - height * tall * 0.45, tip - wide * 0.5, top + height * 0.25, tip, top);
      ctx.bezierCurveTo(tip + wide * 0.5, top + height * 0.25, s.x + wide * 1.5, s.y - height * tall * 0.45, s.x + wide * 0.7, s.y);
      ctx.fill();
    }
  }
  const rising = stoveHeat(s, worldTime);
  if (rising > 0) {
    ctx.fillStyle = '#ffffff';
    if (!dark) softAir(ctx, [s.x - STOVE_DRAFT / 2, CEILING + 70, STOVE_DRAFT, s.y - CEILING - 70], 0.22 * rising, RISING);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    for (let i = 0; i < 5; i++) {
      const u = (time * 0.7 + i * 0.381) % 1;
      const y = s.y - 20 - u * (s.y - 310);
      ctx.globalAlpha = 0.75 * rising * (dark ? DARK_AIR : 1) * Math.sin(u * Math.PI);
      ctx.beginPath();
      for (let k = 0; k <= 6; k++) {
        const yy = y - k * 10;
        ctx.lineTo(s.x + (i - 2) * 30 + Math.sin(yy * 0.045 + i) * 9, yy);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // Little flames and spits of oil warn of the next burst.
  if (heat > 0) {
    ctx.fillStyle = '#ff7b00';
    for (let i = -2; i <= 2; i++) {
      const h = (12 + 22 * heat) * (0.6 + 0.4 * Math.sin(time * 26 + i * 2));
      polygon(ctx, [[s.x + i * 15 - 7, s.y], [s.x + i * 15, s.y - h], [s.x + i * 15 + 7, s.y]]);
    }
  }
  ctx.fillStyle = p.solid;
  box(ctx, s.x - 48, s.y - 2, 96, 18, [3, 3, 9, 9]);
  ctx.fill();
  box(ctx, s.x + 40, s.y + 1, 58, 8, 4);
  ctx.fill();
  ctx.restore();
}

// None close to a wall colour, so people always stand out.
/** What the painter has done so far. */
function drawFreshPaint(ctx: Ctx, a: Performer, p: Palette): void {
  ctx.fillStyle = blend(p.wall, p.accent, 0.3);
  for (const [i, drop] of [[0, 0], [1, 14], [2, 4]] as const) {
    box(ctx, a.x - 50 + i * 94, 160, 100, 98 + drop, 7);
    ctx.fill();
  }
}

function drawPerformer(ctx: Ctx, a: Performer, p: Palette, dark: boolean, plane: Watched, worldTime: number): void {
  if (a.kind === 'bench' || a.kind === 'chinups' || a.kind === 'runner') {
    drawAthlete(ctx, a, p, dark, plane, worldTime);
    return;
  }
  const startledAt = worldTime - a.startledAt < GASP_SECONDS ? a.startledAt : -1;
  const white = dark ? '#aab4dd' : '#ffffff';
  /** Clothes and skin for the arms, which are drawn apart from the body. */
  const arm = (look: number, from: Point, to: Point, bend: number) => {
    const { shirt, skin } = features(look);
    const sleeve = dark ? blend(shirt, '#0a0d22', 0.84) : shirt;
    drawArm(ctx, from, to, bend, 0, p.solid, sleeve, skinIn(skin, dark));
  };
  /** A child standing at x, with both hands given in world units. */
  const child = (x: number, feet: number, look: number, hands: [Point, Point], walk = 0) => {
    const y = FLOOR - 167;
    const local = ([hx, hy]: Point): Point => [x + (hx - x) / CHILD, FLOOR + (hy - feet) / CHILD];
    ctx.save();
    ctx.translate(x, feet);
    ctx.scale(CHILD, CHILD);
    ctx.translate(-x, -FLOOR);
    drawPersonBody(ctx, figure({ x, y, look, startledAt, walk }), dark, plane, worldTime, 9);
    arm(look, [x - 27, y - 47], local(hands[0]), -12);
    arm(look, [x + 27, y - 47], local(hands[1]), 12);
    ctx.restore();
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (a.kind) {
    case 'jumper': {
      const { u, y } = performerPose(a, worldTime);
      // Arms fly up on the way.
      const handY = y - 100 - u * 95;
      child(a.x, y, a.look, [[a.x - 34 - u * 8, handY], [a.x + 34 + u * 8, handY]], 1);
      break;
    }
    case 'pillows': {
      const pillow = pillowPose(a);
      for (const side of [-1, 1] as const) {
        const { x, feet } = pillowChild(a, side);
        const near = Math.max(0, 1 - Math.abs(pillow.x - x) / 110);
        // Hands go to the pillow as it comes and goes, and otherwise wait for it.
        const hand = (dy: number): Point => [
          x - side * 34 + (pillow.x - x + side * 34) * near,
          feet - 105 + dy + (pillow.y - feet + 105) * near,
        ];
        const hands: [Point, Point] = [hand(side * 9), hand(-side * 9)];
        child(x, feet, (a.look + (side + 1) * 56) % LOOKS, hands);
      }
      if (dark) drawGlow(ctx, pillow.x, pillow.y, 44, '#ffffff');
      ctx.translate(pillow.x, pillow.y);
      ctx.rotate(pillow.angle);
      const r = PILLOW_RADIUS;
      ctx.beginPath();
      ctx.moveTo(-r - 8, -r + 1);
      ctx.quadraticCurveTo(0, -r + 5, r + 8, -r + 1);
      ctx.quadraticCurveTo(r + 1, 0, r + 8, r - 1);
      ctx.quadraticCurveTo(0, r - 5, -r - 8, r - 1);
      ctx.quadraticCurveTo(-r - 1, 0, -r - 8, -r + 1);
      ctx.closePath();
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = white;
      ctx.fill();
      ctx.fillStyle = p.accent;
      for (const x of [-15, 0, 15]) circle(ctx, x, 0, 4);
      break;
    }
    case 'painter': {
      const { u, y } = performerPose(a, worldTime);
      const gripX = a.x - 48;
      const gripY = a.y - 40 - u * 34;
      // Pale, like anything else you can fly through.
      ctx.strokeStyle = p.decor2;
      ctx.lineWidth = 8;
      line(ctx, [[gripX, gripY + 74], [gripX, y + 34], [a.x, y + 22], [a.x, y]]);
      drawPersonBody(ctx, figure({ x: a.x, y: a.y, look: a.look, startledAt }), dark, plane, worldTime);
      arm(a.look, [a.x + 27, a.y - 47], [gripX + 4, gripY + 40], 6);
      arm(a.look, [a.x - 27, a.y - 47], [gripX, gripY], -14);
      ctx.fillStyle = p.solid;
      box(ctx, a.x - 55, y - 15, 110, 30, 11);
      ctx.fill();
      ctx.fillStyle = p.accent;
      box(ctx, a.x - 48, y - 10, 96, 20, 8);
      ctx.fill();
      // A pot of the same paint.
      ctx.fillStyle = p.decor2;
      box(ctx, a.x + 74, FLOOR - 34, 40, 34, [3, 3, 6, 6]);
      ctx.fill();
      ctx.fillStyle = p.accent;
      box(ctx, a.x + 72, FLOOR - 38, 44, 10, 5);
      ctx.fill();
      break;
    }
    case 'dryer': {
      const { x, y, aim } = dryerPose(a, worldTime);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-aim);
      // The gust, fanning out from the nozzle and past their head.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      for (let i = 0; i < 9; i++) {
        const v = (worldTime * 1.5 + i * 0.381) % 1;
        const lane = ((i * 4) % 9) / 4 - 1;
        ctx.globalAlpha = 0.9 * (dark ? DARK_AIR : 1) * Math.sin(v * Math.PI);
        ctx.beginPath();
        for (let k = 0; k <= 7; k++) {
          const along = 26 + v * (DRYER_REACH - 90) + k * 9;
          ctx.lineTo(lane * (12 + along * 0.22) + Math.sin(along * 0.06 + i) * 5, -along);
        }
        ctx.stroke();
      }
      if (!dark) softSpray(ctx, 0, -14, [16, 36 + DRYER_REACH * 0.27, DRYER_REACH + 10], 0.36);
      ctx.restore();
      // Their hair streams out behind them.
      ctx.fillStyle = hairIn(features(a.look).hair, dark);
      for (let i = 0; i < 4; i++) {
        const up = a.y - 120 + i * 11;
        const tip = Math.sin(worldTime * 17 + i * 1.7) * 6 - 8 * Math.cos(aim);
        polygon(ctx, [[a.x - 14, up - 9], [a.x - 42, up - 8 + tip * 0.3], [a.x - 64 + i * 3, up + tip], [a.x - 42, up + 6 + tip * 0.3], [a.x - 14, up + 9]]);
      }
      drawPersonBody(ctx, figure({ x: a.x, y: a.y, look: a.look, startledAt }), dark, plane, worldTime);
      arm(a.look, [a.x - 27, a.y - 47], [a.x - 40, a.y + 48], -14);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-aim);
      ctx.fillStyle = p.solid;
      box(ctx, -42, -8, 42, 16, 7);
      ctx.fill();
      ctx.fillStyle = p.accent;
      circle(ctx, 0, 0, 19);
      box(ctx, -13, -28, 26, 30, 5);
      ctx.fill();
      ctx.fillStyle = p.solid;
      box(ctx, -16, -31, 32, 8, 4);
      ctx.fill();
      ctx.restore();
      arm(a.look, [a.x + 27, a.y - 47], [x - Math.cos(aim) * 31, y + Math.sin(aim) * 31], 22);
      break;
    }
    case 'bookcat': {
      const book = catBookPose(a, worldTime);
      // Next in line, stacked behind the cat.
      const colors = [p.accent, p.bright, p.accent, p.bright];
      const turn = Math.floor(worldTime / a.period + a.phase);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = p.solid;
        box(ctx, a.x + 34 + (i % 2) * 5, a.y - 17 * (i + 1), 68, 17, 4);
        ctx.fill();
        ctx.fillStyle = colors[i]!;
        box(ctx, a.x + 36.5 + (i % 2) * 5, a.y - 17 * (i + 1) + 2.5, 63, 12, 3);
        ctx.fill();
        ctx.fillStyle = dark ? '#3a4270' : '#fff8e6';
        ctx.fillRect(a.x + 90 + (i % 2) * 5, a.y - 17 * (i + 1) + 5, 10, 7);
      }
      const color = colors[Math.abs(turn) % 2]!;
      if (book.landed > 0) {
        ctx.save();
        ctx.globalAlpha = book.landed;
        drawFlyingBook(ctx, { x: a.x - 142, y: FLOOR - 9, angle: 0 }, colors[Math.abs(turn - 1) % 2]!, dark);
        ctx.restore();
      }
      if (book.f > 0 && book.f < 1) drawFlyingBook(ctx, book, color, dark);
      else if (book.f === 0) {
        ctx.save();
        ctx.globalAlpha = book.there;
        ctx.translate(book.x, book.y);
        // Tips as it reaches the edge.
        ctx.rotate(-0.3 * Math.max(0, book.push - 0.8) * 5);
        ctx.fillStyle = '#26324a';
        box(ctx, -23, -9, 46, 18, 4);
        ctx.fill();
        ctx.fillStyle = color;
        box(ctx, -20.5, -6.5, 41, 13, 3);
        ctx.fill();
        ctx.restore();
      }
      const annoyed = startledAt >= 0 && worldTime - startledAt < 2.2;
      drawCat(ctx, { x: a.x - 6, y: a.y, jump: 0, t: -1 }, p, worldTime, worldTime, annoyed ? { x: 0, y: 140 } : null, [(plane.x - a.x) / 150, (plane.y - a.y + 60) / 150], plane.down !== undefined);
      // The paw doing the pushing.
      ctx.strokeStyle = p.cat;
      ctx.lineWidth = 12;
      const paw = book.f > 0 ? Math.max(0, 1 - book.f * 3) : 1;
      line(ctx, [[a.x - 22, a.y - 30], [a.x - 30 + (book.x + 30 - a.x + 30) * paw, a.y - 14]]);
      break;
    }
    case 'cuckoo': {
      const { y, out, warning } = cuckooPose(a, worldTime);
      const shake = warning > 0 ? Math.sin(worldTime * 60) * 3 * warning : 0;
      if (warning > 0) {
        // The hatch rattles as it's about to go.
        ctx.fillStyle = p.accent;
        box(ctx, a.x - 24 + shake, a.y - 5 - warning * 7, 48, 9, 4);
        ctx.fill();
      }
      if (out <= 0) break;
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 5;
      ctx.beginPath();
      const length = a.y + 10 - y;
      for (let i = 0; i <= 30; i++) ctx.lineTo(a.x + Math.sin((i / 30) * Math.PI * 9) * 11, a.y + 10 - (length * i) / 30);
      ctx.stroke();
      if (dark) drawGlow(ctx, a.x, y, 46, p.bright);
      // Facing whoever is coming.
      for (const [color, grow] of [['#26324a', 3.5], [p.bright, 0]] as const) {
        ctx.fillStyle = color;
        circle(ctx, a.x, y - 3, 17 + grow);
        ctx.beginPath();
        ctx.ellipse(a.x + 5, y + 9, 21 + grow, 14 + grow, 0, 0, Math.PI * 2);
        ctx.fill();
        polygon(ctx, [[a.x + 18, y - 2 - grow], [a.x + 36 + grow, y - 10 - grow], [a.x + 34 + grow, y + 8 + grow], [a.x + 18, y + 14 + grow]]);
      }
      const open = out > 0.9 ? 7 : 2;
      ctx.fillStyle = '#ff7b00';
      ctx.strokeStyle = '#26324a';
      ctx.lineWidth = 3;
      for (const side of [-1, 1]) {
        const beak: Point[] = [[a.x - 14, y - 2 + side * 2], [a.x - 33, y - 2 + side * open], [a.x - 14, y - 2 + side * 9]];
        outline(ctx, beak);
        polygon(ctx, beak);
      }
      ctx.fillStyle = '#ffffff';
      circle(ctx, a.x - 5, y - 9, 6);
      ctx.fillStyle = '#1b1b2f';
      circle(ctx, a.x - 7, y - 9, 3);
      break;
    }
    case 'tosser': {
      const ball = ballPose(a, worldTime);
      drawPersonBody(ctx, figure({ x: a.x, y: a.y, standing: false, look: a.look, startledAt }), dark, plane, worldTime);
      arm(a.look, [a.x + 27, a.y - 47], [a.x + 34, a.y - 2], 14);
      // Picks one up, aims, throws, and leaves the hand up to admire it.
      const raised = ball.f > 0 ? Math.max(0, 1 - Math.max(0, ball.f - 0.45) * 3) : ball.windup;
      const hand: Point = [a.x - 38 - raised * 14, a.y - 6 - raised * 92];
      arm(a.look, [a.x - 27, a.y - 47], hand, -14);
      const paper = (x: number, y: number, turn: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(turn);
        const r = BALL_RADIUS;
        const lumps: Point[] = [[-r, -4], [-5, -r], [7, -r + 2], [r, -2], [r - 5, r - 4], [-2, r], [-r + 3, 7]];
        ctx.strokeStyle = '#26324a';
        ctx.lineWidth = 4;
        outline(ctx, lumps);
        ctx.fillStyle = '#ffffff';
        polygon(ctx, lumps);
        ctx.fillStyle = '#c3cee0';
        polygon(ctx, [[-5, -r], [2, 0], [-r + 3, 7], [-r, -4]]);
        ctx.restore();
      };
      // Not every throw has gone in.
      for (const x of [-TOSS - 62, -TOSS + 52, -TOSS + 88]) paper(a.x + x, FLOOR - BALL_RADIUS, x);
      if (ball.f === 0) {
        ctx.globalAlpha = Math.min(1, ball.windup * 4);
        paper(hand[0], hand[1] - 12, 0);
        ctx.globalAlpha = 1;
      } else if (ball.f < 1) {
        if (dark) drawGlow(ctx, ball.x, ball.y, 34, '#ffffff');
        paper(ball.x, ball.y, -ball.f * 9);
      }
      break;
    }
  }
  ctx.restore();
}

function drawAthlete(ctx: Ctx, a: Performer, p: Palette, dark: boolean, plane: Watched, worldTime: number): void {
  const shade = (color: string) => (dark ? blend(color, '#0a0d22', 0.84) : color);
  const look = features(a.look);
  const blink = blinking(a.look, worldTime);
  const skin = skinIn(look.skin, dark);
  const face = skinIn(look.skin, dark);
  const hair = hairIn(look.hair, dark);
  const shirt = shade(look.shirt);
  const shorts = shade(TROUSERS[a.look % 4]!);
  const shoe = shade('#1f2233');
  const { u, y } = performerPose(a, worldTime);
  const fright = (worldTime - a.startledAt) / GASP_SECONDS;
  const startled = fright >= 0 && fright < 1;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (a.kind === 'runner') {
    // The treadmill, then a runner who gets nowhere.
    ctx.fillStyle = p.solid;
    box(ctx, a.x - 118, FLOOR - 26, 236, 22, 10);
    ctx.fill();
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 13;
    line(ctx, [[a.x + 96, FLOOR - 20], [a.x + 88, FLOOR - 146]]);
    ctx.fillStyle = p.accent;
    box(ctx, a.x + 66, FLOOR - 166, 46, 26, 7);
    ctx.fill();
    ctx.fillStyle = p.decor2;
    for (let i = 0; i < 7; i++) {
      const along = (((i * 32 - worldTime * 260) % 224) + 224) % 224;
      ctx.fillRect(a.x - 112 + along, FLOOR - 18, 10, 6);
    }
    const lift = FLOOR - 167 - a.y;
    ctx.translate(0, -lift);
    const person = figure({ x: a.x, y: a.y + lift, walk: 1, look: a.look, startledAt: startled ? a.startledAt : -1 });
    drawPersonBody(ctx, person, dark, plane, worldTime, 12);
    const pump = Math.sin(worldTime * 12) * 22;
    for (const side of [-1, 1]) {
      const hand: Point = [a.x + side * 34 + 6, person.y - 6 + side * pump];
      drawArm(ctx, [a.x + side * 27, person.y - 47], hand, side * 16, 0, p.solid, shirt, skin);
    }
  } else if (a.kind === 'chinups') {
    // Legs tucked back, with the soles showing.
    for (const side of [-1, 1]) {
      const kick = Math.sin(worldTime * 5 + side) * 3;
      ctx.strokeStyle = face;
      ctx.lineWidth = 18;
      line(ctx, [[a.x + side * 14, y + 88], [a.x + side * 14 + kick, y + TUCKED - 20]]);
      ctx.strokeStyle = shorts;
      ctx.lineWidth = 25;
      line(ctx, [[a.x + side * 13, y + 62], [a.x + side * 14, y + 92]]);
      ctx.fillStyle = shoe;
      box(ctx, a.x + side * 14 - 13 + kick, y + TUCKED - 24, 26, 24, 9);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(a.x, y);
    ctx.fillStyle = shorts;
    box(ctx, -31, 38, 62, 36, [0, 0, 12, 12]);
    ctx.fill();
    ctx.fillStyle = hair;
    if (look.style === 0) {
      box(ctx, -38, -121, 76, 74, [34, 34, 14, 14]);
      ctx.fill();
    }
    ctx.fillStyle = shirt;
    box(ctx, -33, -62, 66, 112, [26, 26, 8, 8]);
    ctx.fill();
    ctx.fillStyle = face;
    box(ctx, -10, -74, 20, 20, 6);
    ctx.fill();
    drawHead(ctx, -95, face, hair, false, {
      gaze: Math.atan2(plane.y - (y - 95), plane.x - a.x),
      mouth: startled ? 'gasp' : u > 0.8 ? 'smile' : 'frown',
      ...crashFace(plane, a.x, y - 95, a.look),
      blink,
    });
    if (startled) drawSurprise(ctx, -95, fright, dark);
    ctx.restore();
    // The bar goes in front, so their chin comes up over it.
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 11;
    line(ctx, [[a.x - 60, CEILING], [a.x - 60, a.y], [a.x + 60, a.y], [a.x + 60, CEILING]]);
    for (const side of [-1, 1]) {
      drawArm(ctx, [a.x + side * 27, y - 47], [a.x + side * 46, a.y], side * (6 + u * 26), 0, p.solid, shirt, skin);
    }
  } else {
    // A pale rack stands behind; the bench and everything on it is solid.
    ctx.strokeStyle = p.decor;
    ctx.lineWidth = 12;
    line(ctx, [[a.x + 34, FLOOR - 6], [a.x + 34, a.y - 96], [a.x + 20, a.y - 104]]);
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 12;
    line(ctx, [[a.x - 62, a.y + 14], [a.x - 62, FLOOR - 6]]);
    line(ctx, [[a.x + 72, a.y + 14], [a.x + 72, FLOOR - 6]]);
    ctx.fillStyle = p.solid;
    box(ctx, a.x - 92, a.y, 194, 18, 8);
    ctx.fill();
    // Lying back, knees bent, feet on the floor.
    ctx.strokeStyle = face;
    ctx.lineWidth = 19;
    line(ctx, [[a.x - 124, a.y - 14], [a.x - 120, FLOOR - 18]]);
    ctx.fillStyle = shoe;
    box(ctx, a.x - 142, FLOOR - 16, 36, 15, [9, 6, 3, 3]);
    ctx.fill();
    ctx.strokeStyle = shorts;
    ctx.lineWidth = 27;
    line(ctx, [[a.x - 74, a.y - 16], [a.x - 122, a.y - 18]]);
    ctx.fillStyle = shirt;
    box(ctx, a.x - 82, a.y - 38, 128, 38, [12, 20, 12, 12]);
    ctx.fill();
    ctx.save();
    ctx.translate(a.x + 72, a.y - 27);
    ctx.rotate(Math.PI / 2);
    ctx.scale(0.86, 0.86);
    const seen = crashFace(plane, a.x + 72, a.y - 27, a.look);
    const push = Math.cos((worldTime / a.period + a.phase) * Math.PI * 2 - Math.PI / 2) > 0;
    drawHead(ctx, 0, face, hair, look.style === 1, {
      mouth: startled ? 'gasp' : push ? 'frown' : 'smile',
      ...seen,
      // They're lying down, so everything's a quarter turn round.
      gaze: seen ? seen.gaze - Math.PI / 2 : Math.PI,
      blink,
    });
    if (startled) drawSurprise(ctx, 0, fright, dark);
    ctx.restore();
    // The bar is end-on, so its plates are what you see.
    drawArm(ctx, [a.x + 22, a.y - 20], [a.x, y], 16 * (1 - u), 0, p.solid, shirt, skin);
    for (const [r, color] of [[PLATE_RADIUS, p.solid], [PLATE_RADIUS - 8, p.accent], [18, p.solid], [7, p.decor2]] as const) {
      ctx.fillStyle = color;
      circle(ctx, a.x, y, r);
    }
  }
  ctx.restore();
}

function drawPullCord(ctx: Ctx, c: PullCord, p: Palette, worldTime: number, time: number, dark: boolean): void {
  const since = worldTime - c.pulledAt;
  const kick = since < 1.2 ? Math.sin(since * 14) * 26 * (1 - since / 1.2) : Math.sin(time * 1.7 + c.x) * 3;
  ctx.save();
  ctx.strokeStyle = dark ? '#ffffff' : p.solid;
  ctx.lineWidth = 4;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(c.x, c.top);
  ctx.quadraticCurveTo(c.x, (c.top + c.bottom) / 2, c.x + kick, c.bottom - 8);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = p.bright;
  circle(ctx, c.x + kick, c.bottom - 4, 12);
  ctx.fillStyle = '#ffffff';
  circle(ctx, c.x + kick, c.bottom - 4, 6);
  if (dark) drawGlow(ctx, c.x + kick, c.bottom - 4, 34, '#ffffff');
  ctx.restore();
}

function drawVent(ctx: Ctx, v: Vent, p: Palette, time: number, dark: boolean): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ffffff';
  const count = Math.round(v.w / 34);
  const travel = FLOOR - CEILING - 40;
  for (let i = 0; i < count; i++) {
    const x = v.x + ((i + 0.5) * v.w) / count;
    const u = (time * 0.55 + i * 0.381) % 1;
    // Rushes out of the grille, then slows as it rises.
    const y = FLOOR - 10 - u * (1.4 - 0.4 * u) * travel;
    ctx.globalAlpha = 0.75 * (dark ? DARK_AIR : 1) * Math.sin(u * Math.PI);
    ctx.lineWidth = dark ? 4 : 5;
    ctx.beginPath();
    for (let k = 0; k <= 10; k++) {
      const yy = y + k * 11;
      if (yy > FLOOR - 4) break;
      const xx = x + Math.sin(yy * 0.028 + i) * 9;
      if (k === 0) ctx.moveTo(xx, yy);
      else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
  }
  if (!dark) softAir(ctx, [v.x, CEILING, v.w, FLOOR - CEILING], 0.2, RISING);
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.solid;
  box(ctx, v.x, FLOOR - 4, v.w, 14, 6);
  ctx.fill();
  ctx.fillStyle = dark ? '#7d88c9' : '#ffffff';
  for (let x = v.x + 14; x < v.x + v.w - 14; x += 18) ctx.fillRect(x, FLOOR, 9, 5);
  ctx.restore();
}

/** Streaks of moving air from a fan. */
function drawAir(ctx: Ctx, f: Fan, power: number, time: number, dark: boolean): void {
  if (power === 0) return;
  ctx.save();
  ctx.fillStyle = '#ffffff';
  const sideways = f.push > 0 ? { left: 0.2, right: 0.6 } : { left: 0.6, right: 0.2 };
  const fade = f.up < 0 ? { left: 0.35, right: 0.35, top: 0.1, bottom: 0.55 } : { ...sideways, top: 0.45, bottom: 0.45 };
  if (!dark) softAir(ctx, [f.x, f.y, f.w, f.h], 0.2 * power, fade);
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  const down = f.up < 0;
  const count = down ? 7 : 6;
  for (let i = 0; i < count; i++) {
    const t = (time * (down ? 0.9 : 1.1) + i * 0.381) % 1;
    // Quickest near the blades.
    const u = t * (1.3 - 0.3 * t);
    const across = (i + 0.5) / count;
    ctx.globalAlpha = 0.8 * power * (dark ? DARK_AIR : 1) * Math.sin(t * Math.PI);
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) {
      const along = k * 9;
      const wave = Math.sin(along * 0.05 + i) * 7;
      if (down) ctx.lineTo(f.x + across * f.w + wave, f.y + u * (f.h - 72) + along);
      else {
        const travel = (f.push > 0 ? u : 1 - u) * (f.w - 72);
        ctx.lineTo(f.x + travel + along, f.y + across * f.h + wave);
      }
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawVacuum(ctx: Ctx, v: Vacuum, p: Palette, worldTime: number, time: number, dark: boolean): void {
  const x = vacuumX(v, worldTime);
  const forward = vacuumX(v, worldTime + 0.05) >= x ? 1 : -1;
  ctx.save();
  // Its draft, fading out towards the top.
  const top = 200;
  ctx.fillStyle = '#ffffff';
  if (!dark) softAir(ctx, [x - VACUUM_DRAFT / 2, top - 30, VACUUM_DRAFT, FLOOR - top + 30], 0.2, RISING);
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  for (let i = 0; i < 5; i++) {
    const u = (time * 0.9 + i * 0.381) % 1;
    const y = FLOOR - 30 - u * (FLOOR - 100 - top);
    ctx.globalAlpha = 0.85 * (dark ? DARK_AIR : 1) * Math.sin(u * Math.PI);
    ctx.beginPath();
    for (let k = 0; k <= 6; k++) {
      const yy = y - k * 10;
      ctx.lineTo(x + (i - 2) * 28 + Math.sin(yy * 0.03 + i) * 8, yy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.solid;
  box(ctx, x - VACUUM_WIDTH / 2, FLOOR - VACUUM_HEIGHT, VACUUM_WIDTH, VACUUM_HEIGHT - 3, [13, 13, 5, 5]);
  ctx.fill();
  ctx.fillStyle = p.accent;
  ctx.fillRect(x - VACUUM_WIDTH / 2, FLOOR - 11, VACUUM_WIDTH, 4);
  ctx.fillStyle = Math.sin(time * 8) > 0 ? p.bright : '#ffffff';
  circle(ctx, x + forward * 30, FLOOR - 17, 4);
  ctx.restore();
}

/** Dust knocked out of the furniture by a landing. */
function drawDust(ctx: Ctx, b: Bed, worldTime: number): void {
  const u = (worldTime - b.hitAt) / 0.75;
  if (u >= 1 || b.kind === 'ball') return;
  const top = Math.min(FLOOR, bedTop(b, b.hitX));
  const out = 1 - (1 - u) ** 3;
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.75 * (1 - u);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (1.04 + (i / 8) * 0.92);
    const reach = out * (46 + ((i * 37) % 40));
    circle(ctx, b.hitX + Math.cos(a) * reach * 1.5, top + Math.sin(a) * reach * 0.8, (7 + ((i * 5) % 8)) * (0.5 + out * 0.7));
  }
  ctx.restore();
}

function drawBed(ctx: Ctx, b: Bed, p: Palette, worldTime: number, dark: boolean, landed: number): void {
  drawDust(ctx, b, worldTime);
  const since = Math.min(worldTime - b.hitAt, landed);
  const squash = bedGive(since);
  const y = b.y + squash;
  const middle = b.x + b.w / 2;
  if (b.kind === 'ball') {
    const r = b.w / 2;
    ctx.save();
    ctx.translate(middle, FLOOR);
    ctx.scale(1 + squash / 260, 1 - squash / 130);
    ctx.fillStyle = p.accent;
    circle(ctx, 0, -r, r);
    // Ribs around it, and a shine.
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.45;
    for (const rx of [0.94, 0.68, 0.3]) {
      ctx.beginPath();
      ctx.ellipse(0, -r, r * rx, r - 2, Math.PI / 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = dark ? 0.15 : 0.7;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-r * 0.42, -r * 1.5, 17, 9, -0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (b.kind === 'chair') {
    // A swivel chair: a fat cushion on a star base with castors.
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    line(ctx, [[middle, b.y + 40], [middle, FLOOR - 22]]);
    ctx.lineWidth = 9;
    line(ctx, [[middle - 46, FLOOR - 13], [middle, FLOOR - 25], [middle + 46, FLOOR - 13]]);
    ctx.fillStyle = p.solid;
    for (const x of [-46, 0, 46]) circle(ctx, middle + x, FLOOR - 7, 7);
    box(ctx, b.x + 14, b.y + 38, b.w - 28, 12, 6);
    ctx.fill();
    ctx.fillStyle = p.accent;
    box(ctx, b.x - squash / 3, y, b.w + (squash * 2) / 3, b.y + 44 - y, 22);
    ctx.fill();
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.4;
    line(ctx, [[b.x + 16, b.y + 30 + squash * 0.3], [b.x + b.w - 16, b.y + 30 + squash * 0.3]]);
    ctx.globalAlpha = 1;
    return;
  }
  if (b.kind === 'tub') {
    // A rubber duck bobs in the foam.
    ctx.save();
    ctx.translate(b.x + b.w * 0.72, y + 6 + Math.sin(worldTime * 2.2) * 3 - squash);
    ctx.rotate(Math.sin(worldTime * 1.7) * 0.09);
    ctx.fillStyle = dark ? blend('#ffd43b', '#0a0d22', 0.6) : '#ffd43b';
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -14, 24, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    circle(ctx, -13, -33, 13);
    ctx.fillStyle = '#ff7b00';
    polygon(ctx, [[-24, -37], [-37, -31], [-24, -28]]);
    ctx.fillStyle = '#1b1b2f';
    circle(ctx, -16, -36, 2.6);
    ctx.restore();
    // Foam heaped along the top, then the tub on its feet.
    ctx.fillStyle = dark ? p.decor2 : '#ffffff';
    box(ctx, b.x + 4, y, b.w - 8, 50, [24, 24, 0, 0]);
    ctx.fill();
    for (let i = 0; i < 9; i++) {
      circle(ctx, b.x + 28 + (i * (b.w - 56)) / 8, y + 13 + Math.sin(i * 2.4 + worldTime * 1.3) * 2, 14 + ((i * 5) % 7));
    }
    ctx.fillStyle = p.solid;
    for (const foot of [b.x + 48, b.x + b.w - 48]) circle(ctx, foot, FLOOR - 10, 10);
    ctx.fillStyle = p.accent;
    box(ctx, b.x + 6, b.y + 34, b.w - 12, FLOOR - 12 - b.y - 34, [4, 4, 34, 34]);
    ctx.fill();
    ctx.fillStyle = p.solid;
    box(ctx, b.x, b.y + 28, b.w, 13, 7);
    ctx.fill();
    return;
  }
  if (b.kind === 'lilypad') {
    // On a springy stalk, with a turned-up rim and a flower.
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 16;
    ctx.lineCap = 'butt';
    line(ctx, [[middle, y + 20], [middle, FLOOR]]);
    ctx.fillStyle = p.solid;
    box(ctx, b.x, y, b.w, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#4cb963';
    box(ctx, b.x + 5, y + 5, b.w - 10, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#7ed67f';
    box(ctx, b.x + 12, y + 5, b.w - 24, 6, 3);
    ctx.fill();
    for (const [dx, h] of [[-15, 15], [15, 15], [-8, 22], [8, 22], [0, 25]] as const) {
      ctx.fillStyle = dx === 0 ? '#ffd6e6' : '#f783ac';
      polygon(ctx, [[b.x + b.w - 34, y + 5], [b.x + b.w - 34 + dx - 6, y - h * 0.55], [b.x + b.w - 34 + dx, y - h], [b.x + b.w - 34 + dx + 6, y - h * 0.55]]);
    }
    return;
  }
  if (b.kind === 'trampoline') {
    // A net skirt, padded rim, and a mat that dips. Rain has pooled on it.
    ctx.fillStyle = p.solid;
    for (const x of [b.x + 14, middle - 6, b.x + b.w - 26]) ctx.fillRect(x, b.y + 14, 12, FLOOR - b.y - 14);
    ctx.fillStyle = blend(p.solid, p.decor2, 0.35);
    ctx.fillRect(b.x + 26, b.y + 20, b.w - 52, FLOOR - b.y - 34);
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 3;
    ctx.lineCap = 'butt';
    for (let x = b.x + 42; x < b.x + b.w - 30; x += 16) line(ctx, [[x, b.y + 20], [x, FLOOR - 14]]);
    if (squash > 0) {
      ctx.fillStyle = p.solid;
      ctx.beginPath();
      ctx.ellipse(middle, b.y + 16, b.w * 0.36, squash * 2, 0, 0, Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = p.solid;
    box(ctx, b.x, b.y, b.w, 24, 9);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffb703' : '#2ec4b6';
      ctx.fillRect(b.x + 6 + (i * (b.w - 12)) / 6, b.y + 6, (b.w - 12) / 6, 12);
    }
    ctx.fillStyle = '#8ec5ff';
    if (since < 0.9) {
      for (let i = 0; i < 12; i++) {
        const side = (i - 5.5) / 5.5;
        ctx.globalAlpha = 1 - since / 0.9;
        circle(ctx, b.hitX + side * since * 230, b.y - (1 - Math.abs(side) * 0.5) * 420 * since + 620 * since * since, 5 + (i % 3) * 2);
      }
      ctx.globalAlpha = 1;
    }
    return;
  }
  if (b.kind === 'drum') {
    // Shell, hoops and pegs, all squashed by a hit.
    ctx.save();
    ctx.translate(0, FLOOR);
    ctx.scale(1, (FLOOR - y) / (FLOOR - b.y));
    ctx.translate(0, -FLOOR);
    ctx.fillStyle = p.solid;
    box(ctx, b.x, b.y, b.w, FLOOR - b.y, 8);
    ctx.fill();
    ctx.fillStyle = p.accent;
    ctx.fillRect(b.x + 7, b.y + 17, b.w - 14, FLOOR - b.y - 30);
    ctx.strokeStyle = p.decor2;
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    line(ctx, Array.from({ length: 9 }, (_, i): Point => [b.x + 11 + (i * (b.w - 22)) / 8, i % 2 ? b.y + 24 : FLOOR - 20]));
    ctx.fillStyle = dark ? p.decor2 : '#fff8e6';
    box(ctx, b.x + 4, b.y + 3, b.w - 8, 11, 5);
    ctx.fill();
    ctx.restore();
    if (squash !== 0) {
      // It rings.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.globalAlpha = Math.max(0, 1 - since / 0.6);
      for (const side of [-1, 1]) {
        for (const r of [16, 32]) {
          ctx.beginPath();
          ctx.arc(middle + side * (b.w / 2 + 4 + since * 40), b.y + 10, r, side < 0 ? 2.5 : -0.65, side < 0 ? 3.8 : 0.65);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    return;
  }
  if (b.kind === 'beanbag' || b.kind === 'pouf' || b.kind === 'toadstool') {
    ctx.save();
    ctx.translate(0, FLOOR);
    ctx.scale(1, (FLOOR - y) / (FLOOR - b.y));
    ctx.translate(0, -FLOOR);
    ctx.fillStyle = p.accent;
    if (b.kind === 'toadstool') {
      // A fat stalk under a spotted cap.
      const rim = FLOOR - 46;
      ctx.fillStyle = dark ? p.decor2 : '#fff3df';
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(middle - 30, rim - 8);
      ctx.quadraticCurveTo(middle - 24, FLOOR - 20, middle - 40, FLOOR);
      ctx.lineTo(middle + 40, FLOOR);
      ctx.quadraticCurveTo(middle + 24, FLOOR - 20, middle + 30, rim - 8);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(b.x + 1, rim);
      for (let i = 1; i < 40; i++) {
        const x = middle - (b.w / 2) * Math.cos((i / 40) * Math.PI);
        ctx.lineTo(x, Math.min(rim, bedTop(b, x)));
      }
      ctx.lineTo(b.x + b.w - 1, rim);
      ctx.quadraticCurveTo(middle, rim + 20, b.x + 1, rim);
      ctx.fillStyle = dark ? p.accent : '#e63946';
      ctx.fill();
      ctx.stroke();
      ctx.clip();
      ctx.fillStyle = dark ? p.decor2 : '#ffffff';
      for (const [dx, dy, r] of [[-58, 42, 13], [-20, 20, 16], [26, 46, 12], [54, 24, 13], [-24, 62, 9], [76, 58, 11]] as const) {
        circle(ctx, middle + dx, b.y + dy, r);
      }
      ctx.restore();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(b.x + 16, FLOOR);
    ctx.quadraticCurveTo(b.x, FLOOR, b.x + 0.5, bedTop(b, b.x + 0.5));
    for (let i = 1; i < 40; i++) {
      // Closer together near the edges, where it's steepest.
      const x = middle - (b.w / 2) * Math.cos((i / 40) * Math.PI);
      ctx.lineTo(x, bedTop(b, x));
    }
    ctx.lineTo(b.x + b.w - 0.5, bedTop(b, b.x + b.w - 0.5));
    ctx.quadraticCurveTo(b.x + b.w, FLOOR, b.x + b.w - 16, FLOOR);
    ctx.fill();
    ctx.strokeStyle = p.solid;
    ctx.fillStyle = p.solid;
    ctx.lineCap = 'round';
    if (b.kind === 'beanbag') {
      // Chunky stripes right across, as wide as it is at each height, and a loop to carry it by.
      const height = FLOOR - b.y;
      const reach = (up: number) => (b.w / 2) * (1 - (up / height) ** 2.6) ** (1 / 2.6);
      ctx.fillStyle = dark ? p.decor2 : '#fff8e6';
      for (const top of [0.86, 0.5]) {
        const ups = [0, 1, 2, 3, 4].map((i) => height * (top - i * 0.045));
        polygon(ctx, [
          ...ups.map((up): Point => [middle - reach(up), FLOOR - up]),
          ...[...ups].reverse().map((up): Point => [middle + reach(up), FLOOR - up]),
        ]);
      }
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(middle, b.y + 1, 10, Math.PI, 0);
      ctx.stroke();
    } else {
      // Polka dots, like the quilts, with a dimple where it's buttoned.
      ctx.save();
      ctx.clip();
      ctx.fillStyle = p.decor2;
      for (let row = 0; row < 3; row++) {
        for (let k = -4; k <= 4; k++) circle(ctx, middle + (k + (row % 2) / 2) * 34, b.y + 16 + row * 25, 6);
      }
      ctx.restore();
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(middle - 24, b.y + 2);
      ctx.quadraticCurveTo(middle, b.y + 14, middle + 24, b.y + 2);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  ctx.fillStyle = p.solid;
  ctx.fillRect(b.x + 14, FLOOR - 16, 14, 16);
  ctx.fillRect(b.x + b.w - 28, FLOOR - 16, 14, 16);
  if (b.kind === 'bed') {
    box(ctx, b.x, FLOOR - 40, b.w, 28, 8);
    ctx.fill();
    ctx.fillStyle = dark ? p.decor2 : '#ffffff';
    box(ctx, b.x + 4, y, b.w - 8, FLOOR - 36 - y, 16);
    ctx.fill();
    // Quilt, leaving the pillow end white.
    ctx.fillStyle = p.accent;
    box(ctx, b.x + 4, y, b.w - 90, FLOOR - 28 - y, [16, 4, 4, 4]);
    ctx.fill();
    ctx.fillStyle = p.bright;
    for (let x = b.x + 34; x < b.x + b.w - 110; x += 44) circle(ctx, x, y + 26, 7);
  } else {
    // Matches bedTop.
    const round = b.kind === 'armchair' ? 36 : 28;
    box(ctx, b.x, y, b.w, FLOOR - 12 - y, [round, round, 14, 14]);
    ctx.fill();
    ctx.fillStyle = p.accent;
    const seats = b.kind === 'armchair' ? 1 : 3;
    const cushion = (b.w - 32 - (seats - 1) * 4) / seats;
    for (let i = 0; i < seats; i++) {
      const left = i === 0 ? 24 : 12;
      const right = i === seats - 1 ? 24 : 12;
      box(ctx, b.x + 16 + i * (cushion + 4), y + 7, cushion, 58, [left, right, 12, 12]);
      ctx.fill();
    }
  }
}

function drawSwing(ctx: Ctx, s: Swing, p: Palette, worldTime: number, dark: boolean): void {
  const pose = swingPose(s, worldTime);
  ctx.lineCap = 'butt';
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 6;
  line(ctx, [[s.x, CEILING], [pose.x, pose.y]]);
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(-pose.angle);
  if (s.kind === 'bag') {
    const { half, radius } = BAG;
    // Straps, the bag, then bands of tape.
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 5;
    line(ctx, [[-radius + 8, -half + 6], [0, -half - 26], [radius - 8, -half + 6]]);
    ctx.fillStyle = p.accent;
    box(ctx, -radius, -half, radius * 2, half * 2, [14, 14, 20, 20]);
    ctx.fill();
    ctx.fillStyle = p.solid;
    ctx.fillRect(-radius, -half + 20, radius * 2, 9);
    ctx.fillRect(-radius, half - 36, radius * 2, 9);
    ctx.restore();
    return;
  }
  const r = SWING_RADIUS;
  if (!dark) {
    drawGlow(ctx, 0, r - 10, 85, '#fff3bf');
    ctx.fillStyle = '#fff3bf';
    circle(ctx, 0, r - 18, 17);
  }
  // A dome shade with a rim.
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.arc(0, r - 20, r + 3, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = p.solid;
  box(ctx, -r - 7, r - 24, r * 2 + 14, 10, 5);
  ctx.fill();
  box(ctx, -11, -r + 10, 22, 16, 5);
  ctx.fill();
  ctx.restore();
}

function drawBird(ctx: Ctx, b: Bird, p: Palette, worldTime: number, time: number): void {
  const pose = birdPose(b, worldTime);
  // The perch is a pale ring: background, not an obstacle.
  ctx.strokeStyle = p.decor;
  ctx.lineWidth = 6;
  line(ctx, [[b.x, CEILING], [b.x, b.y - 48]]);
  ctx.beginPath();
  ctx.arc(b.x, b.y - 14, 34, 0, Math.PI * 2);
  ctx.stroke();

  const fleeing = pose.phase === 'flee';
  if (fleeing) {
    // A few feathers left behind.
    const t = worldTime - b.fledAt;
    ctx.fillStyle = p.accent;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t / 1.8);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      const fx = b.x + (i - 1.5) * 20 + Math.sin(t * 4 + i * 2) * 12;
      ctx.ellipse(fx, b.y + t * (45 + i * 14), 9, 3.5, Math.sin(t * 4 + i) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.save();
  ctx.translate(pose.x, pose.y);
  // It faces the way it's going, and it's no longer a threat.
  if (fleeing) {
    ctx.scale(-0.9, 0.9);
    ctx.rotate(0.3);
  }
  ctx.lineJoin = 'round';
  const flying = pose.phase === 'fly' || fleeing;
  const flap = pose.phase === 'perch' ? 0.25 : Math.sin(time * (flying ? 22 : 34));
  ctx.fillStyle = p.solid;
  polygon(ctx, [[12, -4], [40, -13], [37, 5]]);
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.ellipse(0, 0, 23, 16, flying ? 0 : -0.25, 0, Math.PI * 2);
  ctx.fill();
  circle(ctx, -15, -9, 12);
  ctx.fillStyle = p.solid;
  polygon(ctx, [[-25, -13], [-40, -7], [-25, -3]]);
  if (pose.phase === 'perch') {
    ctx.beginPath();
    ctx.ellipse(7, 1, 15, 8, 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else {
    polygon(ctx, [[-8, -3], [16, -3], [15, -3 - flap * 36]]);
  }
  ctx.fillStyle = '#ffffff';
  circle(ctx, -18, -12, 4.5);
  ctx.fillStyle = '#1b1b2f';
  circle(ctx, -19, -12, 2.2);
  ctx.restore();
}

/** Something to watch: 0 pong, 1 a bouncing frog, 2 a tiny flight, 3 fish, 4 typing, 5 a chart. */
function drawScreen(ctx: Ctx, x: number, y: number, w: number, h: number, show: number, time: number): void {
  /** Bounces between 0 and 1. */
  const pingpong = (t: number) => Math.abs(((t % 2) + 2) % 2 - 1);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);
  ctx.fillStyle = ['#1b1b3a', '#231942', '#7bdff2', '#0077b6', '#1e2a38', '#fdf6e3'][show]!;
  ctx.fillRect(0, 0, w, h);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (show) {
    case 0: {
      const bx = 14 + pingpong(time * 0.9) * (w - 28);
      const by = 8 + pingpong(time * 0.67 + 0.3) * (h - 16);
      ctx.fillStyle = '#5c5c8a';
      for (let k = 4; k < h; k += 14) ctx.fillRect(w / 2 - 1.5, k, 3, 7);
      ctx.fillStyle = '#ffffff';
      // Each bat only hurries once the ball is coming its way.
      const follow = (near: number) => h / 2 + (by - h / 2) * (0.45 + 0.55 * near) - 13;
      ctx.fillRect(6, Math.max(0, Math.min(h - 26, follow(1 - bx / w))), 5, 26);
      ctx.fillRect(w - 11, Math.max(0, Math.min(h - 26, follow(bx / w))), 5, 26);
      circle(ctx, bx, by, 4.5);
      break;
    }
    case 1: {
      const fx = 24 + pingpong(time * 0.37) * (w - 48);
      const fy = 26 + pingpong(time * 0.53) * (h - 44);
      ctx.fillStyle = ['#5fd068', '#ffd166', '#ff6b9d', '#6cc4f5'][Math.floor(time * 0.37) % 4]!;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 20, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const side of [-10, 10]) circle(ctx, fx + side, fy - 12, 8);
      ctx.fillStyle = '#ffffff';
      for (const side of [-10, 10]) circle(ctx, fx + side, fy - 13, 5);
      ctx.fillStyle = '#1b1b2f';
      for (const side of [-10, 10]) circle(ctx, fx + side + 1, fy - 13, 2.5);
      break;
    }
    case 2: {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 3; i++) {
        const cx = w + 30 - ((time * 26 + i * 90) % (w + 60));
        circle(ctx, cx, 20 + i * 13, 9);
        circle(ctx, cx + 11, 22 + i * 13, 7);
      }
      ctx.fillStyle = '#5fd068';
      for (let i = 0; i < 4; i++) circle(ctx, w + 50 - ((time * 60 + i * 80) % (w + 100)), h + 26, 48);
      const py = h * 0.45 + Math.sin(time * 1.8) * h * 0.2;
      ctx.translate(w * 0.4, py);
      ctx.rotate(Math.cos(time * 1.8) * 0.4);
      ctx.fillStyle = '#ffffff';
      polygon(ctx, [[18, 0], [-15, -10], [-8, 1]]);
      ctx.fillStyle = '#a9b8d0';
      polygon(ctx, [[18, 0], [-8, 1], [-12, 9]]);
      break;
    }
    case 3: {
      ctx.fillStyle = '#e9c46a';
      ctx.fillRect(0, h - 10, w, 10);
      ctx.strokeStyle = '#2a9d8f';
      ctx.lineWidth = 5;
      for (const wx of [0.12, 0.2, 0.86]) {
        const bend = Math.sin(time * 1.6 + wx * 9) * 6;
        ctx.beginPath();
        ctx.moveTo(w * wx, h - 6);
        ctx.quadraticCurveTo(w * wx - bend, h - 28, w * wx + bend, h - 50);
        ctx.stroke();
      }
      const fish = [['#ff7b00', 34, 0.3, 11], ['#ffd166', 24, 0.55, 8], ['#ff6b9d', 42, 0.72, 9]] as const;
      for (const [color, speed, depth, r] of fish) {
        const fx = w + 24 - ((time * speed + depth * 200) % (w + 48));
        const fy = h * depth + Math.sin(time * 2 + speed) * 4;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(fx, fy, r * 1.5, r, 0, 0, Math.PI * 2);
        ctx.fill();
        polygon(ctx, [[fx + r, fy], [fx + r * 2.4, fy - r * 0.8], [fx + r * 2.4, fy + r * 0.8]]);
        ctx.fillStyle = '#1b1b2f';
        circle(ctx, fx - r * 0.8, fy - 2, 2);
      }
      break;
    }
    case 4: {
      const colors = ['#ff6b9d', '#ffd166', '#6cc4f5', '#5fd068'];
      const typed = time * 9;
      const lineLength = 13;
      const rows = Math.floor(h / 12) - 1;
      const current = Math.floor(typed / lineLength);
      for (let row = 0; row <= rows; row++) {
        const n = current - rows + row;
        if (n < 0) continue;
        const full = 5 + ((n * 7) % 8);
        const shown = n === current ? Math.min(full, typed % lineLength) : full;
        const indent = ((n * 3) % 4) * 9;
        ctx.fillStyle = colors[((n % 4) + 4) % 4]!;
        box(ctx, 9 + indent, 7 + row * 12, Math.max(4, shown * 6.5), 5, 2.5);
        ctx.fill();
      }
      break;
    }
    default: {
      ctx.strokeStyle = '#d8cfb8';
      ctx.lineWidth = 2;
      for (let k = 1; k < 4; k++) line(ctx, [[8, (h * k) / 4], [w - 8, (h * k) / 4]]);
      ctx.strokeStyle = '#ef476f';
      ctx.lineWidth = 5;
      const points: Point[] = [];
      const u = Math.min(1, (time % 5) / 3.5);
      for (let k = 0; k <= 20 * u; k++) {
        points.push([10 + (k * (w - 20)) / 20, h * 0.78 - k * h * 0.028 + Math.sin(k * 1.1) * h * 0.09]);
      }
      if (points.length > 1) line(ctx, points);
    }
  }
  ctx.restore();
}

/** One ornament: books, vase, globe, trophy, picture or cactus. */
function drawTrinket(ctx: Ctx, s: Solid, p: Palette, rock: number): void {
  ctx.save();
  ctx.translate(s.x + s.w / 2, s.y + s.h);
  ctx.rotate(rock * 0.14);
  const { w, h } = s;
  switch (s.look) {
    case 0:
      for (const [i, color] of [p.accent, p.solid, p.bright].entries()) {
        ctx.fillStyle = color;
        box(ctx, -w / 2 + i * 4, -h / 3 - (i * h) / 3, w - i * 8, h / 3, 3);
        ctx.fill();
      }
      break;
    case 1:
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.34, w / 2, h * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-6, -h, 12, h * 0.5);
      ctx.fillStyle = p.solid;
      box(ctx, -10, -h, 20, 6, 3);
      ctx.fill();
      break;
    case 2:
      ctx.fillStyle = p.solid;
      box(ctx, -13, -6, 26, 6, 3);
      ctx.fill();
      circle(ctx, 0, -h + 22, 22);
      ctx.fillStyle = p.bright;
      circle(ctx, 0, -h + 22, 17);
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.ellipse(-4, -h + 18, 9, 6, 0.6, 0, Math.PI * 2);
      ctx.fill();
      circle(ctx, 8, -h + 29, 5);
      ctx.fillStyle = p.solid;
      ctx.fillRect(-3, -9, 6, 6);
      break;
    case 3:
      ctx.fillStyle = p.solid;
      box(ctx, -12, -9, 24, 9, 2);
      ctx.fill();
      ctx.fillRect(-3, -20, 6, 14);
      ctx.fillStyle = p.accent;
      box(ctx, -w / 2 + 4, -h, w - 8, h * 0.6, [3, 3, 13, 13]);
      ctx.fill();
      ctx.fillStyle = p.bright;
      circle(ctx, 0, -h + 11, 5);
      break;
    case 4:
      ctx.fillStyle = p.solid;
      box(ctx, -w / 2, -h, w, h, 4);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      ctx.fillRect(-w / 2 + 6, -h + 6, w - 12, h - 12);
      ctx.fillStyle = FROG;
      circle(ctx, 0, -h / 2 + 5, 9);
      circle(ctx, -6, -h / 2 - 4, 4.5);
      circle(ctx, 6, -h / 2 - 4, 4.5);
      break;
    default:
      ctx.fillStyle = blend(p.accent, '#2f9e5a', 0.75);
      box(ctx, -8, -h, 16, h - 10, 8);
      ctx.fill();
      box(ctx, -15, -h + 14, 8, 15, 4);
      ctx.fill();
      box(ctx, 7, -h + 8, 8, 15, 4);
      ctx.fill();
      ctx.fillStyle = p.solid;
      polygon(ctx, [[-14, -18], [14, -18], [10, 0], [-10, 0]]);
  }
  ctx.restore();
}

/** The frog in a mirror, which must be clipped to its glass. However high the plane is, it can be seen in there. */
function drawReflection(ctx: Ctx, scene: Scene, x: number, y: number, w: number, h: number): void {
  if (scene.intro !== null) return;
  const crumpled = scene.crashTime !== null;
  const from = crumpled ? scene.crashPose : scene.run.plane;
  if (from.x < x - 110 || from.x > x + w + 60) return;
  const up = (FLOOR - from.y) / (FLOOR - CEILING);
  ctx.save();
  // Smaller, and set back from the real one so both can be seen.
  ctx.globalAlpha = 0.6;
  ctx.translate(from.x + 34, y + h - 24 - up * (h - 62));
  ctx.scale(0.85, 0.85);
  ctx.translate(-from.x, -from.y);
  if (crumpled) drawCrumple(ctx, scene.crashPose, scene.time);
  else drawPlane(ctx, scene, 0);
  ctx.restore();
}

/** A pale full-length mirror, with the frog going by in it. */
function drawMirror(ctx: Ctx, m: Mirror, p: Palette, scene: Scene): void {
  ctx.fillStyle = p.decor;
  box(ctx, m.x - 9, m.y - 9, m.w + 18, m.h + 18, m.w / 2 + 9);
  ctx.fill();
  ctx.save();
  box(ctx, m.x, m.y, m.w, m.h, m.w / 2);
  ctx.fillStyle = p.decor2;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = p.wall;
  polygon(ctx, [[m.x + 10, m.y + m.h], [m.x + m.w * 0.55, m.y], [m.x + m.w * 0.72, m.y], [m.x + 40, m.y + m.h]]);
  drawReflection(ctx, scene, m.x, m.y, m.w, m.h);
  ctx.restore();
}

/** Harmless, but wet. */
function drawShower(ctx: Ctx, s: Shower, p: Palette, time: number): void {
  const middle = s.x + s.w / 2;
  ctx.save();
  ctx.lineCap = 'round';
  // A pale glass cubicle, a tray and the pipe.
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.16;
  ctx.fillRect(s.x, CEILING + 30, s.w, FLOOR - CEILING - 30);
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.decor;
  ctx.fillRect(s.x - 5, CEILING + 30, 8, FLOOR - CEILING - 30);
  ctx.fillRect(s.x + s.w - 3, CEILING + 30, 8, FLOOR - CEILING - 30);
  box(ctx, s.x - 12, FLOOR - 9, s.w + 24, 12, 5);
  ctx.fill();
  ctx.fillRect(middle - 6, CEILING, 12, SHOWER_HEAD - CEILING - 10);
  box(ctx, middle - 58, SHOWER_HEAD - 16, 116, 18, [16, 16, 4, 4]);
  ctx.fill();
  ctx.strokeStyle = '#4f9be8';
  ctx.lineWidth = 4;
  const fall = FLOOR - SHOWER_HEAD;
  for (let i = 0; i < 38; i++) {
    const u = (time * 1.7 + i * 0.381) % 1;
    const across = scatter(i) - 0.5;
    const y = SHOWER_HEAD + 6 + u * (fall - 34);
    // Spreads out quickly, then falls straight.
    const x = middle + across * (100 + Math.min(1, u * 3) * (s.w - 116));
    ctx.globalAlpha = 0.75;
    line(ctx, [[x, y], [x, y + 24]]);
  }
  ctx.fillStyle = '#4f9be8';
  for (let i = 0; i < 9; i++) {
    const u = (time * 2.3 + i * 0.381) % 1;
    ctx.globalAlpha = 0.7 * (1 - u);
    circle(ctx, s.x + 14 + ((i * 0.618) % 1) * (s.w - 28), FLOOR - 10 - Math.sin(u * Math.PI) * 20, 4);
  }
  // Steam.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) {
    const u = (time * 0.22 + i * 0.381) % 1;
    ctx.globalAlpha = 0.28 * Math.sin(u * Math.PI);
    circle(ctx, s.x + ((i * 0.618) % 1) * s.w + Math.sin(time + i) * 14, FLOOR - 60 - u * 370, 18 + u * 26);
  }
  ctx.restore();
}

/** Their body goes behind the worktop. */
function drawDishwasherBody(ctx: Ctx, d: Dishwasher, dark: boolean, plane: Watched, worldTime: number): void {
  const startledAt = d.t >= 0 ? worldTime - d.t : -1;
  drawPersonBody(ctx, figure({ x: d.x, y: d.y, look: d.look, grabs: d.t >= 0, startledAt }), dark, plane, worldTime);
}

/** The tap, the suds, their arms and the plate. */
function drawDishwashing(ctx: Ctx, d: Dishwasher, p: Palette, dark: boolean, time: number): void {
  const look = features(d.look);
  const sleeve = dark ? blend(look.shirt, '#0a0d22', 0.84) : look.shirt;
  const skin = skinIn(look.skin, dark);
  const china = dark ? '#aab4dd' : '#ffffff';
  const dish = dishPose(d);
  const top = d.y + 63;
  ctx.save();
  ctx.lineCap = 'round';
  // Tap and running water, off to the side.
  ctx.strokeStyle = '#4f9be8';
  ctx.lineWidth = 5;
  line(ctx, [[d.x + 34, top - 30], [d.x + 34, top - 4]]);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(d.x + 60, top);
  ctx.lineTo(d.x + 60, top - 34);
  ctx.quadraticCurveTo(d.x + 58, top - 48, d.x + 34, top - 40);
  ctx.stroke();

  const plate = (x: number, y: number, angle: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    // Tumbling edge over edge.
    ctx.scale(1, dish.phase === 'air' ? 0.55 + 0.45 * Math.abs(Math.cos(angle)) : 1);
    ctx.fillStyle = p.solid;
    circle(ctx, 0, 0, DISH_RADIUS + 3);
    ctx.fillStyle = china;
    circle(ctx, 0, 0, DISH_RADIUS);
    ctx.fillStyle = p.accent;
    circle(ctx, 0, 0, DISH_RADIUS - 8);
    ctx.fillStyle = china;
    circle(ctx, 0, 0, DISH_RADIUS - 11);
    ctx.restore();
  };
  if (dish.phase === 'smashed') {
    const out = 1 - Math.exp(-dish.since * 7);
    for (let i = 0; i < 7; i++) {
      const across = (i - 3) * 13 * out;
      const hop = Math.max(0, Math.sin(Math.min(1, dish.since * 2.4) * Math.PI)) * (18 + ((i * 13) % 30));
      ctx.save();
      ctx.translate(dish.x + across, FLOOR - 6 - hop);
      ctx.rotate(i * 1.3 + out * 2);
      ctx.fillStyle = i % 2 ? china : p.accent;
      polygon(ctx, [[-9, 5], [8, 6], [1, -8]]);
      ctx.restore();
    }
  } else {
    if (dark) drawGlow(ctx, dish.x, dish.y, 40, '#ffffff');
    plate(dish.x, dish.y, dish.angle);
  }

  const shoulder = d.y - 47;
  const cheeks = dish.phase === 'held' ? 0 : Math.min(1, dish.since / 0.15);
  // Hands to cheeks for a moment, then back to the sink.
  const calm = d.t > 2.2 ? Math.min(1, (d.t - 2.2) / 0.3) : 0;
  const up = cheeks * (1 - calm);
  const scrub = d.t < 0 ? Math.sin(time * 9) * 7 : 0;
  const mixTo = (a: number, b: number) => a + (b - a) * up;
  drawArm(ctx, [d.x + 27, shoulder], [mixTo(d.x - 18 + scrub, d.x + 31), mixTo(d.y + 32 + scrub * 0.5, d.y - 74)], 16, 0, p.solid, sleeve, skin);
  drawArm(ctx, [d.x - 27, shoulder], [mixTo(d.x - 62, d.x - 31), mixTo(d.y + 44, d.y - 74)], -14, 0, p.solid, sleeve, skin);
  // Suds heaped in the sink, with a few drifting off.
  ctx.fillStyle = dark ? p.decor2 : '#ffffff';
  for (let i = 0; i < 6; i++) circle(ctx, d.x - 52 + i * 17, top - 2, 10 + ((i * 5) % 6));
  for (let i = 0; i < 4; i++) {
    const u = (time * 0.35 + i * 0.27) % 1;
    ctx.globalAlpha = 0.7 * (1 - u);
    circle(ctx, d.x - 40 + i * 22 + Math.sin(time * 2 + i) * 8, top - 14 - u * 110, 4 + (i % 3) * 2);
  }
  ctx.restore();
}

function drawPlant(ctx: Ctx, plant: Plant, p: Palette, dark: boolean, time: number, wake: Wake): void {
  // Soft greens and a pale pot: background, like everything you can fly through.
  const mix = dark ? 0.12 : 0.66;
  const leaf = blend(p.decor, '#4dba78', mix);
  const leafDark = blend(p.decor, '#36995f', mix + 0.04);
  const pot = p.decor2;
  const rim = p.decor;
  const hanging = plant.kind === 'hanging';
  const sway = wake(plant.x, hanging ? 230 : 520) + Math.sin(time * 1.1 + plant.x) * 0.05;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.translate(plant.x, hanging ? CEILING : FLOOR);
  ctx.scale(plant.size, plant.size);
  const blade = (x: number, y: number, angle: number, length: number, width: number, color: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-width, -length * 0.55, 0, -length);
    ctx.quadraticCurveTo(width, -length * 0.55, 0, 0);
    ctx.fill();
    ctx.restore();
  };

  if (hanging) {
    ctx.rotate(-sway * 0.3);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 4;
    line(ctx, [[-30, 118], [0, 0], [30, 118]]);
    // Trailing vines with paired leaves.
    for (const [x, length] of [[-28, 120], [-12, 165], [8, 135], [26, 175]] as const) {
      ctx.strokeStyle = leafDark;
      const swing = -sway * 34;
      ctx.beginPath();
      ctx.moveTo(x, 135);
      ctx.quadraticCurveTo(x * 1.5, 135 + length * 0.5, x * 1.5 + swing, 135 + length);
      ctx.stroke();
      for (let d = 0.25; d <= 1; d += 0.25) {
        const lx = x * (1 + 0.5 * d) + swing * d * d;
        blade(lx, 135 + length * d, 2.2, 24, 11, leaf);
        blade(lx, 135 + length * d, -2.2, 24, 11, leafDark);
      }
    }
    ctx.fillStyle = pot;
    box(ctx, -38, 112, 76, 48, [8, 8, 26, 26]);
    ctx.fill();
    ctx.fillStyle = rim;
    box(ctx, -42, 108, 84, 12, 6);
    ctx.fill();
    ctx.restore();
    return;
  }

  const top = -62;
  if (plant.kind === 'snake') {
    for (const [x, a, length] of [[-16, -0.24, 118], [16, 0.22, 128], [-6, -0.08, 160], [8, 0.1, 146]] as const) {
      blade(x, top + 6, a + sway * 0.22, length, 17, leafDark);
      blade(x, top + 6, a + sway * 0.22, length * 0.9, 8, leaf);
    }
  } else if (plant.kind === 'fern') {
    for (let i = 0; i < 9; i++) {
      const a = (i - 4) * 0.34;
      blade(0, top + 6, a + sway * (0.3 + Math.abs(a) * 0.15), 118 - Math.abs(i - 4) * 7, 15, i % 2 ? leaf : leafDark);
    }
  } else {
    // A rubber plant: one stem with big round leaves.
    const bend = (h: number) => sway * 42 * (h / 190) ** 2;
    ctx.strokeStyle = leafDark;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.quadraticCurveTo(0, top - 100, bend(190), top - 190);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const h = 40 + i * 29;
      const side = i % 2 ? 1 : -1;
      blade(bend(h), top - h, side * (1.05 - i * 0.07) + sway * 0.3, 74 - i * 3, 27, i % 2 ? leaf : leafDark);
    }
    blade(bend(190), top - 185, sway * 0.4, 58, 20, leaf);
  }
  ctx.fillStyle = pot;
  polygon(ctx, [[-36, top + 8], [36, top + 8], [27, 0], [-27, 0]]);
  ctx.fillStyle = rim;
  box(ctx, -41, top, 82, 15, 6);
  ctx.fill();
  ctx.restore();
}

const CHEER_SECONDS = 1.6;

function drawConfetti(ctx: Ctx, x: number, since: number): void {
  if (since > CHEER_SECONDS) return;
  ctx.save();
  for (let i = 0; i < 34; i++) {
    const a = i * 2.399;
    const reach = 90 + ((i * 53) % 260);
    const out = 1 - Math.exp(-since * 4);
    ctx.globalAlpha = Math.min(1, (CHEER_SECONDS - since) * 2);
    ctx.fillStyle = ['#ffd43b', '#ff6b9d', '#4cc9f0', '#7ed67f', '#ffffff'][i % 5]!;
    ctx.save();
    // Drifts along with the plane, so it's not left behind at once.
    ctx.translate(x + 60 + since * 300 + Math.cos(a) * reach * out, 330 + Math.sin(a) * reach * 0.7 * out + since * since * 130);
    ctx.rotate(since * 7 + i);
    ctx.fillRect(-7, -4, 14, 8);
    ctx.restore();
  }
  ctx.restore();
}

function drawPopups(ctx: Ctx, scene: Scene, p: Palette): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 8;
  ctx.strokeStyle = p.solid;
  ctx.fillStyle = '#ffffff';
  for (const { x, y, points, t } of scene.popups) {
    const u = (scene.time - t) / 0.9;
    ctx.globalAlpha = Math.min(1, 2 - 2 * u);
    ctx.font = `800 ${26 + points * 0.4}px ${FONT}`;
    ctx.strokeText(String(points), x, y - 80 - u * 50);
    ctx.fillText(String(points), x, y - 80 - u * 50);
  }
  ctx.restore();
}

function drawTable(ctx: Ctx, s: Solid, p: Palette, dark: boolean): void {
  ctx.fillStyle = p.solid;
  if (s.look === 1) {
    // Laid for dinner, with a cloth to the floor.
    ctx.fillRect(s.x + 10, s.y + 8, s.w - 20, s.h - 8);
    const cloth = dark ? p.decor2 : '#fff8e6';
    ctx.fillStyle = cloth;
    ctx.fillRect(s.x + 16, s.y + 12, s.w - 32, s.h - 40);
    const count = Math.round((s.w - 32) / 38);
    const step = (s.w - 32) / count;
    for (let i = 0; i < count; i++) circle(ctx, s.x + 16 + (i + 0.5) * step, s.y + s.h - 28, step / 2);
    ctx.fillStyle = p.accent;
    ctx.fillRect(s.x + 16, s.y + s.h - 54, s.w - 32, 9);
    for (let i = 1; i < count; i++) ctx.fillRect(s.x + 14 + i * step, s.y + 18, 4, s.h - 78);
  } else {
    // Drawers, two deep if there's the height.
    ctx.fillRect(s.x + 10, s.y + 8, s.w - 20, s.h - 8);
    const across = Math.max(1, Math.round((s.w - 28) / 95));
    const down = s.h > 130 ? 2 : 1;
    const [w, h] = [(s.w - 28) / across, (s.h - 34) / down];
    for (let i = 0; i < across; i++) {
      for (let k = 0; k < down; k++) {
        const [x, y] = [s.x + 14 + i * w, s.y + 21 + k * h];
        ctx.fillStyle = p.accent;
        box(ctx, x + 4, y + 3, w - 8, h - 6, 5);
        ctx.fill();
        ctx.fillStyle = p.solid;
        box(ctx, x + w / 2 - 14, y + h / 2 - 4, 28, 8, 4);
        ctx.fill();
      }
    }
  }
  ctx.fillStyle = p.solid;
  box(ctx, s.x, s.y, s.w, 17, 8);
  ctx.fill();
}

function drawSolid(ctx: Ctx, s: Solid, p: Palette, time: number, dark: boolean, wake: Wake): void {
  ctx.fillStyle = p.solid;
  switch (s.kind) {
    case 'table':
      drawTable(ctx, s, p, dark);
      break;
    case 'lamp':
      if (!dark) {
        drawGlow(ctx, s.x + s.w / 2, s.y + s.h, 90, '#fff3bf');
        ctx.fillStyle = '#fff3bf';
        circle(ctx, s.x + s.w / 2, s.y + s.h - 6, 17);
      }
      ctx.fillStyle = p.accent;
      polygon(ctx, [[s.x + 26, s.y], [s.x + s.w - 26, s.y], [s.x + s.w, s.y + s.h - 8], [s.x, s.y + s.h - 8]]);
      ctx.fillStyle = p.solid;
      box(ctx, s.x, s.y + s.h - 10, s.w, 10, 5);
      ctx.fill();
      break;
    case 'counter':
    case 'stove': {
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = p.accent;
      if (s.kind === 'stove') {
        box(ctx, s.x + 22, s.y + 38, s.w - 44, 54, 8);
        ctx.fill();
        ctx.fillStyle = p.wall;
        for (let i = 0; i < 4; i++) circle(ctx, s.x + 46 + i * 36, s.y + 22, 6);
      } else {
        const doors = Math.max(1, Math.round(s.w / 100));
        const door = (s.w - 10) / doors - 10;
        for (let i = 0; i < doors; i++) {
          box(ctx, s.x + 10 + i * (door + 10), s.y + 22, door, s.h - 34, 6);
          ctx.fill();
        }
      }
      break;
    }
    case 'toaster':
      ctx.fillStyle = p.bright;
      if (dark) ctx.fillStyle = p.accent;
      box(ctx, s.x, s.y, s.w, s.h, [18, 18, 6, 6]);
      ctx.fill();
      ctx.fillStyle = p.solid;
      box(ctx, s.x + 10, s.y, s.w - 20, 6, 3);
      ctx.fill();
      ctx.fillRect(s.x, s.y + s.h - 8, s.w, 8);
      box(ctx, s.x - 7, s.y + 16, 12, 8, 4);
      ctx.fill();
      break;
    case 'kettle':
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(s.x + 32, s.y + 14, 22, Math.PI, 0);
      ctx.stroke();
      polygon(ctx, [[s.x + 50, s.y + 26], [s.x + 72, s.y + 4], [s.x + 78, s.y + 10], [s.x + 60, s.y + 46]]);
      ctx.fillStyle = p.accent;
      box(ctx, s.x, s.y + 12, 64, s.h - 12, [26, 26, 8, 8]);
      ctx.fill();
      ctx.fillStyle = p.solid;
      ctx.fillRect(s.x, s.y + s.h - 8, 64, 8);
      break;
    case 'fridge':
      box(ctx, s.x, s.y, s.w, s.h, [16, 16, 0, 0]);
      ctx.fill();
      ctx.fillStyle = p.accent;
      box(ctx, s.x + 9, s.y + 9, s.w - 18, s.h * 0.3, 8);
      ctx.fill();
      box(ctx, s.x + 9, s.y + s.h * 0.3 + 18, s.w - 18, s.h * 0.7 - 28, 8);
      ctx.fill();
      ctx.fillStyle = dark ? p.solid : '#ffffff';
      box(ctx, s.x + 20, s.y + s.h * 0.3 - 26, 8, 26, 4);
      ctx.fill();
      box(ctx, s.x + 20, s.y + s.h * 0.3 + 32, 8, 44, 4);
      ctx.fill();
      break;
    case 'crate':
      box(ctx, s.x + 1, s.y + 1, s.w - 2, s.h - 2, 6);
      ctx.fill();
      ctx.fillStyle = p.accent;
      for (let i = 0; i < 3; i++) ctx.fillRect(s.x + 9, s.y + 10 + i * 19, s.w - 18, 14);
      break;
    case 'bin':
      polygon(ctx, [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w - 8, FLOOR], [s.x + 8, FLOOR]]);
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 3;
      for (let i = 1; i < 5; i++) line(ctx, [[s.x + i * 11, s.y + 14], [s.x + 8 + i * 8, FLOOR - 7]]);
      ctx.fillStyle = p.solid;
      box(ctx, s.x - 3, s.y, s.w + 6, 9, 4);
      ctx.fill();
      break;
    case 'basin':
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x + s.w - 14, s.y + s.h);
      ctx.lineTo(s.x + s.w - 14, s.y + 12);
      ctx.quadraticCurveTo(s.x + s.w - 18, s.y + 3, s.x + s.w - 38, s.y + 5);
      ctx.stroke();
      ctx.fillStyle = dark ? p.decor2 : '#ffffff';
      ctx.lineWidth = 5;
      box(ctx, s.x + 3, s.y + 13, s.w - 32, s.h - 13, [4, 4, 20, 20]);
      ctx.stroke();
      ctx.fill();
      break;
    case 'post':
      // Wound with rope.
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = p.decor;
      for (let y = s.y + 8; y < FLOOR - 16; y += 11) ctx.fillRect(s.x + 3, y, s.w - 6, 5);
      ctx.fillStyle = p.solid;
      box(ctx, s.x - 30, FLOOR - 12, s.w + 60, 12, [6, 6, 0, 0]);
      ctx.fill();
      break;
    case 'perch':
      ctx.fillStyle = p.accent;
      box(ctx, s.x, s.y, s.w, s.h, 8);
      ctx.fill();
      break;
    case 'duct':
      box(ctx, s.x, s.y, s.w, s.h, [0, 0, 6, 6]);
      ctx.fill();
      break;
    case 'hood':
      box(ctx, s.x, s.y, s.w, s.h, [20, 20, 6, 6]);
      ctx.fill();
      ctx.fillStyle = p.accent;
      ctx.fillRect(s.x, s.y + s.h - 15, s.w, 9);
      ctx.fillStyle = '#fff3bf';
      for (const x of [46, s.w - 46]) circle(ctx, s.x + x, s.y + s.h - 1, 6);
      break;
    case 'pan': {
      // Left rocking once the plane has gone by.
      const r = s.w / 2;
      ctx.save();
      ctx.translate(s.x + r, CEILING);
      ctx.rotate(-wake(s.x, s.y) * 0.16);
      ctx.translate(-s.x - r, -CEILING);
      ctx.fillRect(s.x + r - 6, s.y - 46, 12, 52);
      circle(ctx, s.x + r, s.y + r, r);
      ctx.fillStyle = s.look! % 2 ? p.bright : p.accent;
      if (dark) ctx.fillStyle = p.accent;
      circle(ctx, s.x + r, s.y + r, r - 7);
      ctx.fillStyle = p.solid;
      ctx.globalAlpha = 0.25;
      circle(ctx, s.x + r, s.y + r, r - 16);
      ctx.restore();
      break;
    }
    case 'plates':
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? p.solid : dark ? p.decor2 : '#ffffff';
        box(ctx, s.x + (i % 2) * 3, s.y + s.h - 9 - i * 8.7, s.w - (i % 2) * 6, 9, 4);
        ctx.fill();
      }
      break;
    case 'media':
      box(ctx, s.x, s.y, s.w, s.h - 8, 6);
      ctx.fill();
      ctx.fillRect(s.x + 16, FLOOR - 10, 12, 10);
      ctx.fillRect(s.x + s.w - 28, FLOOR - 10, 12, 10);
      ctx.fillStyle = p.accent;
      box(ctx, s.x + 10, s.y + 12, 74, s.h - 32, 4);
      ctx.fill();
      box(ctx, s.x + s.w - 84, s.y + 12, 74, s.h - 32, 4);
      ctx.fill();
      // A games console, with its light on.
      ctx.fillStyle = p.decor2;
      box(ctx, s.x + 102, s.y + 34, 66, 16, 4);
      ctx.fill();
      ctx.fillStyle = '#5ad17a';
      circle(ctx, s.x + 158, s.y + 42, 3);
      break;
    case 'tv':
      ctx.fillRect(s.x + s.w / 2 - 30, s.y + s.h - 14, 60, 14);
      box(ctx, s.x, s.y, s.w, s.h - 10, 9);
      ctx.fill();
      if (dark) drawGlow(ctx, s.x + s.w / 2, s.y + s.h / 2, 190, '#a5e8ff');
      drawScreen(ctx, s.x + 8, s.y + 8, s.w - 16, s.h - 26, s.look ?? 0, time);
      break;
    case 'monitor':
      ctx.fillRect(s.x + s.w / 2 - 7, s.y + s.h - 26, 14, 22);
      box(ctx, s.x + s.w / 2 - 30, s.y + s.h - 7, 60, 7, 3);
      ctx.fill();
      box(ctx, s.x, s.y, s.w, s.h - 22, 8);
      ctx.fill();
      if (dark) drawGlow(ctx, s.x + s.w / 2, s.y + 45, 150, '#a5e8ff');
      drawScreen(ctx, s.x + 7, s.y + 7, s.w - 14, s.h - 36, [4, 5, 0, 1, 2][s.look ?? 0]!, time);
      break;
    case 'wardrobe': {
      box(ctx, s.x, s.y, s.w, s.h - 10, [10, 10, 4, 4]);
      ctx.fill();
      ctx.fillRect(s.x + 12, FLOOR - 12, 18, 12);
      ctx.fillRect(s.x + s.w - 30, FLOOR - 12, 18, 12);
      const door = (s.w - 30) / 2;
      for (const x of [s.x + 11, s.x + 19 + door]) {
        ctx.fillStyle = p.accent;
        box(ctx, x, s.y + 16, door, s.h - 84, 6);
        ctx.fill();
        box(ctx, x, FLOOR - 58, door, 36, 6);
        ctx.fill();
        ctx.fillStyle = p.solid;
        circle(ctx, x + door / 2, FLOOR - 40, 5);
      }
      ctx.fillStyle = p.solid;
      for (const x of [-12, 12]) box(ctx, s.x + s.w / 2 + x - 3, s.y + s.h * 0.4, 6, 34, 3), ctx.fill();
      // A sleeve caught in the door.
      ctx.fillStyle = p.bright;
      if (dark) ctx.fillStyle = p.decor2;
      box(ctx, s.x + s.w / 2 - 7, s.y + s.h * 0.62, 24, 44, [3, 3, 9, 9]);
      ctx.fill();
      break;
    }
    case 'shelf':
      box(ctx, s.x, s.y, s.w, s.h, 6);
      ctx.fill();
      // Brackets are background.
      ctx.fillStyle = p.decor;
      for (const x of [s.x + 34, s.x + s.w - 34]) polygon(ctx, [[x - 5, s.y + s.h], [x + 5, s.y + s.h], [x + 5, s.y + s.h + 30]]);
      break;
    case 'trinket':
      drawTrinket(ctx, s, p, wake(s.x, s.y));
      break;
    case 'toilet':
      // Bowl, seat and foot.
      ctx.fillStyle = dark ? p.decor2 : '#ffffff';
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x + 6, s.y + 14);
      ctx.quadraticCurveTo(s.x + 10, s.y + 52, s.x + 36, s.y + 56);
      ctx.lineTo(s.x + 30, FLOOR - 4);
      ctx.lineTo(s.x + 84, FLOOR - 4);
      ctx.lineTo(s.x + 84, s.y + 14);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.fillStyle = p.accent;
      box(ctx, s.x, s.y, s.w, 15, 7);
      ctx.fill();
      break;
    case 'cistern':
      ctx.fillStyle = dark ? p.decor2 : '#ffffff';
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 6;
      box(ctx, s.x + 4, s.y + 12, s.w - 8, s.h - 16, 6);
      ctx.stroke();
      ctx.fill();
      ctx.fillStyle = p.solid;
      box(ctx, s.x, s.y, s.w, 14, 5);
      ctx.fill();
      box(ctx, s.x - 4, s.y + 26, 16, 7, 3);
      ctx.fill();
      break;
    case 'printer':
      box(ctx, s.x, s.y, s.w, s.h, [12, 12, 5, 5]);
      ctx.fill();
      ctx.fillStyle = p.accent;
      box(ctx, s.x + 8, s.y + 26, s.w - 16, 12, 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      if (dark) ctx.fillStyle = p.decor2;
      ctx.fillRect(s.x + 24, s.y + 31, s.w - 48, 11);
      break;
    case 'filing':
      box(ctx, s.x + 1, s.y, s.w - 2, s.h, [8, 8, 0, 0]);
      ctx.fill();
      for (let y = s.y + 9; y + 60 < FLOOR; y += 72) {
        ctx.fillStyle = p.accent;
        box(ctx, s.x + 9, y, s.w - 18, 63, 5);
        ctx.fill();
        ctx.fillStyle = p.solid;
        box(ctx, s.x + s.w / 2 - 15, y + 32, 30, 7, 3);
        ctx.fill();
        ctx.fillStyle = p.decor2;
        ctx.fillRect(s.x + s.w / 2 - 12, y + 12, 24, 12);
      }
      break;
    case 'cooler': {
      box(ctx, s.x, s.y + 92, s.w, s.h - 92, [8, 8, 4, 4]);
      ctx.fill();
      ctx.fillStyle = dark ? '#33507f' : '#6cc4f5';
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 5;
      box(ctx, s.x + 5, s.y + 3, s.w - 10, 80, [20, 20, 10, 10]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.solid;
      ctx.fillRect(s.x + 20, s.y + 80, s.w - 40, 16);
      // Glug.
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.8;
      for (let i = 0; i < 3; i++) {
        const u = (time * 0.5 + i * 0.37) % 1;
        circle(ctx, s.x + 24 + i * 11, s.y + 74 - u * 56, 3 + i);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = p.accent;
      box(ctx, s.x + 14, s.y + 112, s.w - 28, 34, 5);
      ctx.fill();
      break;
    }
    case 'rack': {
      // A frame with rows of dumbbells.
      ctx.fillRect(s.x, s.y, 12, s.h);
      ctx.fillRect(s.x + s.w - 12, s.y, 12, s.h);
      const colors = [p.accent, p.bright];
      for (let y = s.y + 54, row = 0; y < FLOOR; y += 62, row++) {
        ctx.fillStyle = p.solid;
        box(ctx, s.x, y - 4, s.w, 14, 4);
        ctx.fill();
        const count = Math.floor((s.w - 30) / 66);
        const pitch = (s.w - 24) / count;
        for (let i = 0; i < count; i++) {
          const x = s.x + 12 + pitch * (i + 0.5);
          ctx.fillStyle = p.solid;
          ctx.fillRect(x - 14, y - 26, 28, 8);
          ctx.fillStyle = colors[(i + row) % 2]!;
          for (const end of [-26, 10]) {
            box(ctx, x + end, y - 41, 16, 37, 5);
            ctx.fill();
          }
        }
      }
      break;
    }
    case 'cabinet': {
      box(ctx, s.x, s.y, s.w, s.h, s.y === CEILING ? [0, 0, 10, 10] : [10, 10, 0, 0]);
      ctx.fill();
      ctx.fillStyle = p.accent;
      const door = (s.w - 36) / 2;
      for (const x of [s.x + 12, s.x + 24 + door]) {
        box(ctx, x, s.y + 12, door, s.h - 24, 6);
        ctx.fill();
      }
      ctx.fillStyle = p.bright;
      for (const x of [-14, 14]) circle(ctx, s.x + s.w / 2 + x, s.y + s.h / 2, 5);
      break;
    }
    case 'blades': {
      // Seen from the side, turning blades grow and shrink.
      const middle = s.x + s.w / 2;
      ctx.fillStyle = p.accent;
      // A blur shows how far they really reach.
      ctx.globalAlpha = 0.45;
      box(ctx, s.x, s.y + 3, s.w, 9, 4);
      ctx.fill();
      ctx.globalAlpha = 1;
      for (const offset of [0, Math.PI / 2]) {
        const reach = Math.max(14, Math.abs(Math.cos(time * 11 + offset)) * (s.w / 2));
        box(ctx, middle - reach, s.y + 2, reach * 2, 11, 5);
        ctx.fill();
      }
      ctx.fillStyle = p.solid;
      box(ctx, middle - 24, s.y - 8, 48, 28, 12);
      ctx.fill();
      break;
    }
    case 'fan': {
      const r = s.w / 2;
      const x = s.x + r;
      const y = s.y + r;
      ctx.fillRect(x - 6, y, 12, r + 14);
      circle(ctx, x, y, r);
      ctx.fillStyle = p.accent;
      for (let i = 0; i < 3; i++) {
        const a = time * 13 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * 19, y + Math.sin(a) * 19, 18, 11, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      circle(ctx, x, y, 7);
      break;
    }
    case 'bookcase':
      drawBookcase(ctx, s, p, wake);
      break;
    case 'globe':
      // Drawn apart, as it needs to know where the plane is.
      break;
    case 'books': {
      const colors = [p.accent, p.bright, p.solid];
      const count = Math.round(s.h / 26);
      for (let i = 0; i < count; i++) {
        // From the bottom up, swaying more towards the top.
        const y = FLOOR - (i + 1) * 26;
        const lean = (i / count) ** 2 * (Math.sin(time * 1.6 + s.x) * 5 + wake(s.x + s.w / 2, s.y) * 34);
        const inset = scatter(i + s.look!) * 14;
        const x = s.x + inset / 2 + (scatter(i * 3 + s.look!) - 0.5) * 8 + lean;
        const color = colors[(i + s.look!) % 3]!;
        ctx.fillStyle = p.solid;
        box(ctx, x, y, s.w - inset, 26, 6);
        ctx.fill();
        ctx.fillStyle = color === p.solid ? blend(p.solid, '#ffffff', dark ? 0.06 : 0.22) : color;
        box(ctx, x + 3, y + 3, s.w - inset - 6, 20, 4);
        ctx.fill();
        ctx.fillStyle = dark ? '#3a4270' : '#fff8e6';
        ctx.fillRect(x + s.w - inset - 14, y + 7, 14, 12);
      }
      break;
    }
    case 'clock': {
      const middle = s.x + s.w / 2;
      box(ctx, s.x, s.y + 24, s.w, s.h - 24, [8, 8, 4, 4]);
      ctx.fill();
      polygon(ctx, [[s.x - 6, s.y + 30], [middle - 26, s.y], [middle + 26, s.y], [s.x + s.w + 6, s.y + 30]]);
      ctx.fillStyle = dark ? p.accent : '#fff8e6';
      circle(ctx, middle, s.y + 72, 33);
      // It tells the right time.
      const now = new Date();
      const minutes = now.getMinutes() + now.getSeconds() / 60;
      ctx.strokeStyle = dark ? '#c9d2ff' : p.solid;
      ctx.lineCap = 'round';
      for (const [turn, length, width] of [[(now.getHours() % 12) / 12 + minutes / 720, 16, 6], [minutes / 60, 25, 4]] as const) {
        ctx.lineWidth = width;
        line(ctx, [[middle, s.y + 72], [middle + Math.sin(turn * Math.PI * 2) * length, s.y + 72 - Math.cos(turn * Math.PI * 2) * length]]);
      }
      // The pendulum, behind glass.
      const glass = s.h - 160;
      ctx.fillStyle = blend(p.solid, '#ffffff', dark ? 0.06 : 0.2);
      box(ctx, s.x + 16, s.y + 120, s.w - 32, glass, 8);
      ctx.fill();
      const swing = Math.sin(time * 3.2) * 0.17;
      const drop = glass - 34;
      ctx.strokeStyle = ctx.fillStyle = p.accent;
      ctx.lineWidth = 5;
      line(ctx, [[middle, s.y + 124], [middle + Math.sin(swing) * drop, s.y + 124 + Math.cos(swing) * drop]]);
      circle(ctx, middle + Math.sin(swing) * drop, s.y + 124 + Math.cos(swing) * drop, 14);
      break;
    }
    case 'piano':
    case 'speaker':
    case 'basket':
    case 'planter':
    case 'trunk':
      drawRoomSolid(ctx, s, p, dark, time);
      break;
    case 'pipes':
    case 'beam':
      drawOverheadSolid(ctx, s, p, dark, time);
      break;
    default:
      ctx.fillRect(s.x, s.y, s.w, s.h);
      if (s.kind === 'wall') {
        if (s.look === 1) drawBricks(ctx, s.x, s.y, s.h, p);
        // Trim marks the opening.
        ctx.fillStyle = p.accent;
        const y = s.y === CEILING ? s.y + s.h - 12 : s.y;
        ctx.fillRect(s.x, y, s.w, 12);
      }
  }
}

/** Rows of books, standing on the floor unless it's been knocked over. */
function drawBookcase(ctx: Ctx, s: Pick<Solid, 'x' | 'y' | 'w' | 'h'>, p: Palette, wake: Wake): void {
  ctx.fillStyle = p.solid;
  box(ctx, s.x, s.y, s.w, s.h, [10, 10, 0, 0]);
  ctx.fill();
  const colors = [p.accent, p.bright, p.wall];
  for (let y = s.y + 14, row = 0; y + 62 < s.y + s.h; y += 72, row++) {
    for (let x = s.x + 14, i = 0; x + 13 <= s.x + s.w - 12; x += 17, i++) {
      const h = 38 + ((i * 5 + row * 3) % 4) * 6;
      ctx.fillStyle = colors[(i + row) % 3]!;
      // Books rock on their shelf, each a little differently.
      ctx.save();
      ctx.translate(x + 6.5, y + 58);
      ctx.rotate(wake(s.x + i * 9, s.y - 40) * (0.12 + ((i * 3 + row) % 4) * 0.06));
      ctx.fillRect(-6.5, -h, 13, h);
      ctx.restore();
    }
  }
}

const STILL: Wake = () => 0;

/** A book in the air, flapping open. */
function drawFlyingBook(ctx: Ctx, at: { x: number; y: number; angle: number }, color: string, dark: boolean): void {
  if (dark) drawGlow(ctx, at.x, at.y, 40, '#ffffff');
  const flap = 0.35 + 0.3 * Math.sin(at.angle * 3);
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(at.angle);
  const r = BOOK_RADIUS;
  ctx.lineJoin = 'round';
  for (const side of [-1, 1]) {
    const tip: Point = [side * r * 1.35, -r * flap - 4];
    const cover: Point[] = [[0, -r + 5], [tip[0], tip[1] - r + 5], [tip[0], tip[1] + r + 3], [0, r + 3]];
    ctx.strokeStyle = '#26324a';
    ctx.lineWidth = 5;
    outline(ctx, cover);
    ctx.fillStyle = color;
    polygon(ctx, cover);
    ctx.fillStyle = '#fff8e6';
    polygon(ctx, [[0, -r + 2], [tip[0] * 0.86, tip[1] - r + 4], [tip[0] * 0.86, tip[1] + r - 3], [0, r - 3]]);
  }
  ctx.restore();
}

/** Someone who should have used a taller ladder. */
function drawDominoes(ctx: Ctx, o: Domino, p: Palette, dark: boolean, plane: Watched, worldTime: number): void {
  const poses = dominoPoses(o);
  const falling = o.t - DOMINO_WOBBLE;
  // Those behind lean on the ones in front, so they go on top.
  for (let i = poses.length - 1; i >= 0; i--) {
    const { x, angle } = poses[i]!;
    const rattle = i === 0 && o.t > 0 && falling < 0 ? Math.sin(o.t * 45) * 0.012 : 0;
    ctx.save();
    ctx.translate(x, FLOOR);
    ctx.rotate(angle + rattle);
    drawBookcase(ctx, { x: -CASE_WIDTH, y: -o.height, w: CASE_WIDTH, h: o.height }, p, STILL);
    ctx.restore();
  }
  // Dust, as the last one lands.
  const last = poses.at(-1)!;
  const dust = falling - (o.count - 1) * 0.41 - 0.75;
  if (dust > 0 && dust < 0.7) {
    ctx.save();
    ctx.fillStyle = p.decor2;
    ctx.globalAlpha = 0.9 * (1 - dust / 0.7);
    for (let i = 0; i < 9; i++) {
      circle(ctx, last.x + 30 + i * (o.height / 8), FLOOR - 8 - dust * (50 + scatter(i) * 70), 9 + dust * 30 * (0.5 + scatter(i + 9)));
    }
    ctx.restore();
  }
  const colors = [p.accent, p.bright, p.accent];
  for (const b of flungBooks(o)) {
    ctx.globalAlpha = b.there;
    drawFlyingBook(ctx, b, colors[b.look % 3]!, dark);
  }
  ctx.globalAlpha = 1;

  // The stepladder, and whoever is on it.
  const step = FLOOR - 167 - o.y;
  const top = FLOOR - step;
  ctx.save();
  ctx.lineCap = 'round';
  const { ladder, body: sway } = dominoSway(o, worldTime);
  ctx.translate(o.x, FLOOR);
  ctx.rotate(ladder);
  ctx.translate(-o.x, -FLOOR);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 9;
  for (const side of [-1, 1]) line(ctx, [[o.x + side * 30, top + 6], [o.x + side * 44, FLOOR - 5]]);
  for (let y = top + 34; y < FLOOR - 14; y += 30) {
    const half = 30 + (14 * (y - top)) / step;
    line(ctx, [[o.x - half, y], [o.x + half, y]]);
  }
  ctx.fillStyle = p.solid;
  box(ctx, o.x - 39, top, 78, 11, 5);
  ctx.fill();
  ctx.translate(o.x, top);
  ctx.rotate(sway);
  ctx.translate(-o.x, -top);
  const startledAt = worldTime - o.startledAt < GASP_SECONDS ? o.startledAt : -1;
  ctx.save();
  ctx.translate(0, -step);
  drawPersonBody(ctx, figure({ x: o.x, y: o.y + step, look: o.look, startledAt }), dark, plane, worldTime);
  ctx.restore();
  const { shirt, skin } = features(o.look);
  const sleeve = dark ? blend(shirt, '#0a0d22', 0.84) : shirt;
  const hand = skinIn(skin, dark);
  const flail = o.t < 0 ? 0 : falling < 0 ? o.t / DOMINO_WOBBLE : Math.max(0, 1 - Math.max(0, falling - 0.9) / 0.6);
  const wave = Math.sin(worldTime * 19) * 20 * flail;
  // One arm stretches for the top shelf until there's no longer a shelf there.
  const letGo = falling < 0 ? 0 : Math.min(1, falling / 0.2);
  const reach: Point = [o.x + 86 - letGo * 14, FLOOR - o.height + 12 - letGo * 30 + wave * letGo];
  const settled = falling < 0 ? 0 : 1 - flail;
  const near = (from: number, to: number) => from + (to - from) * settled;
  drawArm(ctx, [o.x + 27, o.y - 47], [near(reach[0], o.x + 31), near(reach[1], o.y - 74)], -8, 0.8 * (1 - settled), p.solid, sleeve, hand);
  drawArm(
    ctx, [o.x - 27, o.y - 47],
    [near(o.x - 42 - flail * 34, o.x - 31), near(o.y + 40 - flail * 105 - wave, o.y - 74)],
    -12, flail * (1 - settled), p.solid, sleeve, hand,
  );
  ctx.restore();
}

/** Continents, as [longitude, latitude, width, height] in turns and fractions of the radius. */
const CONTINENTS = [
  [0.02, -0.42, 0.95, 0.62], [0.09, 0.02, 0.5, 0.4], [0.15, 0.46, 0.55, 0.62], [0.36, -0.5, 0.6, 0.4], [0.47, -0.3, 1.05, 0.66],
  [0.45, 0.28, 0.62, 0.72], [0.62, -0.42, 0.9, 0.5], [0.74, 0.44, 0.66, 0.42], [0.86, -0.12, 0.3, 0.24],
] as const;

/** Spins as the plane goes by. Its angle depends only on where the plane is. */
function drawGlobe(ctx: Ctx, s: Solid, p: Palette, dark: boolean, planeX: number): void {
  const r = s.w / 2;
  const [x, y] = [s.x + r, s.y + r];
  const past = planeX - x + 280;
  const turn = past < 0 ? 0 : 3.5 * (1 - Math.exp(-((past / 420) ** 2)));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = ctx.fillStyle = p.solid;
  box(ctx, x - 34, y + r + 6, 68, 12, 6);
  ctx.fill();
  // The arm that holds it, from pole to pole.
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(x, y, r + 7, -1.15, 1.99);
  ctx.stroke();
  ctx.translate(x, y);
  ctx.rotate(0.41);
  circle(ctx, 0, 0, r);
  ctx.beginPath();
  ctx.arc(0, 0, r - 4, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = dark ? '#1c2f5c' : '#5bb8f0';
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.fillStyle = dark ? '#1d4a3c' : '#6cc56b';
  for (const [lon, lat, w, h] of CONTINENTS) {
    const a = ((((lon + turn) % 1) + 1) % 1) * Math.PI * 2;
    // Only the near side shows, narrowing towards the edges.
    if (Math.cos(a) < -0.25) continue;
    const across = Math.sqrt(1 - lat * lat);
    ctx.beginPath();
    ctx.ellipse(Math.sin(a) * r * across, lat * r, Math.max(1, (w / 2) * r * (0.25 + 0.75 * Math.max(0, Math.cos(a)))), (h / 2) * r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = dark ? 0.05 : 0.22;
  ctx.beginPath();
  ctx.ellipse(-r * 0.35, -r * 0.45, r * 0.3, r * 0.2, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBug(ctx: Ctx, kind: BugKind, at: { x: number; y: number }, p: Palette, dark: boolean, time: number): void {
  const flap = Math.sin(time * (kind === 'moth' ? 16 : 45) + at.x * 0.01);
  ctx.save();
  ctx.translate(at.x, at.y);
  if (kind === 'butterfly') {
    drawGlow(ctx, 0, 0, 44, dark ? p.bright : '#ffffff');
    ctx.scale(0.8, 0.8);
    const open = 0.35 + 0.65 * Math.abs(Math.sin(time * 7 + at.x * 0.01));
    for (const [color, grow] of [['#1b1b2f', 2.5], [dark ? '#ffb3d9' : '#ff70a6', 0]] as const) {
      ctx.fillStyle = color;
      for (const side of [-1, 1]) {
        for (const [wy, rx, ry] of [[-9, 15, 13], [10, 11, 10]] as const) {
          ctx.beginPath();
          ctx.ellipse(side * (rx * open + 2), wy, rx * open + grow, ry + grow, side * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.fillStyle = '#ffffff';
    for (const side of [-1, 1]) circle(ctx, side * 17 * open, -10, 4 * open);
    ctx.fillStyle = '#1b1b2f';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (kind === 'dragonfly') {
    drawGlow(ctx, 0, 0, 42, dark ? p.bright : '#ffffff');
    // Smaller than the frog that eats it.
    ctx.scale(0.62, 0.62);
    // Four long wings: each pair beats in turn, and the far side shows beneath.
    for (const [far, x, lean, beat] of [[true, -5, -2.1, 0], [true, 5, -1.05, 1.9], [false, -5, -1.95, 0], [false, 5, -0.9, 1.9]] as const) {
      const lift = Math.sin(time * 24 + beat);
      const length = far ? 27 : 36;
      ctx.save();
      ctx.translate(x, -5);
      // Up, then down past the body.
      ctx.rotate(far ? -lean + lift * 0.35 : lean + lift * 0.4 * (x < 0 ? -1 : 1));
      for (const [color, grow] of [['#1b1b2f', 3], [far ? '#b9dcf5' : '#e8f7ff', 0]] as const) {
        ctx.fillStyle = color;
        polygon(ctx, [[0, -1.5 - grow], [length * 0.55, -6 - grow], [length * 0.9, -5 - grow], [length + grow, 0], [length * 0.85, 4 + grow], [0, 1.5 + grow]]);
      }
      ctx.restore();
    }
    // A slim tail in segments, a round chest, and a head that's nearly all eyes.
    const curl = Math.sin(time * 3 + at.x * 0.01) * 3;
    ctx.fillStyle = '#1b1b2f';
    polygon(ctx, [[4, -7.5], [38, -8.5 - curl], [43, -4 - curl], [38, 0.5 - curl], [4, 7.5]]);
    circle(ctx, 0, 0, 12.5);
    circle(ctx, -14, -1, 11);
    ctx.fillStyle = p.bright;
    polygon(ctx, [[4, -4], [37, -5.5 - curl], [39, -4 - curl], [37, -2.5 - curl], [4, 4]]);
    circle(ctx, 0, 0, 9);
    ctx.fillStyle = '#1b1b2f';
    for (const u of [0.3, 0.52, 0.74]) ctx.fillRect(4 + 34 * u, -6 - curl * u - u, 3, 9 - u * 5);
    ctx.fillStyle = '#ffffff';
    circle(ctx, -15, -2, 7.5);
    ctx.fillStyle = '#1b1b2f';
    circle(ctx, -17, -2, 4);
    ctx.restore();
    return;
  }
  const moth = kind === 'moth';
  // With the lights off, every little bug turns out to be a firefly.
  if (dark) drawGlow(ctx, 6, 3, 62 + Math.sin(time * 4 + at.y) * 8, '#ffe066');
  else drawGlow(ctx, 0, 0, 30, '#ffffff');
  ctx.fillStyle = '#ffffff';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    if (moth) ctx.ellipse(side * 9 + 2, -6, 13, 9 + flap * 5, side * 0.6, 0, Math.PI * 2);
    else ctx.ellipse(side * 6 + 3, -11, 5.5, 10, side * (0.7 + flap * 0.25), 0, Math.PI * 2);
    ctx.fill();
  }
  // Body, with a dark edge so it stands out in every room.
  for (const [color, grow] of [['#1b1b2f', 2.5], [p.bright, 0]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, (moth ? 6 : 12) + grow, (moth ? 12 : 9) + grow, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (dark) {
    ctx.fillStyle = '#ffe066';
    circle(ctx, moth ? 0 : 7, moth ? 7 : 1, 7);
  }
  ctx.fillStyle = '#1b1b2f';
  if (moth) {
    circle(ctx, -3, -7, 2.2);
    circle(ctx, 3, -7, 2.2);
  } else {
    circle(ctx, -8, -2, 3);
  }
  ctx.restore();
}

const TONGUE_SECONDS = 0.24;

/** Snaps out to where the bug was, then brings it back. */
function drawTongue(ctx: Ctx, scene: Scene, p: Palette, dark: boolean): void {
  const caught = scene.popups.filter((p) => p.kind !== null).at(-1);
  if (!caught?.kind) return;
  const u = (scene.time - caught.t) / TONGUE_SECONDS;
  if (u >= 1) return;
  const mouth = mouthOf(scene.run.plane);
  const out = u < 0.35 ? u / 0.35 : (1 - u) / 0.65;
  const tip = { x: mouth.x + (caught.x - mouth.x) * out, y: mouth.y + (caught.y - mouth.y) * out };
  drawBug(ctx, caught.kind, u < 0.35 ? caught : tip, p, dark, scene.time);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ff5d8f';
  ctx.fillStyle = '#ff5d8f';
  ctx.lineWidth = 6;
  line(ctx, [[mouth.x, mouth.y], [tip.x, tip.y]]);
  circle(ctx, tip.x, tip.y, 7);
  ctx.restore();
}

const FROG = '#58b368';
const FROG_DARK = '#1f5c36';
/** The leg on the far side. */
const FROG_FAR = blend(FROG, FROG_DARK, 0.35);
const FROG_BELLY = '#c5e8a0';

interface FrogMood {
  /** -1 leaning back to 1 leaning forward. */
  lean: number;
  scared: boolean;
  /** Heavy eyelids and a frown, after a crash. */
  sad?: boolean;
  blissful: boolean;
  /** 1 just after eating, fading to 0. */
  full: number;
  open: boolean;
  /** One arm in the air. */
  cheering?: boolean;
  time: number;
}

/** The frog, sitting with its feet at the origin and facing right. */
function drawFrog(ctx: Ctx, mood: FrogMood): void {
  const { lean, full, time } = mood;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // The whole frog is drawn twice: first slightly larger, as its outline.
  const headX = 7 + lean * 4;
  const headY = -23 + Math.abs(lean) * 2;
  const eye = mood.scared ? 8 : 6.5;
  const shapes = (grow: number) => {
    const oval = (x: number, y: number, rx: number, ry: number, tilt = 0) => {
      ctx.beginPath();
      ctx.ellipse(x, y, rx + grow, ry + grow, tilt, 0, Math.PI * 2);
      ctx.fill();
    };
    oval(-3, -10, 13, 11, -0.35);
    oval(-9, -4, 10, 6, 0.2);
    oval(headX, headY, 14 + full * 3, 10 + full * 1.5);
    circle(ctx, headX - 5, headY - 9, eye + 1 + grow);
    circle(ctx, headX + 7, headY - 9, eye + 1 + grow);
  };
  ctx.fillStyle = FROG_DARK;
  shapes(2.5);
  ctx.fillStyle = FROG;
  shapes(0);
  ctx.fillStyle = FROG_BELLY;
  ctx.beginPath();
  ctx.ellipse(3, -8, 6, 8, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Arm holding on to the paper.
  ctx.strokeStyle = FROG_DARK;
  ctx.lineWidth = 7;
  const hand: Point = mood.cheering ? [-15 + Math.sin(time * 20) * 5, -33] : [10, -1];
  const shoulder: Point = mood.cheering ? [-6, -13] : [1, -11];
  line(ctx, [shoulder, hand]);
  ctx.strokeStyle = FROG;
  ctx.lineWidth = 4;
  line(ctx, [shoulder, hand]);

  const blink = !mood.scared && time % 3.4 < 0.12;
  for (const x of [headX - 5, headX + 7]) {
    const y = headY - 10;
    if (mood.blissful && !mood.scared) {
      ctx.strokeStyle = FROG_DARK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(x, y + 2, 4.5, Math.PI, 0);
      ctx.stroke();
      continue;
    }
    if (blink) {
      ctx.strokeStyle = FROG_DARK;
      ctx.lineWidth = 2.2;
      line(ctx, [[x - 4, y], [x + 4, y]]);
      continue;
    }
    ctx.fillStyle = '#ffffff';
    circle(ctx, x, y, eye - 1);
    ctx.fillStyle = '#1b1b2f';
    circle(ctx, x + 1.6, y - lean + (mood.sad ? 2 : 0), mood.scared ? 2 : 3);
    if (mood.sad) {
      // Lids slope down towards the outside.
      const outer = x < headX ? -8 : 8;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, eye, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = FROG;
      polygon(ctx, [[x - outer, y - 12], [x + outer, y - 12], [x + outer, y + 1.5], [x - outer, y - 4]]);
      ctx.strokeStyle = FROG_DARK;
      ctx.lineWidth = 2;
      line(ctx, [[x + outer, y + 1.5], [x - outer, y - 4]]);
      ctx.restore();
    }
  }
  ctx.fillStyle = '#ff9aa8';
  if (full > 0) circle(ctx, headX + 1, headY + 3, 4 * full);
  ctx.strokeStyle = FROG_DARK;
  ctx.fillStyle = '#7a2331';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (mood.scared || mood.open) {
    ctx.ellipse(headX + 6, headY + 3, 4, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood.sad) {
    ctx.moveTo(headX, headY + 6);
    ctx.quadraticCurveTo(headX + 6, headY + 1, headX + 11, headY + 5);
    ctx.stroke();
  } else {
    ctx.moveTo(headX - 4, headY + 2);
    ctx.quadraticCurveTo(headX + 5, headY + 8, headX + 12, headY);
    ctx.stroke();
  }
  ctx.restore();
}

/** The nearest bug a sitting cat can't resist, as an offset from its feet. */
function bugNear(bugs: Bug[], cat: Cat, worldTime: number): { x: number; y: number } | null {
  const at = catPose(cat, worldTime);
  let best: { x: number; y: number } | null = null;
  let nearest = 330;
  for (const b of bugs) {
    if (b.state === 'caught' || Math.abs(b.x - at.x) > 400) continue;
    const pose = bugPose(b, worldTime);
    const distance = Math.hypot(pose.x - at.x, pose.y - (at.y - 50));
    if (distance < nearest) {
      nearest = distance;
      best = { x: pose.x - at.x, y: pose.y - at.y };
    }
  }
  return best;
}

function drawCat(
  ctx: Ctx,
  cat: Cat,
  p: Palette,
  worldTime: number,
  time: number,
  bug: { x: number; y: number } | null,
  gaze: readonly [number, number] = [-0.8, 0],
  watching = false,
): void {
  const pose = catPose(cat, worldTime);
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.fillStyle = p.cat;
  ctx.strokeStyle = p.cat;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  let headX = -4;
  let headY = -60;
  if (pose.phase === 'sit') {
    const swish = Math.sin(time * 3 + cat.x) * 12;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(14, -7);
    ctx.bezierCurveTo(52, -4, 52, -34, 42 + swish, -48);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.bezierCurveTo(-24, -40, -16, -58, 0, -58);
    ctx.bezierCurveTo(20, -54, 30, -24, 27, 0);
    ctx.fill();
    if (bug) {
      // Two quick swats, then a pause to think about it.
      const beat = (time * 0.9 + cat.x) % 1;
      const swat = beat < 0.6 ? Math.sin((beat / 0.6) * Math.PI * 2) ** 2 : 0;
      const side = bug.x < 0 ? -1 : 1;
      // Out to the side, so the paw isn't lost behind its head.
      const up = bug.y + 34;
      const angle = Math.atan2(up, side * Math.max(Math.abs(bug.x), Math.abs(up) * 0.7));
      const reach = 14 + swat * 48;
      ctx.lineWidth = 12;
      line(ctx, [[side * 14, -32], [side * 14 + Math.cos(angle) * reach, -32 + Math.sin(angle) * reach]]);
      headX += side * 5;
    }
  } else if (pose.phase === 'crouch') {
    const wiggle = Math.sin(time * 38) * 3;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(30, -14);
    ctx.quadraticCurveTo(56, -20, 56 + wiggle, -46);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(6 + wiggle, -17, 36, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    headX = -28;
    headY = -26;
  } else {
    ctx.translate(0, -24);
    ctx.rotate((0.5 - pose.u) * 1.5);
    ctx.lineWidth = 12;
    line(ctx, [[-22, 4], [-50, -8]]);
    line(ctx, [[-20, 8], [-46, 14]]);
    line(ctx, [[22, 6], [46, 20]]);
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(28, -4);
    ctx.quadraticCurveTo(52, -10, 62, 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 38, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    headX = -32;
    headY = -13;
  }

  ctx.translate(headX, headY);
  // Half asleep, until it sees a bug or goes for the plane.
  const awake = pose.phase !== 'sit' || bug !== null || watching;
  drawCatHead(ctx, p, bug ? [bug.x / 60, (bug.y + 60) / 60] : gaze, awake ? 1 : 0.5);
  ctx.restore();
}

const SEATED = { angle: 0, squash: 1 };

function drawPlane(ctx: Ctx, scene: Scene, bob: number, rider: { angle: number; squash: number } | null = SEATED): void {
  const { time } = scene;
  const { plane } = scene.run;
  const cheering = scene.cheer !== null && scene.cheer.since < CHEER_SECONDS;
  const sinceCatch = time - (scene.popups.filter((p) => p.kind !== null).at(-1)?.t ?? -9);
  ctx.save();
  ctx.translate(plane.x, plane.y + bob);
  ctx.rotate(-plane.angle + (plane.stalled ? Math.sin(time * 40) * 0.07 : 0) + Math.sin(time * 55) * 0.09 * plane.rattled);
  if (rider) {
    ctx.save();
    ctx.rotate(rider.angle);
    ctx.scale(2 - rider.squash, rider.squash);
    drawFrog(ctx, {
      lean: Math.max(-1, Math.min(1, plane.angle * 1.8)),
      scared: plane.stalled || plane.rattled > 0.2,
      // Frogs love the rain, whatever it does to the plane.
      blissful: plane.wet > 0.25 || cheering,
      cheering,
      full: sinceCatch > TONGUE_SECONDS ? Math.max(0, 1 - (sinceCatch - TONGUE_SECONDS) / 0.5) : 0,
      open: sinceCatch < TONGUE_SECONDS,
      time,
    });
    ctx.restore();
  }
  ctx.lineJoin = 'round';
  // A thin dark edge keeps white paper readable on every wall colour.
  ctx.strokeStyle = '#26324a';
  ctx.lineWidth = 5;
  const wing: Point[] = [[31, 0], [-27, -17], [-15, 1]];
  const keel: Point[] = [[31, 0], [-15, 1], [-20, 14]];
  outline(ctx, wing);
  outline(ctx, keel);
  // Wet paper turns blue and drips.
  ctx.fillStyle = blend('#ffffff', '#86b4e6', plane.wet);
  polygon(ctx, wing);
  ctx.fillStyle = blend('#c3cee0', '#5b8cc7', plane.wet);
  polygon(ctx, keel);
  ctx.restore();
  if (plane.wet > 0.15) {
    ctx.fillStyle = '#4f9be8';
    for (let i = 0; i < 4; i++) {
      const u = (time * 1.6 + i * 0.27) % 1;
      circle(ctx, plane.x - 16 + i * 11 - u * 16, plane.y + bob + 14 + u * 44, 4 * plane.wet * (1 - u));
    }
  }
}

type CrashPose = { x: number; y: number; angle: number; rest: number; side: number };

/** After a crash: the frog still sits in the plane, but neither looks its best. It gets over it. */
function drawCrumple(ctx: Ctx, pose: CrashPose, time: number): void {
  const falling = pose.y < FLOOR - 20;
  const frog = recoveryPose(pose.rest);
  const { sad, beaming } = frog;
  ctx.save();
  ctx.translate(pose.x, pose.y);
  if (frog.phase === 'aboard') {
    ctx.save();
    ctx.rotate(pose.angle);
    ctx.scale(2 - frog.squash, frog.squash);
    drawFrog(ctx, { lean: falling ? 0 : 0.35, scared: falling, sad: sad && !falling, blissful: beaming, full: 0, open: false, time });
    ctx.restore();
    drawCrumpledPlane(ctx, pose.angle);
  } else {
    drawCrumpledPlane(ctx, pose.angle);
    ctx.scale(pose.side, 1);
    ctx.translate(frog.x, frog.y);
    ctx.rotate(frog.angle);
    ctx.scale(2 - frog.squash, frog.squash);
    const jumping = frog.phase === 'jump';
    if (jumping) drawFrogLegs(ctx, frog.angle < -0.1 ? 1 : Math.max(0, 1 - (frog.angle + 0.1) * 2));
    drawFrog(ctx, { ...EAGER, blissful: beaming, open: jumping, time });
    if (!jumping) drawFrogHaunch(ctx);
  }
  ctx.restore();
}

function drawCrumpledPlane(ctx: Ctx, angle: number): void {
  ctx.save();
  ctx.rotate(angle);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#26324a';
  ctx.lineWidth = 5;
  // The usual shape with its nose concertinaed and a wing bent.
  const wing: Point[] = [[22, 3], [25, -5], [17, -3], [14, -9], [4, -5], [-14, -12], [-22, -21], [-25, -9], [-15, 1]];
  const keel: Point[] = [[22, 3], [24, 9], [15, 7], [11, 12], [2, 8], [-8, 14], [-20, 14], [-15, 1]];
  outline(ctx, wing);
  outline(ctx, keel);
  ctx.fillStyle = '#ffffff';
  polygon(ctx, wing);
  ctx.fillStyle = '#c3cee0';
  polygon(ctx, keel);
  // Creases.
  polygon(ctx, [[17, -3], [14, -9], [9, 2]]);
  polygon(ctx, [[4, -5], [-4, -8], [-3, 2]]);
  polygon(ctx, [[-14, -12], [-22, -21], [-17, -6]]);
  ctx.restore();
}

function drawTrail(ctx: Ctx, trail: { x: number; y: number }[]): void {
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const u = i / trail.length;
    ctx.globalAlpha = u * 0.7;
    ctx.lineWidth = 1 + u * 4;
    const a = trail[i - 1]!;
    const b = trail[i]!;
    line(ctx, [[a.x, a.y], [b.x, b.y]]);
  }
  ctx.restore();
}

/** Wordless "press": a fingertip pushing down, with ripples. */
function drawHint(ctx: Ctx, x: number, y: number, time: number): void {
  const u = (time * 0.8) % 1;
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.globalAlpha = 1 - u;
  ctx.beginPath();
  ctx.arc(x, y, 18 + u * 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  circle(ctx, x, y, 17 - Math.sin(u * Math.PI) * 4);
  ctx.restore();
}

/** A phone turning on its side, which stands the frog on it upright. Seen the right way up by someone holding theirs upright. */
function drawTurningPhone(ctx: Ctx, x: number, y: number, time: number): void {
  const t = time % 2.8;
  const u = Math.min(1, Math.max(0, (t - 0.7) / 0.7));
  const turn = u * u * (3 - 2 * u);
  ctx.save();
  ctx.globalAlpha = Math.min(1, t / 0.25, (2.8 - t) / 0.25);
  ctx.translate(x, y);
  // From how the game is drawn to how the phone is held, then the turn itself.
  ctx.rotate(-Math.PI / 2 - (turn * Math.PI) / 2);
  ctx.fillStyle = '#26324a';
  box(ctx, -23, -40, 46, 80, 9);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  box(ctx, -18, -33, 36, 66, 4);
  ctx.fill();
  ctx.rotate(Math.PI / 2);
  ctx.translate(0, 12);
  ctx.scale(0.75, 0.75);
  drawFrog(ctx, { ...EAGER, time });
  drawFrogHaunch(ctx);
  ctx.restore();
}

function drawTitle(display: Display, shelfEnd: number, time: number, alpha: number): void {
  const { ctx, width, height, safe } = display;
  if (alpha === 0) return;
  // Beside the shelf if there's room, otherwise above it.
  const room = width - safe.right - shelfEnd;
  const beside = room > height * 0.9;
  const x = beside ? shelfEnd + room / 2 : width / 2;
  const size = Math.min(84, (beside ? room : width) / 7.2);
  const y = beside ? height * 0.4 : safe.top + Math.max(size * 1.9, height * 0.17);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.strokeStyle = FROG_DARK;
  ctx.lineWidth = size * 0.22;
  ctx.strokeText('Froggy Flight', x, y);
  ctx.fillStyle = '#d9f99d';
  ctx.fillText('Froggy Flight', x, y);
  if (alpha === 1) {
    const hintY = beside ? y + size * 1.55 : height - safe.bottom - height * 0.1;
    // Side by side with a phone to copy, if theirs is the wrong way round.
    drawHint(ctx, display.turned ? x - 48 : x, hintY, time);
    if (display.turned) drawTurningPhone(ctx, x + 56, hintY + 4, time);
  }
  ctx.restore();
}

/** The shelf by the first flight, with the terrarium the frog escaped from. */
function drawShelf(ctx: Ctx, scene: Scene, p: Palette, wake: Wake): void {
  const { x, y, w, h } = TERRARIUM;
  const pose = introPose(scene.intro ?? LAUNCH_SECONDS, scene.time);
  drawSolid(ctx, { kind: 'bookcase', ...SHELF }, p, scene.time, false, wake);
  ctx.save();
  ctx.lineCap = 'round';
  // Inside, from the back: misty glass, plants, soil and a pool.
  ctx.save();
  box(ctx, x, y, w, h, 12);
  ctx.clip();
  ctx.fillStyle = blend(p.wall, '#e6fff4', 0.62);
  ctx.fillRect(x, y, w, h);
  const leaf = (lx: number, angle: number, length: number, color: string) => {
    ctx.save();
    ctx.translate(lx, y + h - 24);
    ctx.rotate(angle + Math.sin(scene.time * 1.3 + lx) * 0.03);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-11, -length * 0.55, 0, -length);
    ctx.quadraticCurveTo(11, -length * 0.55, 0, 0);
    ctx.fill();
    ctx.restore();
  };
  for (const [lx, a, length] of [[20, -0.35, 62], [26, 0.05, 82], [32, 0.4, 58], [124, -0.3, 54], [131, 0.12, 70]] as const) {
    leaf(x + lx, a, length, length > 60 ? '#4dba78' : '#36995f');
  }
  ctx.fillStyle = '#8a5a3c';
  ctx.fillRect(x, y + h - 28, w, 28);
  ctx.fillStyle = '#6f452d';
  for (let i = 0; i < 9; i++) circle(ctx, x + 9 + i * 17, y + h - 10 - (i % 3) * 5, 3);
  ctx.fillStyle = '#6cc4f5';
  ctx.beginPath();
  ctx.ellipse(x + 112, y + h - 27, 25, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b9b4c7';
  for (const [sx, r] of [[84, 6], [140, 7]] as const) circle(ctx, x + sx, y + h - 27, r);
  ctx.restore();

  if (pose.frog.phase === 'home') {
    const { frog } = pose;
    ctx.save();
    ctx.translate(frog.x, frog.y);
    ctx.scale(2 - frog.squash, frog.squash);
    drawFrog(ctx, { ...EAGER, time: scene.time });
    drawFrogHaunch(ctx);
    ctx.restore();
  }

  // The front pane, the frame and the lid, which gets flung open.
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.3;
  polygon(ctx, [[x + 14, y + 74], [x + 58, y + 14], [x + 76, y + 14], [x + 14, y + 98]]);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 7;
  box(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.save();
  ctx.translate(x - 2, y - 5);
  // Overshoots, then falls back.
  ctx.rotate(-2.7 * (1 - (1 - pose.lid) ** 3));
  ctx.fillStyle = p.accent;
  box(ctx, 0, -7, w + 4, 12, 5);
  ctx.fill();
  ctx.fillStyle = p.solid;
  box(ctx, w / 2 - 13, -14, 30, 8, 4);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/** What the frog looks like when it isn't flying. */
const EAGER: FrogMood = { lean: 0.15, scared: false, blissful: false, full: 0, open: false, time: 0 };

/** Back legs in the air: tucked under at 0, stretched out behind at 1. They're hidden once it's in the plane. */
function drawFrogLegs(ctx: Ctx, stretch: number): void {
  const toward = (from: Point, to: Point): Point => [
    from[0] + (to[0] - from[0]) * stretch,
    from[1] + (to[1] - from[1]) * stretch,
  ];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // The far leg trails a little higher than the near one.
  for (const far of [true, false]) {
    const hip: Point = [-9, far ? -9 : -4];
    const knee = toward([0, -1], far ? [-24, -7] : [-20, 4]);
    const heel = toward([-12, 2], far ? [-37, -3] : [-33, 11]);
    const angle = (far ? 0.1 : 0.5) * stretch;
    for (const outline of [true, false]) {
      ctx.fillStyle = ctx.strokeStyle = outline ? FROG_DARK : far ? FROG_FAR : FROG;
      ctx.lineWidth = outline ? 11.5 : 6.5;
      line(ctx, [hip, knee, heel]);
      // Webbed feet, with the toes pointing back.
      ctx.save();
      ctx.translate(heel[0], heel[1]);
      ctx.rotate(-angle);
      ctx.lineWidth = outline ? 7.5 : 2.5;
      const reach = 6 + 7 * stretch;
      polygon(ctx, [[0, -1.5], [-reach, -5], [-reach - 2, 0], [-reach, 5], [0, 1.5]]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (const y of [-5, 0, 5]) {
        ctx.moveTo(0, 0);
        ctx.lineTo(-reach - (y === 0 ? 2 : 0), y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }
}

/** Sitting on the ground: a big thigh with the knee up, and a long foot flat beneath it. */
function drawFrogHaunch(ctx: Ctx): void {
  ctx.lineCap = 'round';
  for (const outline of [true, false]) {
    const grow = outline ? 2.5 : 0;
    ctx.fillStyle = ctx.strokeStyle = outline ? FROG_DARK : FROG;
    ctx.lineWidth = 4.5 + grow * 2;
    line(ctx, [[-13, 2], [5, 2]]);
    ctx.beginPath();
    ctx.ellipse(-9, -5.5, 10.5 + grow, 7 + grow, -0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hides the outline between the thigh and the foot.
  ctx.beginPath();
  ctx.ellipse(-11, -1, 5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** The plane on the shelf, and the frog on its way into it. */
function drawEscape(ctx: Ctx, scene: Scene, p: Palette): void {
  const t = scene.intro!;
  const { planeX, frog } = introPose(t, scene.time);
  ctx.save();
  ctx.translate(planeX, 0);
  if (planeX < -4) {
    // A shadow while it's still on the shelf.
    ctx.fillStyle = p.solid;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(-24, SHELF.y - 2, 50, 4);
    ctx.globalAlpha = 1;
  }
  drawPlane(ctx, scene, 0, frog.phase === 'aboard' ? frog : null);
  ctx.restore();
  if (frog.phase !== 'jump') return;
  ctx.save();
  ctx.translate(frog.x, frog.y);
  ctx.rotate(frog.angle);
  // Tucks its legs in before it lands.
  drawFrogLegs(ctx, frog.angle < -0.1 ? 1 : Math.max(0, 1 - (frog.angle + 0.1) * 2));
  drawFrog(ctx, { ...EAGER, open: true, time: scene.time });
  ctx.restore();
}

/** A fly buzzing over the plane, which makes off as the frog gives chase. */
function temptingPose(from: { x: number; y: number }, t: number, time: number): { x: number; y: number } {
  const u = Math.min(1, t / LAUNCH_SECONDS);
  const away = u * u * (3 - 2 * u);
  const x = -72 + Math.sin(time * 1.7) * 42;
  const y = SHELF.y - 103 + Math.sin(time * 3.4) * 15;
  return { x: x + (from.x - x) * away, y: y + (from.y - y) * away };
}

/** Top left, where a thumb is least likely to be. Sizes are in screen pixels. */
const pauseButton = ({ safe }: Display) => ({ x: safe.left + 38, y: safe.top + 38, r: 21 });

export function onPauseButton(display: Display, x: number, y: number): boolean {
  const button = pauseButton(display);
  // Easier to hit than it looks.
  return Math.hypot(x - button.x, y - button.y) < button.r + 17;
}

const soundButton = ({ safe, width }: Display) => ({ x: width - safe.right - 38, y: safe.top + 38, r: 21 });

export function onSoundButton(display: Display, x: number, y: number): boolean {
  const button = soundButton(display);
  return Math.hypot(x - button.x, y - button.y) < button.r + 17;
}

/** A ring around the button that pressing would use. */
function drawChosen(ctx: Ctx, { x, y, r }: { x: number; y: number; r: number }): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r + 3.5, 0, Math.PI * 2);
  ctx.strokeStyle = FROG_DARK;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = '#ffd43b';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
}

/** A loudspeaker, with waves coming out of it or a line through it. */
function drawSoundButton(display: Display, p: Palette, on: boolean): void {
  const { ctx } = display;
  const { x, y, r } = soundButton(display);
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = p.solid;
  circle(ctx, x, y, r);
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.lineCap = ctx.lineJoin = 'round';
  polygon(ctx, [[x - 11, y - 3.5], [x - 6.5, y - 3.5], [x - 1, y - 8.5], [x - 1, y + 8.5], [x - 6.5, y + 3.5], [x - 11, y + 3.5]]);
  if (on) {
    for (const reach of [5, 9.5]) {
      ctx.beginPath();
      ctx.arc(x + 0.5, y, reach, -0.8, 0.8);
      ctx.stroke();
    }
  } else {
    line(ctx, [[x + 4, y - 4], [x + 11, y + 4]]);
    line(ctx, [[x + 11, y - 4], [x + 4, y + 4]]);
  }
  ctx.restore();
}

const musicButton = (display: Display) => {
  const { x, y, r } = soundButton(display);
  return { x: x - 56, y, r };
};

export function onMusicButton(display: Display, x: number, y: number): boolean {
  const button = musicButton(display);
  return Math.hypot(x - button.x, y - button.y) < button.r + 7;
}

/** A pair of notes, crossed out when the music is off. */
function drawMusicButton(display: Display, p: Palette, on: boolean): void {
  const { ctx } = display;
  const { x, y, r } = musicButton(display);
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = p.solid;
  circle(ctx, x, y, r);
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [nx, ny] of [[-6, 7], [6, 4.5]] as const) {
    ctx.beginPath();
    ctx.ellipse(x + nx, y + ny, 4, 3.1, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  line(ctx, [[x - 2.6, y + 6], [x - 2.6, y - 7], [x + 9.4, y - 9.5], [x + 9.4, y + 3.5]]);
  if (!on) {
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 7;
    line(ctx, [[x - 11, y - 10], [x + 11, y + 11]]);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    line(ctx, [[x - 11, y - 10], [x + 11, y + 11]]);
  }
  ctx.restore();
}

function drawPauseButton(display: Display, p: Palette): void {
  const { ctx } = display;
  const { x, y, r } = pauseButton(display);
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = p.solid;
  circle(ctx, x, y, r);
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = '#ffffff';
  for (const side of [-1, 1]) {
    box(ctx, x + side * 5.5 - 2.5, y - 8, 5, 16, 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPaused({ ctx, width, height }: Display): void {
  ctx.save();
  ctx.fillStyle = '#14161f';
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;
  const r = Math.min(58, height * 0.15);
  ctx.translate(width / 2, height / 2);
  ctx.fillStyle = FROG_DARK;
  circle(ctx, 0, 0, r + 6);
  ctx.fillStyle = FROG;
  circle(ctx, 0, 0, r);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = r * 0.16;
  ctx.lineJoin = 'round';
  const play: Point[] = [[-r * 0.24, -r * 0.38], [r * 0.42, 0], [-r * 0.24, r * 0.38]];
  polygon(ctx, play);
  outline(ctx, play);
  ctx.restore();
}

function drawScore({ ctx, width, safe }: Display, scene: Scene, p: Palette): void {
  const x = width / 2;
  const y = safe.top + 18;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  // Outlined, so it stays readable over any room.
  ctx.lineJoin = 'round';
  ctx.strokeStyle = p.solid;
  // It turns gold, with a hop, on beating the best score.
  ctx.fillStyle = scene.cheer ? '#ffd43b' : '#ffffff';
  const hop = scene.cheer ? Math.round(18 * Math.max(0, 1 - scene.cheer.since * 2.5)) : 0;
  const ended = scene.crashTime !== null;
  const waiting = scene.intro !== null;
  if (!waiting) {
    ctx.font = `800 ${ended ? 60 : 40 + hop}px ${FONT}`;
    ctx.lineWidth = 8;
    ctx.strokeText(String(scene.score), x, y);
    ctx.fillText(String(scene.score), x, y);
  }
  if (!ended && !waiting && scene.run.streak > 0) {
    // One little fly per bug in the streak.
    const count = Math.min(scene.run.streak, MAX_STREAK);
    for (let i = 0; i < count; i++) {
      const px = x + (i - (count - 1) / 2) * 24;
      ctx.fillStyle = p.solid;
      circle(ctx, px, y + 57, 11);
      ctx.fillStyle = '#ffffff';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(px + side * 4, y + 53, 3, 5.5, side * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = p.bright;
      circle(ctx, px, y + 59, 4.5);
    }
    ctx.strokeStyle = p.solid;
  }
  if ((ended || scene.intro === 0) && scene.best > 0) {
    const by = y + (ended ? 72 : 0);
    ctx.font = `700 24px ${FONT}`;
    ctx.lineWidth = 6;
    const text = String(scene.best);
    const crownX = x - ctx.measureText(text).width / 2 - 12;
    ctx.strokeText(text, x + 10, by);
    ctx.fillText(text, x + 10, by);
    // A crown marks the best score, as gold as beating it.
    const crown: Point[] = [[-11, 19], [-13, 4], [-6, 10], [0, 1], [6, 10], [13, 4], [11, 19]].map(([cx, cy]) => [crownX + cx!, by + cy!]);
    outline(ctx, crown);
    ctx.fillStyle = '#ffd43b';
    polygon(ctx, crown);
  }
}
