import { mix } from '../../maths.ts';
import { PING_PONG, rallyTime, SMALL_BIKE, TYRE } from '../../world/gadgets/garage.ts';
import { FLOOR } from '../../world/space.ts';
import { addBed, addLamp, type Obstacle } from './kit.ts';

/** Obstacles for the garage. */

export const GARAGE_OBSTACLES = {
  car: {
    build({ w, range, bug, vent, gadget, finish }) {
      const x = vent() + 334;
      // Packed for a trip, with a mattress on the roof that's longer than the roof is.
      gadget('car', x, FLOOR, 0);
      addBed(w, 'mattress', x - 106, 394);
      bug(x + 430, range(360, 420));
      finish(x + 395, 180);
    },
  },
  motorbike: {
    tiring: true,
    low: true,
    build({ w, d, range, bug, vent, gadget, finish }) {
      // Room for it to ride back towards the plane, under a lamp.
      const x = vent() + 500;
      gadget('motorbike', x, FLOOR, 0);
      addLamp(w, x - 260, range(mix(246, 250, d), mix(252, 270, d)));
      bug(x + 180, range(330, 410));
      // It's a long way since the last vent.
      w.hadVent = false;
      finish(x + 105);
    },
  },
  tyre: {
    build({ w, d, range, bug, vent, gadget, finish }) {
      // Room for it to bounce back towards the plane.
      const x = vent() + 430;
      gadget('tyre', x, FLOOR, mix(205, 255, d), TYRE.cycle(mix(205, 255, d)));
      // It's a long way since the last vent, so there's another to climb over the child with.
      w.vents.push({ x: x - 310, w: 160, strength: mix(430, 400, d) });
      bug(x + 150, range(340, 420));
      finish(x + 70);
    },
  },
  engine: {
    low: true,
    middle: true,
    build({ w, d, range, bug, vent, gadget, finish }) {
      // With no vent there's more of a run-up, to come down from bouncing off the car.
      const start = vent(290, true);
      const x = start + (w.hadVent ? 0 : 260);
      const length = range(100, 130);
      gadget('engine', x, 0, length, mix(3.6, 2.9, d));
      bug(x + 30, FLOOR - range(105, 150));
      finish(x + 130, 140);
    },
  },
  bikes: {
    gentle: true,
    pairs: true,
    build({ range, bug, vent, maybeCat, gadget, finish }) {
      const x = vent(undefined, true) + 143;
      gadget('bikes', x, FLOOR, 0);
      // On the small one's saddle.
      maybeCat(x + SMALL_BIKE.along - 30, FLOOR - 106, 0.7);
      bug(x + 130, FLOOR - range(200, 260));
      finish(x + SMALL_BIKE.along + 107);
    },
  },
  repair: {
    gentle: true,
    build({ range, bug, vent, gadget, finish }) {
      const x = vent() + 291;
      gadget('repair', x, FLOOR, 0);
      bug(x + 430, range(370, 440));
      finish(x + 340);
    },
  },
  pingpong: {
    tiring: true,
    build({ w, d, range, bug, vent, gadget, finish }) {
      const x = vent() + PING_PONG.player + 210;
      // Lobbed nearly to the ceiling, so there's no hiding up there.
      const height = range(mix(440, 460, d), mix(465, 500, d));
      gadget('pingpong', x, FLOOR, height, rallyTime(height));
      // Another vent, to climb over the first player with.
      w.vents.push({ x: x - PING_PONG.player - 215, w: 160, strength: mix(430, 400, d) });
      bug(x + PING_PONG.player + 130, range(340, 420));
      // It's a long way since the last vent.
      w.hadVent = false;
      finish(x + PING_PONG.player + 40);
    },
  },
  boxes: {
    gentle: true,
    pairs: true,
    build({ w, rng, range, bug, vent, maybeCat, finish }) {
      const x = vent();
      const label = Math.floor(rng() * 4);
      // Whoever stacked these didn't measure them first.
      const tower = [[0, 128, 78], [14, 104, 66], [-4, 112, 60]] as const;
      let y = FLOOR;
      for (const [i, [dx, width, h]] of tower.entries()) {
        y -= h;
        w.solids.push({ kind: 'carton', x: x + 10 + dx, y, w: width, h, look: label + i });
      }
      w.solids.push({ kind: 'carton', x: x + 146, y: FLOOR - 88, w: 118, h: 88, look: label + 3 });
      maybeCat(x + 205, FLOOR - 88, 0.7);
      bug(x + 205, FLOOR - range(215, 260));
      finish(x + 264);
    },
  },
} satisfies Record<string, Obstacle>;
