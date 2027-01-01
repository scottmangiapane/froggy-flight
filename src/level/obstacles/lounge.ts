import { mix } from '../../maths.ts';
import { type Domino, dominoEnd } from '../../world/dominoes.ts';
import { POOL } from '../../world/gadgets/lounge.ts';
import { VACUUM_HEIGHT } from '../../world/machines.ts';
import { FLOOR, LOOKS } from '../../world/space.ts';
import { addBed, addCeilingFan, addTable, type Obstacle } from './kit.ts';

/** Obstacles for living rooms, bedrooms and libraries. */

const vacuuming = (pattern: 'vacuum' | 'vacuumCat'): Obstacle['build'] => ({ w, d, rng, range, bug, finish }) => {
  // The vacuum's moving draft replaces the vent.
  const x = w.cursor + 40;
  const vacuum = { x, w: 260, period: mix(5, 3.6, d), phase: rng() };
  w.vacuums.push(vacuum);
  if (pattern === 'vacuumCat') {
    const y = FLOOR - VACUUM_HEIGHT;
    w.cats.push({ x: x + 130, y, jump: range(90, 150), t: -1, ride: vacuum });
  }
  bug(x + 330, range(340, 420));
  finish(x + 330, 110);
};

export const LOUNGE_OBSTACLES = {
  bookcase: {
    gentle: true,
    pairs: true,
    build({ d, rng, range, bug, bookcase, vent, maybeCat, finish }) {
      const x = vent();
      const height = range(mix(160, 205, d), mix(230, 295, d));
      const width = range(100, 150);
      bookcase(x, width, height);
      maybeCat(x + width / 2, FLOOR - height);
      if (rng() < 0.6) bug(x + width / 2, FLOOR - height - 80);
      finish(x + width);
    },
  },
  birdSofa: {
    build({ w, range, bug, finish }) {
      const x = w.cursor + 60;
      const width = addBed(w, 'sofa', x, 340);
      w.birds.push({ x: x + width + 260, y: range(245, 315), offset: 0, t: -1, targetY: 0, fledAt: -1 });
      bug(x + width + 90, range(365, 420));
      finish(x + width + 260, 60);
    },
  },
  parrot: {
    low: true,
    build({ range, bug, vent, gadget, finish }) {
      const x = vent(0, true) + 540;
      gadget('parrot', x, range(330, 470), 0);
      bug(x - 130, range(325, 455));
      finish(x, 90);
    },
  },
  popupbook: {
    build({ w, d, range, bug, vent, gadget, finish }) {
      const x = vent(undefined, true) + 130;
      const y = FLOOR - 96;
      addTable(w, x - 122, y, 244);
      gadget('popupbook', x, y, range(170, mix(195, 235, d)), mix(4, 3.3, d));
      bug(x + 190, range(330, 400));
      finish(x + 122);
    },
  },
  tv: {
    gentle: true,
    pairs: true,
    build({ w, rng, range, bug, vent, maybeCat, finish }) {
      const x = vent(undefined, true);
      w.solids.push({ kind: 'media', x, y: FLOOR - 78, w: 270, h: 78 });
      w.solids.push({ kind: 'tv', x: x + 32, y: FLOOR - 212, w: 206, h: 134, look: Math.floor(rng() * LOOKS) });
      maybeCat(x + 135, FLOOR - 212, 0.4);
      bug(x + 135, FLOOR - 212 - range(75, 130));
      finish(x + 270);
    },
  },
  fish: {
    build({ d, range, bug, vent, gadget, finish }) {
      const x = vent(undefined, true) + 180;
      const y = range(520, 548);
      gadget('fish', x, y, range(225, mix(245, 270, d)), mix(5, 4.5, d));
      // Between the bowls, under the leap, and no lower than their rims.
      bug(x, y - range(90, 120));
      finish(x + 185);
    },
  },
  cattree: {
    build({ d, range, bug, vent, gadget, finish }) {
      const x = vent() + 60;
      const size = range(215, mix(245, 280, d));
      gadget('cattree', x, FLOOR - size, size);
      // Tempting, but best reached from well above.
      bug(x + 95, FLOOR - size - range(45, 75));
      // Room to come down again: a lamp swinging close behind it couldn't be got under from high up.
      finish(x + 140);
    },
  },
  pool: {
    build({ range, bug, vent, gadget, finish }) {
      // Close behind the vent, as there's a player to climb over at the far end.
      const x = vent(70) + POOL.from;
      gadget('pool', x, FLOOR - 167, 0);
      bug(x + 150, range(340, 410));
      finish(x + 60);
    },
  },
  sheep: {
    build({ w, d, range, bug, vent, gadget, finish }) {
      const x = vent(undefined, true) + 40;
      const width = addBed(w, 'bed', x, 400);
      gadget('sheep', x + 200, FLOOR - 150, range(115, mix(135, 180, d)), mix(4.8, 3.9, d));
      bug(x + width + 80, range(350, 420));
      finish(x + width + 80, 160);
    },
  },
  dominoes: {
    tiring: true,
    build({ w, d, rng, range, bug, vent, finish, isNew }) {
      const x = vent() + 50;
      const count = isNew || d < 0.3 || rng() < 0.5 ? 3 : 4;
      const height = range(265, mix(280, 300, d));
      const o: Domino = {
        x, y: FLOOR - 167 - range(36, 50), look: Math.floor(rng() * LOOKS), count, height, t: -1, startledAt: -9,
      };
      w.dominoes.push(o);
      // Low down, for anyone who dives in behind the falling shelves.
      bug(x + 330, range(420, 455));
      const end = dominoEnd(o);
      bug(end - 130, range(445, 490));
      // It's a long way since the last vent.
      w.hadVent = false;
      finish(end, 110);
    },
  },
  bookcat: {
    build({ w, d, range, bug, vent, busy, finish }) {
      const x = vent(undefined, true) + 150;
      // Low enough to see the cat below the score.
      const y = range(300, 325);
      w.solids.push({ kind: 'shelf', x: x - 110, y, w: 230, h: 14 });
      busy('bookcat', x, y, mix(2.7, 2.1, d));
      bug(x + 10, y + range(110, 170));
      finish(x + 120);
    },
  },
  stacks: {
    gentle: true,
    pairs: true,
    build({ w, d, rng, range, bug, vent, finish }) {
      const x = vent();
      const step = mix(260, 220, d);
      const tallest = Math.floor(rng() * 3);
      for (const i of [0, 1, 2]) {
        const h = 26 * Math.round(range(3, 5) + (i === tallest ? mix(2, 4, d) : 0));
        w.solids.push({ kind: 'books', x: x + i * step, y: FLOOR - h, w: 92, h, look: Math.floor(rng() * 9) });
      }
      bug(x + step * 0.7, range(420, 475));
      bug(x + step * 1.7, range(420, 475));
      finish(x + step * 2 + 92);
    },
  },
  wardrobe: {
    gentle: true,
    build({ w, d, range, bug, vent, finish }) {
      const x = vent();
      const height = range(215, mix(245, 290, d));
      w.solids.push({ kind: 'wardrobe', x, y: FLOOR - height, w: 190, h: height });
      // Where there are clothes, there are moths.
      bug(x + 95, FLOOR - height - 80, 'moth');
      finish(x + 190);
    },
  },
  bedCase: {
    build({ w, d, range, bug, bookcase, finish }) {
      const x = w.cursor + 60;
      const width = addBed(w, 'bed', x, range(320, 380));
      const caseX = x + width + 150;
      const height = range(165, mix(190, 225, d));
      bookcase(caseX, 100, height);
      bug(caseX + 50, FLOOR - height - 75);
      finish(caseX + 100, 170);
    },
  },
  bedFan: {
    build({ w, d, range, bug, vent, finish }) {
      const x = vent(110);
      const width = addBed(w, 'bed', x, range(340, 400));
      addCeilingFan(w, x + width * 0.45, d);
      bug(x + width + 110, range(365, 420));
      finish(x + width + 110, 170);
    },
  },
  vacuum: {
    ventless: true,
    build: vacuuming('vacuum'),
  },
  vacuumCat: {
    ventless: true,
    build: vacuuming('vacuumCat'),
  },
} satisfies Record<string, Obstacle>;
