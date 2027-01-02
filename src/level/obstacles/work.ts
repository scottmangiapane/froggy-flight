import { mix } from '../../maths.ts';
import { HOOP } from '../../world/gadgets/busy.ts';
import { KID } from '../../world/gadgets/playroom.ts';
import { BENCH, CANOE } from '../../world/gadgets/workshop.ts';
import { TOSS } from '../../world/performers.ts';
import { CEILING, FLOOR, LOOKS, SEAT } from '../../world/space.ts';
import { addBed, addLamp, addPerson, addTable, COUNTER, type Obstacle, varied } from './kit.ts';

/** Obstacles for workshops, gyms and offices. */

const fanOnTable = (pattern: 'headwind' | 'tailwind'): Obstacle['build'] => ({ w, d, rng, range, bug, vent, finish }) => {
  const x = vent(120);
  const reach = 360;
  const against = pattern === 'headwind';
  const fanX = against ? x + reach : x;
  const y = range(415, 470);
  const r = 46;
  w.solids.push({ kind: 'fan', x: fanX, y: y - r, w: r * 2, h: r * 2 });
  addTable(w, fanX - 24, y + r + 12, r * 2 + 48);
  w.fans.push({
    x: against ? x : x + r * 2,
    y: y - 80,
    w: reach,
    h: 160,
    up: 0,
    push: against ? -mix(110, 150, d) : 190,
    period: d > 0.5 && rng() < 0.6 ? 2.6 : 0,
  });
  if (against) bug(fanX + r, y - r - 85);
  else bug(x + r * 2 + 240, y);
  finish(x + reach + r * 2, 110);
};

