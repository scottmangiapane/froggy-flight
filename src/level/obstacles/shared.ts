import { mix } from '../../maths.ts';
import { BED_KINDS, type Solid } from '../../world/furniture.ts';
import { AIRER } from '../../world/gadgets/laundry.ts';
import { LADDER } from '../../world/gadgets/overhead.ts';
import { CEILING, FLOOR, LOOKS, type Theme } from '../../world/space.ts';
import { addBed, addCeilingFan, addHanging, addLamp, addPerson, addTable, addUnder, type Obstacle, TRINKETS } from './kit.ts';

/** Obstacles found in all sorts of rooms. */

const cushion = (pattern: 'bed' | 'sofa' | 'foam'): Obstacle['build'] => ({ w, range, bug, maybeCat, finish }) => {
  // No vent: the bounce is the way back up.
  const x = w.cursor + 60;
  const small = pattern === 'foam';
  const width = addBed(w, pattern, x, small ? 230 : range(300, 380));
  // At the far end, so there's still room to land.
  if (!small) maybeCat(x + width - 50, FLOOR - BED_KINDS[pattern].height, 0.3);
  bug(x + width + 90, range(365, 420));
  finish(x + width + 90, 170);
};

const seats = (pattern: 'armchairs' | 'beanbags'): Obstacle['build'] => ({ w, d, range, bug, finish }) => {
  // Hop from one to the next.
  const kind = pattern === 'armchairs' ? 'armchair' : 'beanbag';
  const width = 170;
  const step = width + mix(230, 270, d);
  const count = d > 0.5 ? 3 : 2;
  let x = w.cursor + 60;
  for (let i = 0; i < count; i++) {
    addBed(w, kind, x, width);
    bug(x + width + (step - width) / 2, range(420, 460));
    x += step;
  }
  finish(x - step + width, 220);
};

const perched = (pattern: 'bird' | 'birds'): Obstacle['build'] => ({ w, rng, range, bug, vent, finish }) => {
  const x = vent(0, true) + 480;
  const perch = range(245, 315);
  w.birds.push({ x, y: perch, offset: 0, t: -1, targetY: 0, fledAt: -1 });
  // The second one covers the obvious way out.
  if (pattern === 'birds') {
    const offset = rng() < 0.5 ? -120 : 120;
    w.birds.push({ x: x + 150, y: perch + 40, offset, t: -1, targetY: 0, fledAt: -1 });
  }
  bug(x - 120, range(325, 455));
  finish(x, pattern === 'birds' ? 190 : 60);
};

const floating = (pattern: 'balloons' | 'bubbles'): Obstacle['build'] => ({ d, rng, range, bug, vent, gadget, finish }) => {
  // Popping each one lifts you towards the next.
  const x = vent(undefined, true);
  const count = 5 + Math.floor(rng() * 3);
  const middle = range(330, 420);
  const [kind, step] = pattern === 'balloons' ? ['balloon', 125] as const : ['bubble', 112] as const;
  for (let i = 0; i < count; i++) {
    gadget(kind, x + i * step, middle + Math.sin(i * 1.1 + middle) * 72, kind === 'balloon' ? 29 : range(18, 30));
  }
  bug(x + count * step, middle);
  finish(x + count * step, mix(210, 130, d));
};

/** Something tall for each kind of room, and how wide it is. */
const TALL: Partial<Record<Theme, readonly [kind: Solid['kind'], width: number]>> = {
  bedroom: ['wardrobe', 170], kitchen: ['fridge', 136], music: ['speaker', 108], office: ['cooler', 70],
  bathroom: ['cabinet', 170], greenhouse: ['planter', 104],
};

