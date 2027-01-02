import { mix } from '../../maths.ts';
import { CEILING, FLOOR, LOOKS, SEAT } from '../../world/space.ts';
import { addBed, addHood, addPerson, addStove, addTable, addToaster, addVent, COUNTER, type Obstacle, varied } from './kit.ts';

/** Obstacles for kitchens, bathrooms and laundries. */

export const KITCHEN_OBSTACLES = {
  dryer: {
    build({ d, range, bug, vent, busy, finish }) {
      const x = vent() + 90;
      busy('dryer', x, FLOOR - 167, mix(3.6, 2.8, d));
      bug(x - 40, range(250, 305));
      finish(x + 110);
    },
  },
  toaster: {
    build({ w, d, range, bug, vent, counter, finish }) {
      const x = vent(undefined, true);
      counter(x, 220);
      addToaster(w, x + 110, d);
      bug(x + 110, range(280, 375));
      finish(x + 220);
    },
  },
  stove: {
    low: true,
    build({ w, d, range, bug, vent, finish }) {
      // Its heat replaces the vent, if you time it.
      const x = vent(undefined, true);
      addStove(w, x + 100, d);
      addHood(w, x + 100);
      bug(x + 330, range(305, 380));
      finish(x + 330, 110);
    },
  },
  breakfast: {
    build({ w, d, range, bug, vent, counter, finish }) {
      const x = vent();
      counter(x, 220);
      addToaster(w, x + 110, d);
      addStove(w, x + 320, d);
      counter(x + 420, 120);
      bug(x + 215, range(285, 365));
      finish(x + 540, 150);
    },
  },
  pans: {
    low: true,
    build({ w, d, rng, range, bug, vent, finish }) {
      const x = vent(mix(230, 180, d), true) + 40;
      const count = d > 0.3 && rng() < 0.5 ? 4 : 3;
      w.solids.push({ kind: 'duct', x: x - 12, y: CEILING, w: (count - 1) * 92 + 92, h: 12 });
      for (let i = 0; i < count; i++) {
        const size = 58 + Math.floor(rng() * 3) * 9;
        const drop = range(mix(24, 44, d), mix(66, 141, d));
        const centre = x + 34 + i * 92;
        w.solids.push({ kind: 'cord', x: centre - 4, y: CEILING, w: 8, h: drop + 6 });
        w.solids.push({ kind: 'pan', x: centre - size / 2, y: CEILING + drop, w: size, h: size, look: i });
      }
      const end = x + (count - 1) * 92 + 68;
      bug((x + end) / 2, range(445, 500));
      finish(end, mix(250, 140, d));
    },
  },
  dishes: {
    build({ w, rng, range, bug, vent, counter, finish }) {
      const x = vent();
      counter(x, 270);
      w.solids.push({ kind: 'plates', x: x + 196, y: COUNTER - 44, w: 56, h: 44 });
      w.dishwashers.push({ x: x + 120, y: FLOOR - 167, look: Math.floor(rng() * LOOKS), t: -1 });
      bug(x + 330, range(340, 405));
      finish(x + 290, 170);
    },
  },
  washing: {
    middle: true,
    build({ d, rng, range, bug, vent, gadget, finish }) {
      // Always a vent, or there's no getting over it.
      const x = vent(230) + 50;
      // Any longer, and planes that got above it sank onto the far end.
      const count = 3 + Math.floor(rng() * 2);
      const look = Math.floor(rng() * 5);
      // Across the middle, with room above and below. Any higher early on, and there's often no way past just after the vent.
      const y = range(mix(342, 315, d), mix(354, 335, d));
      for (let i = 0; i < count; i++) gadget('washing', x + i * 98, y, range(76, mix(112, 126, d)), 1, look + i);
      if (rng() < 0.5) bug(x + ((count - 1) * 98) / 2, y - range(80, 100));
      else bug(x + (count - 1) * 98 + 130, range(400, 450));
      finish(x + (count - 1) * 98 + 50, mix(250, 150, d));
    },
  },
  washer: {
    middle: true,
    build({ w, range, bug, gadget, finish }) {
      // Its bubbles replace the vent.
      const x = w.cursor + 130;
      gadget('washer', x, FLOOR, 0, 1);
      gadget('bubble', x + 170, range(290, 340), 24);
      gadget('bubble', x + 265, range(310, 380), 19);
      bug(x + 360, range(310, 390));
      finish(x + 360, 120);
    },
  },
  socks: {
    build({ w, d, rng, range, bug, vent, finish }) {
      const x = vent(undefined, true);
      const y = FLOOR - 118;
      w.solids.push({ kind: 'basket', x, y: FLOOR - 118, w: 150, h: 118 });
      w.toasters.push({ kind: 'sock', x: x + 75, y, period: mix(3.1, 2.4, d), phase: rng(), ...varied(w, d) });
      bug(x + 75, range(255, 340));
      finish(x + 150);
    },
  },
  baskets: {
    gentle: true,
    pairs: true,
    build({ w, d, range, bug, vent, finish }) {
      const x = vent(undefined, true);
      const h = range(84, 110);
      w.solids.push({ kind: 'basket', x, y: FLOOR - h, w: 130, h });
      // Freshly dried, and occupied.
      w.cats.push({ x: x + 65, y: FLOOR - h, jump: range(90, mix(120, 160, d)), t: -1 });
      bug(x + 65, FLOOR - h - range(210, 250));
      finish(x + 130);
    },
  },
  chef: {
    towering: true,
    middle: true,
    build({ d, range, bug, vent, counter, gadget, finish }) {
      // Any further from the vent, and planes have sunk again before they get there.
      const x = vent() + 130;
      counter(x - 180, 250);
      gadget('chef', x, FLOOR - 167, range(170, mix(185, 205, d)), mix(2.5, 2, d));
      bug(x + 160, range(320, 400));
      finish(x + 90);
    },
  },
  shower: {
    build({ w, d, range, bug, finish }) {
      const x = w.cursor + 40;
      w.showers.push({ x, w: 190 });
      bug(x + 95, range(310, 405));
      // Wet paper sinks fast, so lift (which also dries it) always follows.
      w.cursor = x + 190 + 50;
      addVent(w, d);
      w.hadVent = true;
      finish(w.cursor, mix(190, 130, d));
    },
  },
  tub: {
    gentle: true,
    build({ w, range, bug, finish }) {
      const x = w.cursor + 60;
      const width = addBed(w, 'tub', x, 320);
      bug(x + width + 90, range(365, 420));
      finish(x + width + 90, 170);
    },
  },
  vanity: {
    gentle: true,
    pairs: true,
    build({ w, range, bug, vent, counter, finish }) {
      const x = vent(undefined, true);
      counter(x, 210);
      w.solids.push({ kind: 'basin', x: x + 50, y: COUNTER - 30, w: 110, h: 30 });
      w.mirrors.push({ x: x + 20, y: 250, w: 170, h: 230 });
      bug(x + 105, range(310, 420));
      finish(x + 210);
    },
  },
  toilet: {
    gentle: true,
    pairs: true,
    build({ w, range, bug, vent, finish }) {
      const x = vent(undefined, true);
      w.solids.push({ kind: 'toilet', x, y: FLOOR - 82, w: 84, h: 82 });
      w.solids.push({ kind: 'cistern', x: x + 76, y: FLOOR - 158, w: 48, h: 158 });
      bug(x + 100, FLOOR - range(260, 320));
      finish(x + 124);
    },
  },
  duck: {
    build({ w, d, range, bug, vent, gadget, finish }) {
      // Looks just like any other toilet, until it rattles.
      const x = vent(undefined, true);
      w.solids.push({ kind: 'toilet', x, y: FLOOR - 82, w: 84, h: 82 });
      w.solids.push({ kind: 'cistern', x: x + 76, y: FLOOR - 158, w: 48, h: 158 });
      gadget('duck', x + 38, FLOOR - 82, range(200, mix(225, 265, d)), mix(4, 3.3, d));
      bug(x + 220, range(340, 410));
      finish(x + 124);
    },
  },
  kettle: {
    ventless: true,
    build({ w, range, bug, counter, finish }) {
      const x = w.cursor + 60;
      counter(x, 180);
      w.solids.push({ kind: 'kettle', x: x + 40, y: COUNTER - 56, w: 72, h: 56 });
      w.fans.push({ x: x + 110, y: 220, w: 240, h: 300, up: 320, push: 60, period: 0 });
      bug(x + 400, range(285, 360));
      finish(x + 400, 110);
    },
  },
  fridge: {
    gentle: true,
    build({ w, d, rng, range, bug, vent, finish }) {
      const x = vent();
      const height = range(210, mix(240, 285, d));
      w.solids.push({ kind: 'fridge', x, y: FLOOR - height, w: 136, h: height });
      if (rng() < 0.6) bug(x + 68, FLOOR - height - 80);
      finish(x + 136);
    },
  },
  dinner: {
    build({ w, d, rng, range, bug, vent, finish, isNew }) {
      const x = vent();
      const people = isNew ? 1 : 1 + Math.floor(rng() * (d > 0.65 ? 3 : 2));
      const y = 512;
      const firstLook = Math.floor(rng() * LOOKS);
      const width = 90 + people * 170;
      addTable(w, x, y, width, 1);
      for (let i = 0; i < people; i++) {
        const px = x + 130 + i * 170;
        // This step changes every feature, so neighbours never match.
        const look = (firstLook + i * 111) % LOOKS;
        w.solids.push({ kind: 'seat', x: px - 42, y: SEAT, w: 84, h: FLOOR - SEAT });
        addPerson(w, px, y, look, { standing: false, grabs: true, walk: 0 });
      }
      bug(x + width + 70, range(285, 365));
      finish(x + width + 70, 130);
    },
  },
} satisfies Record<string, Obstacle>;