export const WORK_OBSTACLES = {
  canoe: {
    tiring: true,
    low: true,
    middle: true,
    build({ w, d, range, bug, vent, gadget, finish }) {
      // Over whoever's holding the rope, then under what they've let go of.
      const x = vent() + 80 + CANOE.person;
      const bottom = range(mix(365, 395, d), mix(415, 450, d));
      gadget('canoe', x, bottom, bottom - (CEILING + 104));
      bug(x + 210, bottom + range(20, 60));
      // It's a long way since the last vent.
      w.hadVent = false;
      finish(x + CANOE.half + 20);
    },
  },
  toolbox: {
    build({ w, d, range, bug, vent, gadget, finish }) {
      // Always a vent. Its springs stay up, so after a low lamp there'd be no way over.
      const x = vent() + 100;
      const y = FLOOR - 100;
      addTable(w, x - 85, y, 170);
      gadget('toolbox', x, y, range(138, mix(158, 188, d)));
      bug(x + 190, range(340, 410));
      finish(x + 100);
    },
  },
  pigeons: {
    middle: true,
    build({ range, bug, vent, gadget, finish }) {
      const x = vent(undefined, true) + 230;
      gadget('pigeons', x, FLOOR, 0);
      bug(x + 210, range(350, 430));
      finish(x + 110);
    },
  },
  workbench: {
    gentle: true,
    pairs: true,
    build({ range, bug, vent, gadget, finish }) {
      const x = vent() + BENCH.half + 40;
      gadget('workbench', x, FLOOR, 0);
      bug(x + 40, FLOOR - range(225, 270));
      finish(x + BENCH.half);
    },
  },
  sawyer: {
    build({ d, range, bug, vent, gadget, finish }) {
      const x = vent() + 120;
      gadget('sawyer', x, FLOOR, 0, mix(4, 3.3, d));
      bug(x + 220, range(400, 450));
      finish(x + 270);
    },
  },
  chinups: {
    low: true,
    middle: true,
    build({ w, d, rng, range, bug, vent, finish, isNew }) {
      // You have to dive under it, which takes about 500 along if you've just climbed over something or ridden a vent.
      const last = w.vents.at(-1);
      const start = vent(450, !!last && w.cursor - last.x - last.w < 330);
      const x = start + (w.hadVent ? 120 : 330);
      const count = !isNew && d > 0.35 && rng() < 0.6 ? 2 : 1;
      const bar = CEILING + mix(34, 40, d);
      const look = Math.floor(rng() * LOOKS);
      for (let i = 0; i < count; i++) {
        const period = mix(3.2, 2.5, d);
        w.performers.push({ kind: 'chinups', x: x + i * 200, y: bar, period, phase: rng(), look: (look + i * 111) % LOOKS, startledAt: -9 });
      }
      bug(x + (count - 1) * 100, range(520, 570));
      finish(x + (count - 1) * 200 + 70, mix(190, 100, d));
    },
  },
  bench: {
    build({ w, d, rng, range, bug, vent, finish, isNew }) {
      const x = vent() + 150;
      const period = mix(3, 2.3, d);
      w.performers.push({ kind: 'bench', x, y: FLOOR - 96, period, phase: rng(), look: Math.floor(rng() * LOOKS), startledAt: -9 });
      // Later on, something overhead means timing the bar instead of clearing it.
      if (!isNew && rng() < d) addLamp(w, x, range(244, 254));
      else bug(x, range(295, 340));
      finish(x + 120);
    },
  },
  painter: {
    build({ d, range, bug, vent, busy, finish }) {
      const x = vent() + 80;
      busy('painter', x, FLOOR - 167, mix(3, 2.4, d));
      bug(x + 190, range(310, 390));
      finish(x + 130);
    },
  },
  screen: {
    tiring: true,
    low: true,
    middle: true,
    build({ w, d, range, bug, vent, gadget, finish }) {
      // Somebody's presentation is about to start.
      const x = vent(undefined, true) + 330;
      const bottom = range(mix(350, 385, d), mix(385, 435, d));
      gadget('screen', x, bottom, 0);
      bug(x + 60, bottom + range(60, 90));
      w.hadVent = false;
      finish(x + 125, mix(190, 110, d));
    },
  },
  tosser: {
    build({ w, d, range, bug, vent, busy, finish }) {
      const x = vent() + 10;
      const px = x + 28 + TOSS;
      w.solids.push({ kind: 'bin', x, y: FLOOR - 74, w: 56, h: 74 });
      w.solids.push({ kind: 'seat', x: px - 42, y: SEAT, w: 84, h: FLOOR - SEAT, look: 1 });
      busy('tosser', px, 512, mix(2.6, 2.1, d));
      // Under the arc, but high enough to be on the way over the thrower's head.
      bug(x + 190, range(365, 410));
      finish(px + 60);
    },
  },
  runner: {
    build({ w, rng, range, bug, vent, finish }) {
      const x = vent() + 120;
      w.performers.push({ kind: 'runner', x, y: FLOOR - 197, period: 1, phase: 0, look: Math.floor(rng() * LOOKS), startledAt: -9 });
      bug(x + 200, range(340, 420));
      finish(x + 120);
    },
  },
  rack: {
    gentle: true,
    build({ w, d, rng, range, bug, vent, finish }) {
      const x = vent(undefined, true);
      const shelves = d > 0.3 && rng() < 0.5 ? 3 : 2;
      const width = range(180, 260);
      const h = shelves * 62 + 8;
      w.solids.push({ kind: 'rack', x, y: FLOOR - h, w: width, h });
      bug(x + width / 2, FLOOR - h - 85);
      finish(x + width);
    },
  },
  bag: {
    low: true,
    middle: true,
    build({ w, d, rng, range, bug, vent, finish }) {
      const x = vent(230, true);
      const length = range(mix(136, 161, d), mix(171, 206, d));
      w.swings.push({ kind: 'bag', x, length, swing: mix(0.35, 0.6, d), period: mix(3.4, 2.7, d), phase: rng() });
      bug(x, CEILING + length + 130);
      finish(x + 120, 130);
    },
  },
  hoops: {
    build({ w, d, range, bug, vent, gadget, finish }) {
      const x = vent() + HOOP + 60;
      gadget('hoops', x, FLOOR - 167, 0, mix(3.4, 2.8, d));
      // It's a long way since the last vent, so there's one under the shot to climb over the player with.
      w.vents.push({ x: x - 250, w: 140, strength: mix(430, 400, d) });
      // Under the shot, like the office's.
      bug(x - 175, range(345, 385));
      finish(x + 60);
    },
  },
  server: {
    low: true,
    middle: true,
    build({ d, range, bug, vent, stray, finish }) {
      // It aims wherever you are, so no height is safe, and there's room to see a few coming.
      const x = vent() + 330;
      stray('server', x, mix(1.05, 0.72, d));
      bug(x + 150, range(330, 410));
      finish(x + 50);
    },
  },
  drone: {
    build({ w, d, range, bug, vent, gadget, finish }) {
      // The child runs off as you get near, so this needs a clear floor for as far as they'll go.
      const x = vent() + 60;
      const run = KID.seconds * KID.speed;
      gadget('drone', x, range(300, 370), range(40, mix(45, 65, d)), mix(4.4, 3.4, d));
      // Far enough on that there has to be another way up.
      w.vents.push({ x: x + run * 0.55, w: 140, strength: mix(430, 400, d) });
      bug(x + run + 130, range(340, 420));
      finish(x + run + 110);
    },
  },
  skipper: {
    build({ d, range, bug, vent, gadget, finish }) {
      const x = vent() + 60;
      gadget('skipper', x, FLOOR - 167, 0, mix(1.7, 1.35, d));
      bug(x + 150, range(300, 390));
      finish(x + 70);
    },
  },
  desk: {
    pairs: true,
    build({ w, d, rng, range, bug, vent, finish, isNew }) {
      const x = vent();
      const y = 512;
      const worker = !isNew && d > 0.15 && rng() < 0.65;
      const width = worker ? 350 : 260;
      addTable(w, x, y, width);
      w.solids.push({ kind: 'monitor', x: x + 40, y: y - 112, w: 142, h: 112, look: Math.floor(rng() * LOOKS) });
      if (worker) {
        const px = x + 262;
        w.solids.push({ kind: 'seat', x: px - 42, y: SEAT, w: 84, h: FLOOR - SEAT, look: 1 });
        addPerson(w, px, y, Math.floor(rng() * LOOKS), { standing: false, grabs: true, walk: 0 });
      }
      // An empty chair, pushed back from the desk.
      const chairX = x + width + mix(150, 190, d);
      if (!worker) addBed(w, 'chair', chairX, 130);
      const end = worker ? x + width : chairX + 130;
      bug(end + 70, range(305, 375));
      finish(end + 70, 130);
    },
  },
  chairs: {
    build({ w, d, range, bug, vent, finish }) {
      const x = vent(undefined, true) + 50;
      const step = 130 + mix(230, 260, d);
      for (const i of [0, 1]) {
        addBed(w, 'chair', x + i * step, 130);
        bug(x + i * step + 230, range(365, 420));
      }
      finish(x + step + 220, 150);
    },
  },
  printer: {
    build({ w, d, rng, range, bug, vent, counter, finish }) {
      const x = vent(undefined, true);
      const y = COUNTER - 46;
      counter(x, 200);
      w.solids.push({ kind: 'printer', x: x + 40, y, w: 120, h: 46 });
      w.toasters.push({ kind: 'paper', x: x + 100, y, period: mix(3.4, 2.7, d), phase: rng(), ...varied(w, d) });
      bug(x + 100, range(280, 375));
      finish(x + 200);
    },
  },
  filing: {
    gentle: true,
    pairs: true,
    build({ w, rng, bug, vent, maybeCat, finish }) {
      const x = vent();
      const count = rng() < 0.5 ? 2 : 3;
      const first = 2 + Math.floor(rng() * 2);
      for (let i = 0; i < count; i++) {
        const h = (i % 2 === 0 ? first : 5 - first) * 72 + 10;
        w.solids.push({ kind: 'filing', x: x + i * 92, y: FLOOR - h, w: 92, h });
      }
      maybeCat(x + 46, FLOOR - first * 72 - 10);
      bug(x + count * 46, FLOOR - 330);
      finish(x + count * 92);
    },
  },
  cooler: {
    gentle: true,
    pairs: true,
    build({ w, bug, vent, finish }) {
      const x = vent(undefined, true);
      w.solids.push({ kind: 'cooler', x, y: FLOOR - 214, w: 70, h: 214 });
      bug(x + 35, FLOOR - 300);
      finish(x + 70);
    },
  },
  headwind: {
    build: fanOnTable('headwind'),
  },
  tailwind: {
    build: fanOnTable('tailwind'),
  },
} satisfies Record<string, Obstacle>;