export const SHARED_OBSTACLES = {
  hanging: {
    low: true,
    gentle: true,
    middle: true,
    build({ w, d, rng, range, bug, vent, finish, lowEnough }) {
      // Room to duck after the vent's lift: more than for a lamp, as these are wider.
      const bottom = lowEnough(range(mix(300, 375, d), mix(345, 445, d)));
      const x = vent(undefined, true) + 175 + Math.max(0, bottom - 370) * 1.2;
      const wider = addHanging(w, x + 95, bottom, true);
      addUnder(w, x + 95 + wider / 2, bottom, d);
      if (rng() < 0.5) bug(x + 95 + wider / 2, bottom + range(75, 105));
      else bug(x + 270 + wider, bottom + range(70, 110));
      finish(x + 190 + wider, mix(190, 90, d));
    },
  },
  weave: {
    low: true,
    middle: true,
    build({ w, d, range, bug, vent, finish }) {
      // Down under one, then straight up over the other, so no height does for both.
      const bottom = range(mix(350, 370, d), mix(380, 410, d));
      const x = vent() + 175;
      const wider = addHanging(w, x + 95, bottom, true);
      const height = range(mix(225, 265, d), mix(250, 300, d));
      const { theme } = w.rooms[w.rooms.length - 1]!;
      const [kind, width] = TALL[theme] ?? ['bookcase', 110];
      const at = x + 190 + wider + mix(330, 270, d);
      w.solids.push({ kind, x: at, y: FLOOR - height, w: width, h: height, look: Math.floor(at) % 4 });
      // Ducking takes most of a slow plane's height, so there's a vent in the gap to climb out on.
      w.vents.push({ x: at - 170, w: 140, strength: mix(430, 400, d) });
      bug(x + 215 + wider, bottom + range(60, 85));
      // It's a long way since the first vent.
      w.hadVent = false;
      finish(at + width);
    },
  },
  ladder: {
    tiring: true,
    low: true,
    middle: true,
    build({ w, d, range, bug, vent, gadget, finish }) {
      const x = vent(undefined, true) + 210;
      const foot = range(mix(345, 385, d), mix(385, 435, d));
      gadget('ladder', x, foot, 0);
      const end = x + (foot - CEILING) / Math.tan(LADDER.slope);
      bug(end + 60, foot + range(20, 60));
      w.hadVent = false;
      finish(end + 40, mix(190, 110, d));
    },
  },
  yoyo: {
    low: true,
    build({ d, range, bug, vent, gadget, finish }) {
      const x = vent(undefined, true) + 200;
      const bottom = range(mix(330, 370, d), mix(370, 400, d));
      gadget('yoyo', x, bottom, 0, mix(3.4, 2.8, d));
      bug(x + 150, bottom + range(20, 70));
      finish(x + 70, mix(210, 130, d));
    },
  },
  airer: {
    tiring: true,
    low: true,
    middle: true,
    build({ w, d, range, bug, vent, gadget, finish }) {
      // Always has its own vent, as it's long and pushes planes low.
      const x = vent() + 230 + AIRER.half;
      const [middle, swing] = [range(mix(350, 368, d), mix(365, 382, d)), mix(26, 44, d)];
      gadget('airer', x, middle, swing, mix(4.6, 3.8, d));
      bug(x + 170, middle + range(50, 80));
      // It's a long way since the last vent.
      w.hadVent = false;
      finish(x + AIRER.basket + AIRER.wide, mix(190, 110, d));
    },
  },
  swarm: {
    build({ rng, range, bug, vent, finish }) {
      const x = vent();
      const y = range(280, 380);
      const count = 3 + Math.floor(rng() * 2);
      // Falls away along a natural dive.
      const drop = range(15, 38);
      for (let i = 0; i < count; i++) bug(x + i * 170, y + i * drop);
      finish(x + (count - 1) * 170, 200);
    },
  },
  table: {
    gentle: true,
    pairs: true,
    build({ w, d, rng, range, bug, vent, finish }) {
      const x = vent(undefined, true, true);
      const y = range(mix(440, 425, d), mix(490, 470, d));
      const width = range(220, 320);
      addTable(w, x, y, width);
      const cat = w.seen.has('cat') && rng() < d;
      if (cat) w.cats.push({ x: x + width * 0.6, y, jump: range(70, 120), t: -1 });
      // Past the far end, for swooping down to.
      if (cat || rng() < 0.4) bug(x + width + 150, y - 10);
      else bug(x + width / 2, y - 110);
      finish(x + width);
    },
  },
  lamp: {
    low: true,
    gentle: true,
    middle: true,
    build({ w, d, rng, range, bug, vent, finish, isNew, lowEnough }) {
      // Room to duck after the vent's lift, then a shorter wait for the next one.
      const bottom = lowEnough(range(mix(285, 370, d), mix(355, 440, d)));
      // With no vent, whatever came before may have left planes at the ceiling, so there's longer to come down.
      const x = vent(undefined, true) + (w.hadVent ? 100 : 200) + Math.max(0, bottom - 390) * 1.2;
      addLamp(w, x + 55, bottom);
      addUnder(w, x + 55, bottom, d);
      // A pull cord for the lights: always on the first lamp, then on most.
      if (isNew || rng() < 0.7) {
        w.cords.push({ x: x + 55, top: bottom, bottom: bottom + 78, pulledAt: -9 });
      }
      // Moths circle the lamp, tempting you close to it.
      if (isNew || rng() < 0.6) bug(x + 55, bottom + 10, 'moth');
      else bug(x + 175, bottom + 85);
      finish(x + 110, mix(190, 200, d));
    },
  },
  cat: {
    build({ w, d, rng, range, bug, vent, finish }) {
      const x = vent(undefined, true);
      if (rng() < 0.65) {
        // Up a cat tree, where it's much harder to ignore.
        const y = FLOOR - range(110, 180);
        w.solids.push({ kind: 'post', x: x + 48, y: y + 14, w: 24, h: FLOOR - y - 14 });
        w.solids.push({ kind: 'perch', x, y, w: 120, h: 16 });
        w.cats.push({ x: x + 60, y, jump: range(75, 115), t: -1 });
        bug(x + 60, y - range(155, 185));
        finish(x + 120);
        return;
      }
      w.cats.push({ x: x + 60, y: FLOOR, jump: range(140, mix(180, 235, d)), t: -1 });
      // Either safely high, or right where the cat is batting at it.
      bug(x + 20, rng() < 0.5 ? range(265, 315) : FLOOR - range(150, 210));
      finish(x + 120);
    },
  },
  squeeze: {
    low: true,
    build({ w, d, range, bug, bookcase, vent, finish }) {
      const gap = mix(270, 200, d);
      const middle = range(350, 440);
      const x = vent(mix(190, 130, d) + Math.max(0, middle - 400) * 1.2);
      const top = middle + gap / 2;
      bookcase(x, 120, FLOOR - top);
      addLamp(w, x + 60, middle - gap / 2);
      bug(x + 60, middle);
      finish(x + 120);
    },
  },
  bed: {
    gentle: true,
    build: cushion('bed'),
  },
  sofa: {
    gentle: true,
    build: cushion('sofa'),
  },
  foam: {
    gentle: true,
    build: cushion('foam'),
  },
  armchairs: {
    build: seats('armchairs'),
  },
  beanbags: {
    build: seats('beanbags'),
  },
  bird: {
    low: true,
    build: perched('bird'),
  },
  birds: {
    low: true,
    build: perched('birds'),
  },
  ball: {
    gentle: true,
    build({ w, d, rng, range, bug, vent, finish }) {
      const x = vent(undefined, true) + 40;
      const size = BED_KINDS.ball.height;
      const step = size + mix(230, 260, d);
      const count = d > 0.4 && rng() < 0.6 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        addBed(w, 'ball', x + i * step, size);
        bug(x + i * step + size + 100, range(340, 405));
      }
      finish(x + (count - 1) * step + size + 90, 150);
    },
  },
  jumper: {
    middle: true,
    build({ w, d, range, bug, vent, busy, finish }) {
      // Over them, or bounce off the free end.
      const x = vent() + 20;
      const width = addBed(w, 'bed', x, 400);
      busy('jumper', x + 85, FLOOR - BED_KINDS.bed.height, mix(1.02, 0.92, d));
      bug(x + width + 60, range(360, 420));
      finish(x + width + 60, 170);
    },
  },
  pillows: {
    build({ w, d, range, bug, vent, busy, finish }) {
      // Close behind the vent, while there's still plenty of height.
      const x = vent(40);
      const width = addBed(w, 'sofa', x, 340);
      const middle = x + width / 2;
      busy('pillows', middle, FLOOR - BED_KINDS.sofa.height, mix(5.4, 4.8, d));
      // Between them, under the pillow.
      bug(middle + 120, range(360, 400));
      finish(middle + 365);
    },
  },
  swing: {
    low: true,
    middle: true,
    build({ w, d, rng, range, bug, vent, finish }) {
      // Time to see which way it's swinging, whatever it comes after.
      const x = Math.max(vent(310, true), w.lastEnd + 360);
      const length = range(mix(150, 178, d), mix(201, 241, d));
      w.swings.push({ kind: 'lamp', x, length, swing: mix(0.5, 0.75, d), period: mix(3.4, 2.7, d), phase: rng() });
      bug(x, CEILING + length + 95);
      finish(x + 120, 110);
    },
  },
  balloons: {
    gentle: true,
    build: floating('balloons'),
  },
  bubbles: {
    gentle: true,
    build: floating('bubbles'),
  },
  cuckoo: {
    build({ w, d, range, bug, vent, busy, finish }) {
      const x = vent();
      const height = range(215, mix(235, 265, d));
      w.solids.push({ kind: 'clock', x, y: FLOOR - height, w: 96, h: height });
      busy('cuckoo', x + 48, FLOOR - height, mix(3.1, 2.5, d));
      bug(x + 48, FLOOR - height - range(105, 130));
      finish(x + 96);
    },
  },
  globe: {
    gentle: true,
    pairs: true,
    build({ w, range, bug, vent, finish }) {
      const x = vent(undefined, true);
      const y = range(530, 565);
      // Not a table: its pale legs vanish against the shelves behind.
      w.solids.push({ kind: 'cabinet', x, y, w: 170, h: FLOOR - y });
      w.solids.push({ kind: 'globe', x: x + 30, y: y - 126, w: 110, h: 110 });
      bug(x + 85, y - range(180, 205));
      finish(x + 170);
    },
  },
  shelf: {
    gentle: true,
    build({ w, d, rng, range, bug, vent, finish, isNew }) {
      const x = vent(undefined, true);
      const count = !isNew && d > 0.35 && rng() < 0.5 ? 2 : 1;
      const width = 230;
      for (let i = 0; i < count; i++) {
        const left = x + i * (width + mix(230, 190, d));
        // The second one swaps between high and low.
        const y = i === 0 ? range(370, 470) : range(350, 450);
        w.solids.push({ kind: 'shelf', x: left, y, w: width, h: 14 });
        let at = left + 12;
        let look = Math.floor(rng() * TRINKETS.length);
        while (at + 54 < left + width) {
          const [tw, th] = TRINKETS[look % TRINKETS.length]!;
          w.solids.push({ kind: 'trinket', x: at, y: y - th, w: tw, h: th, look: look % TRINKETS.length });
          at += tw + range(10, 34);
          look++;
        }
        if (rng() < 0.5) bug(left + width / 2, y + 90);
        else bug(left + width / 2, y - 130);
      }
      finish(x + (count - 1) * (width + mix(230, 190, d)) + width);
    },
  },
  person: {
    build({ w, rng, range, bug, vent, finish }) {
      const x = vent();
      const walk = rng() < 0.65 ? 80 : 0;
      const px = x + 40 + walk;
      const look = Math.floor(rng() * LOOKS);
      addPerson(w, px, FLOOR - 167, look, { standing: true, grabs: rng() < 0.55, walk });
      bug(px + walk + 120, range(295, 375));
      finish(px + walk + 120, 130);
    },
  },
  storm: {
    build({ w, d, rng, range, bug, bookcase, vent, finish, isNew }) {
      const x = vent();
      // A narrow window blows hard, and a wide one gives a long ride.
      const width = [320, 480, 760][Math.floor(rng() * 3)]!;
      w.storms.push({
        x,
        w: width,
        // Always a tailwind: it fills the room, so a headwind couldn't be avoided.
        push: width === 320 ? 300 : 230,
        up: 40,
        // Learn the wind first; the rain comes later.
        rain: !isNew && rng() < 0.6,
        period: mix(4, 3.3, d),
        phase: rng(),
      });
      bug(x + width * 0.52, range(285, 390));
      if (width === 760) bug(x + 640, range(260, 340));
      if (width > 320 && !isNew && rng() < mix(0.5, 0.95, d)) bookcase(x + 340, 110, range(130, mix(190, 245, d)));
      // It's blown planes along, so there's less time to see what's next.
      finish(x + width, mix(100, 480, d));
    },
  },
  crates: {
    gentle: true,
    pairs: true,
    build({ w, d, rng, bug, vent, finish }) {
      const x = vent();
      const size = mix(62, 76, d);
      const up = rng() < 0.6;
      const most = 3;
      for (let i = 0; i < most; i++) {
        const rows = up ? i + 1 : most - i;
        for (let k = 1; k <= rows; k++) {
          w.solids.push({ kind: 'crate', x: x + i * size, y: FLOOR - k * size, w: size, h: size });
        }
      }
      bug(x + (up ? most - 0.5 : 0.5) * size, FLOOR - most * size - 75);
      finish(x + most * size);
    },
  },
  tunnel: {
    low: true,
    build({ w, d, range, bug, vent, finish }) {
      const gap = mix(270, 200, d);
      const middle = range(335, 450);
      const x = vent(mix(190, 130, d) + Math.max(0, middle - 400) * 1.2);
      const top = middle - gap / 2;
      const bottom = middle + gap / 2;
      w.solids.push({ kind: 'cabinet', x, y: CEILING, w: 220, h: top - CEILING });
      w.solids.push({ kind: 'cabinet', x, y: bottom, w: 220, h: FLOOR - bottom });
      bug(x + 110, middle);
      finish(x + 220, 130);
    },
  },
  ceilingFan: {
    build({ w, d, range, bug, vent, finish }) {
      const x = vent(120);
      addCeilingFan(w, x + 110, d);
      bug(x + 110, range(340, 435));
      finish(x + 220, 130);
    },
  },
} satisfies Record<string, Obstacle>;
