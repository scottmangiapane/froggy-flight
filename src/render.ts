import { drawClutter, isClutter } from './draw-garage.ts';
import { backdrop, DEPTH, drift, hasRoom, lookAhead } from './backdrop.ts';
import type { Display } from './display.ts';
import { bugNear, drawBird, drawBug, drawCat, drawMouse } from './draw-animals.ts';
import { drawBed } from './draw-beds.ts';
import { drawDecor } from './draw-decor.ts';
import { drawCrumple, drawPlane, drawTongue, drawTrail } from './draw-frog.ts';
import { drawGlobe, drawPlant, drawShower, drawSolid, drawSwing } from './draw-furniture.ts';
import { drawGadget, drawGadgetBehind } from './draw-gadgets.ts';
import {
  drawAgain, drawChosen, drawConfetti, drawFullScreenButton, drawMusicButton, drawPauseButton, drawOver, drawPaused, drawPopups, drawScore, drawSoundButton, fullScreenButton, musicButton, soundButton } from './draw-interface.ts';
import {
  drawAir, drawPullCord, drawSockPup, drawSockPupPaws, drawSteam, drawStove, drawToast, drawToasterGlow, drawVacuum, drawVent,
} from './draw-machines.ts';
import { drawDoor, drawGlasshouse, drawOutside, drawWeather, glassSky } from './draw-outside.ts';
import { drawChair, drawPersonArm, drawPersonBody, type Watched } from './draw-people.ts';
import { drawDishwasherBody, drawDishwashing, drawDominoes, drawFreshPaint, drawPerformer } from './draw-performers.ts';
import { drawEscape, drawHint, drawShelf, drawTitle, temptingPose } from './draw-title.ts';
import { drawGust, drawMirror, drawWindow } from './draw-windows.ts';
import { LAUNCH_SECONDS, LAUNCH_SPEED, SHELF } from './intro.ts';
import { blend, type Palette, paletteFor } from './palettes.ts';
import { scaleOf, type Scene, viewOf, type Wake } from './scene.ts';
import { circle, type Ctx, type Point, oval, polygon } from './shapes.ts';
import { birdPose, bugPose, CEILING, dominoEnd, fanPower, FLOOR, gustPower, type Room, roomAt, WORLD_HEIGHT, WORLD_TOP } from './world.ts';

/** Draws everything, from the back to the front. */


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
  const middle = (left + right) / 2;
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
  // the plane never turns back, and only stops out in the garden.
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
    if (visible(m.x, m.x + m.w) && hasRoom(world, m)) drawMirror(ctx, { ...m, x: m.x + drift(m.x + m.w / 2, middle) }, paletteAt(m.x), scene);
  }
  for (const p of world.plants) {
    if (!visible(p.x - 120, p.x + 120) || !hasRoom(world, p)) continue;
    ctx.save();
    ctx.translate(drift(p.x, middle), 0);
    if (isClutter(p)) drawClutter(ctx, p, paletteAt(p.x), darkAt(p.x));
    else drawPlant(ctx, p, paletteAt(p.x), darkAt(p.x), time, wake);
    ctx.restore();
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
    if (visible(g.x - 320, g.x + 320)) drawGadgetBehind(ctx, g, lightAt(g.x), drift(g.x, middle));
  }
  for (const m of world.mice) {
    if (visible(m.x - 150, m.x + 60)) drawMouse(ctx, m, paletteAt(m.x), world.time, watched.x);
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

  lookAhead(world, right + 140);

  drawTrail(ctx, scene.trail);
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
  drawOver(display, scene);
  if (scene.crashTime !== null) {
    // The frog keeps its colours.
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-left + Math.sin(time * 90) * shake, -top + Math.cos(time * 77) * shake);
    drawCrumple(ctx, scene.crashPose, time);
    ctx.restore();
  }
  drawScore(display, scene, palette);
  drawAgain(display, scene);
  if (scene.intro !== null) {
    const shelfEnd = (SHELF.x + SHELF.w - left) * scale;
    drawTitle(display, shelfEnd, time, Math.max(0, 1 - scene.intro / 0.3));
  }
  // Nothing happens on a lily pad until there's a press.
  if (plane.resting > 2.6 && !scene.paused && scene.crashTime === null) drawHint(ctx, width * 0.62, height - display.safe.bottom - height * 0.16, time);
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
    if (scene.fullScreen !== null) drawFullScreenButton(display, palette, scene.fullScreen);
    if (scene.chosen) drawChosen(ctx, { fullScreen: fullScreenButton, music: musicButton, sound: soundButton }[scene.chosen](display));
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

  // Whatever's on the wall is squeezed towards the middle of the view, which makes it go by slower.
  const middle = (left + right) / 2;
  const behind = (draw: (x0: number, x1: number) => void) => {
    ctx.save();
    ctx.translate(middle * DEPTH, 0);
    ctx.scale(1 - DEPTH, 1);
    draw((x0 - middle * DEPTH) / (1 - DEPTH), (x1 - middle * DEPTH) / (1 - DEPTH));
    ctx.restore();
  };

  if (room.theme === 'kitchen' || room.theme === 'bathroom' || room.theme === 'laundry') behind((x0, x1) => {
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
  });

  if (room.theme === 'greenhouse') {
    // Glass from floor to ceiling, with the same storm beyond it as everywhere else.
    drawGlasshouse(ctx, p, [x0, x1, y0], left, right, dark, time, world.time);
    ctx.fillStyle = glassFrame(p, dark);
    behind((x0, x1) => {
      for (let i = Math.floor(x0 / 215); i * 215 < x1; i++) ctx.fillRect(i * 215, y0, 13, FLOOR - y0);
    });
    for (const y of [CEILING + 120, FLOOR - 150]) ctx.fillRect(x0, y, x1 - x0 + 1, 11);
  } else if (room.theme === 'attic') behind((x0, x1) => {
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
  });

  if (!['kitchen', 'bathroom', 'laundry', 'greenhouse', 'attic'].includes(room.theme)) {
    // Skirting board, behind everything.
    ctx.fillStyle = p.decor2;
    ctx.fillRect(x0, FLOOR - 24, x1 - x0 + 1, 24);
    ctx.fillStyle = p.decor;
    ctx.fillRect(x0, FLOOR - 28, x1 - x0 + 1, 5);
  }

  if (room.theme === 'garage') {
    // The bottom of the wall is painted, with a chequered stripe along the top.
    ctx.fillStyle = blend(p.wall, p.decor2, 0.6);
    ctx.fillRect(x0, FLOOR - 152, x1 - x0 + 1, 124);
    ctx.fillStyle = p.decor2;
    ctx.fillRect(x0, FLOOR - 172, x1 - x0 + 1, 24);
    ctx.fillStyle = p.decor;
    behind((x0, x1) => {
      for (let i = Math.floor(x0 / 12); i * 12 < x1; i++) ctx.fillRect(i * 12, FLOOR - 172 + (((i % 2) + 2) % 2) * 12, 12, 12);
    });
  }

  // Against the night, a room's own colours would look solid enough to hit.
  const sky = glassSky(p, dark);
  const faded = room.theme === 'greenhouse' && !dark ? { ...p, decor: blend(p.decor, sky, 0.5), decor2: blend(p.decor2, sky, 0.5) } : p;
  for (const { kind, x, drop, area } of backdrop(world, room, x0 - 120, x1 + 120)) {
    const by = drift((area[0] + area[2]) / 2, middle);
    // A mirror has to know where it really is.
    const mirror = kind === 'gymMirror';
    ctx.save();
    ctx.translate(mirror ? 0 : by, drop);
    drawDecor(ctx, mirror ? x + by : x, kind, faded, dark, scene);
    ctx.restore();
  }

  behind((x0, x1) => drawCeiling(ctx, room, p, dark, x0, x1, y0));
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
  } else if (theme === 'garage') {
    // Slabs of concrete, with stains that never came out.
    ctx.fillStyle = light;
    ctx.fillRect(x0, FLOOR, w, 6);
    ctx.fillStyle = blend(p.floor, '#1b1b2f', 0.1);
    across(410, (x, i) => {
      oval(ctx, x + 130 + ((i * 53) % 90), FLOOR + 34, 58, 9);
      oval(ctx, x + 196 + ((i * 53) % 90), FLOOR + 48, 20, 4);
    });
    ctx.fillStyle = deep;
    across(300, (x) => ctx.fillRect(x, FLOOR, 6, y1 - FLOOR));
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
