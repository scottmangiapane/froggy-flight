import { mix } from '../../maths.ts';
import { CANNON } from '../../world/gadgets/playroom.ts';
import { CEILING, FLOOR } from '../../world/space.ts';
import { addBed, addVent, type Obstacle } from './kit.ts';

/** Obstacles for playrooms, music rooms, greenhouses and attics. */

export const PLAY_OBSTACLES = {
  rocket: {
    middle: true,
    build({ range, bug, vent, stray, finish }) {
      const x = vent() + 330;
      stray('rocket', x);
      bug(x + 130, range(330, 420));
      finish(x + 40);
    },
  },
  crazyball: {
    middle: true,
    build({ range, bug, vent, stray, finish }) {
      const x = vent() + 420;
      stray('crazyball', x);
      bug(x + 140, range(330, 410));
      finish(x + 50);
    },
  },
  train: {
    build({ d, rng, range, bug, vent, gadget, finish }) {
      const x = vent(undefined, true) + 300;
      const y = range(500, 530);
      gadget('train', x, y, 0, mix(4.2, 3.2, d));
      // One over the tracks and one just past the bridge.
      bug(x - 40, y - range(140, 170));
      if (rng() < 0.6) bug(x + 340, y - 20);
      finish(x + 290, mix(260, 170, d));
    },
  },
  jackbox: {
    build({ d, rng, range, bug, vent, gadget, finish, isNew }) {
      const x = vent() + 60;
      const count = !isNew && d > 0.3 && rng() < 0.5 ? 2 : 1;
      for (let i = 0; i < count; i++) gadget('jackbox', x + i * 330, FLOOR, range(150, mix(170, 205, d)));
      bug(x + (count - 1) * 330 + 130, range(330, 420));
      finish(x + (count - 1) * 330 + 60);
    },
  },
  tinbird: {
    build({ d, range, bug, vent, gadget, finish }) {
      const x = vent(0, true) + 540;
      gadget('tinbird', x, FLOOR, 0);
      bug(x + 60, range(340, 420));
      finish(x + 60, mix(210, 130, d));
    },
  },
  jukebox: {
    build({ d, range, bug, vent, gadget, finish }) {
      const x = vent() + 80;
      gadget('jukebox', x, FLOOR, range(235, mix(250, 280, d)), mix(3.6, 2.9, d));
      bug(x + 180, range(340, 410));
      finish(x + 70);
    },
  },
  hummingbird: {
    low: true,
    build({ d, range, bug, vent, gadget, finish }) {
      const x = vent(undefined, true) + 250;
      gadget('hummingbird', x, FLOOR, 0, mix(4.4, 3.4, d));
      bug(x + 260, range(380, 440), 'butterfly');
      finish(x + 180, mix(210, 130, d));
    },
  },
  mobile: {
    low: true,
    middle: true,
    build({ d, range, bug, vent, gadget, finish }) {
      const x = vent(250, true) + 90;
      const y = CEILING + mix(88, 141, d);
      gadget('mobile', x, y, 0, mix(6, 4.4, d));
      bug(x, y + range(150, 185));
      finish(x + 150, mix(210, 130, d));
    },
  },
  blocks: {
    gentle: true,
    pairs: true,
    build({ rng, range, bug, vent, gadget, finish }) {
      const x = vent();
      // Steps up to the last letter, or down from the first.
      const up = rng() < 0.5;
      const word = 'FROG';
      for (let i = 0; i < 4; i++) {
        const rows = up ? [1, 2, 3, 3][i]! : [3, 3, 2, 1][i]!;
        for (let k = 1; k <= rows; k++) {
          // The top of each stack spells the word.
          const letter = k === rows ? word.charCodeAt(i) - 65 : Math.floor(rng() * 26);
          gadget('block', x + 31 + i * 64, FLOOR - (k - 1) * 62, 62, 1, letter);
        }
      }
      bug(x + 128, FLOOR - 186 - range(80, 110));
      finish(x + 256);
    },
  },
  drums: {
    gentle: true,
    build({ w, d, range, bug, finish }) {
      // Tuned like stepping stones.
      const count = d > 0.4 ? 3 : 2;
      let x = w.cursor + 60;
      for (let i = 0; i < count; i++) {
        addBed(w, 'drum', x, 150);
        bug(x + 150 + mix(110, 130, d), range(350, 430));
        x += 150 + mix(230, 265, d);
      }
      finish(x - 60, 150);
    },
  },
  tuba: {
    build({ d, range, bug, vent, gadget, finish }) {
      // Always a vent, or there's sometimes no way over it after a low lamp.
      const x = vent() + 130;
      gadget('tuba', x, FLOOR - 167, 0, mix(2.6, 2.2, d));
      bug(x - 62, range(236, 268));
      finish(x + 50, mix(270, 170, d));
    },
  },
  trombone: {
    build({ d, rng, range, bug, vent, gadget, finish }) {
      const x = vent() + 230;
      gadget('trombone', x, FLOOR - 167, 0, mix(2.8, 2, d));
      // Over the slide or just behind the player: there's no climbing out from under it.
      if (rng() < 0.5) bug(x + 150, range(420, 460));
      else bug(x - 130, range(300, 340));
      finish(x + 50);
    },
  },
  metronome: {
    build({ w, d, range, bug, vent, gadget, finish }) {
      const x = vent();
      const y = FLOOR - 142;
      w.solids.push({ kind: 'piano', x, y, w: 250, h: 142 });
      gadget('metronome', x + 125, y, range(150, 180), mix(2.7, 2.1, d));
      bug(x + 125, y - range(225, 260));
      finish(x + 250);
    },
  },
  disco: {
    low: true,
    middle: true,
    build({ d, range, bug, vent, gadget, finish, lowEnough }) {
      const x = vent(230, true) + 40;
      const y = lowEnough(CEILING + range(mix(80, 116, d), mix(126, 206, d)) + 50) - 50;
      gadget('disco', x, y, 50);
      bug(x, y + range(125, 155), 'moth');
      finish(x + 60, mix(220, 130, d));
    },
  },
  speakers: {
    gentle: true,
    build({ w, d, rng, range, bug, vent, finish, isNew }) {
      const x = vent();
      const tall = range(200, mix(225, 270, d));
      w.solids.push({ kind: 'speaker', x, y: FLOOR - tall, w: 108, h: tall });
      if (!isNew && rng() < 0.6) {
        const low = range(120, 160);
        w.solids.push({ kind: 'speaker', x: x + 330, y: FLOOR - low, w: 108, h: low });
        bug(x + 220, range(470, 540));
        finish(x + 438);
      } else {
        bug(x + 54, FLOOR - tall - range(85, 120));
        finish(x + 108);
      }
    },
  },
  flytrap: {
    build({ d, range, bug, vent, gadget, finish }) {
      const x = vent(undefined, true) + 160;
      const size = range(130, mix(150, 185, d));
      const y = FLOOR - 165;
      gadget('flytrap', x, y, size, mix(2.9, 2.3, d));
      // They're after the same fly.
      bug(x, y - size - 25);
      finish(x + 100);
    },
  },
  sprinkler: {
    build({ w, d, range, bug, vent, gadget, finish }) {
      const x = vent() + 120;
      gadget('sprinkler', x, FLOOR, 0, mix(4.6, 3.6, d));
      bug(x, range(380, 460), 'butterfly');
      // Wet paper sinks fast, so there's always a way back up.
      w.cursor = x + 190;
      addVent(w, d);
      w.hadVent = true;
      finish(w.cursor, mix(190, 130, d));
    },
  },
  beehive: {
    low: true,
    middle: true,
    build({ d, range, bug, vent, gadget, finish, isNew }) {
      // Room to come down under the bees, as there's none above them.
      const x = vent(240, true) + 170;
      const y = CEILING + range(mix(74, 86, d), mix(86, 141, d));
      gadget('beehive', x, y, 0, mix(4.6, 3.6, d), isNew ? 4 : 5);
      bug(x, y + range(200, 230));
      finish(x + 120, mix(240, 140, d));
    },
  },
  toadstools: {
    gentle: true,
    build({ w, d, range, bug, finish }) {
      const count = d > 0.45 ? 3 : 2;
      let x = w.cursor + 60;
      for (let i = 0; i < count; i++) {
        addBed(w, 'toadstool', x, 180);
        bug(x + 180 + mix(100, 120, d), range(350, 430), i === 0 ? 'butterfly' : 'fly');
        x += 180 + mix(220, 255, d);
      }
      finish(x - 60, 150);
    },
  },
  gnomes: {
    gentle: true,
    pairs: true,
    build({ rng, bug, vent, gadget, finish }) {
      const x = vent(undefined, true);
      const count = 1 + Math.floor(rng() * 3);
      for (let i = 0; i < count; i++) gadget('gnome', x + 90 + i * 105, FLOOR, 0, 1, i === 0 ? 0 : 1 + Math.floor(rng() * 4));
      // The first is fishing for flies.
      bug(x - 10, FLOOR - 205);
      finish(x + 90 + (count - 1) * 105 + 35);
    },
  },
  planters: {
    gentle: true,
    pairs: true,
    build({ w, d, rng, range, bug, vent, finish }) {
      const x = vent();
      for (const i of [0, 1, 2]) {
        const h = range(70, 110) + (i === 1 ? mix(70, 110, d) : 0);
        w.solids.push({ kind: 'planter', x: x + i * 122, y: FLOOR - h, w: 104, h, look: Math.floor(rng() * 4) });
      }
      bug(x + 174, range(290, 340), 'butterfly');
      finish(x + 348);
    },
  },
  ghost: {
    build({ d, rng, range, bug, vent, gadget, finish, isNew }) {
      const x = vent() + 130;
      const count = !isNew && d > 0.35 && rng() < 0.5 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        gadget('ghost', x + i * 260, range(350, 430), range(60, 100), mix(3.8, 3, d), i);
        bug(x + i * 260, range(330, 450));
      }
      finish(x + (count - 1) * 260 + 80);
    },
  },
  bats: {
    build({ d, rng, range, bug, vent, gadget, finish, isNew }) {
      const x = vent(0, true) + 430;
      const count = isNew ? 1 : 2 + (d > 0.45 && rng() < 0.4 ? 1 : 0);
      for (let i = 0; i < count; i++) gadget('bat', x + i * 120, CEILING + 34, range(100, 286));
      bug(x - 120, range(360, 460));
      finish(x + (count - 1) * 120, 110);
    },
  },
  spider: {
    build({ w, d, rng, range, bug, vent, gadget, finish, isNew }) {
      const x = vent(230, true) + 40;
      const count = !isNew && d > 0.25 ? 2 : 1;
      const period = mix(4, 3, d);
      const first = rng();
      for (let i = 0; i < count; i++) {
        gadget('spider', x + i * 200, CEILING + 46, range(145, mix(173, 216, d)), period);
        // They take turns, so one's always on its way down.
        w.gadgets[w.gadgets.length - 1]!.phase = (first + i / 2) % 1;
      }
      bug(x + (count - 1) * 100, range(520, 570));
      finish(x + (count - 1) * 200 + 40, mix(230, 140, d));
    },
  },
  knight: {
    middle: true,
    build({ range, bug, vent, gadget, finish }) {
      const x = vent() + 190;
      gadget('knight', x, FLOOR, 0);
      // Behind him: in front, the axe comes down just as you'd get there.
      bug(x + 190, range(330, 400));
      finish(x + 50);
    },
  },
  trunks: {
    gentle: true,
    pairs: true,
    build({ w, rng, range, bug, vent, finish }) {
      const x = vent();
      let at = x;
      const count = 2 + Math.floor(rng() * 2);
      for (let i = 0; i < count; i++) {
        const tw = range(120, 160);
        const th = range(80, 100);
        w.solids.push({ kind: 'trunk', x: at, y: FLOOR - th, w: tw, h: th, look: i });
        if (i === 1) w.solids.push({ kind: 'trunk', x: at + 12, y: FLOOR - th - 74, w: tw - 24, h: 74, look: i + 1 });
        at += tw + 6;
      }
      bug(x + 210, FLOOR - 174 - range(80, 120), 'moth');
      finish(at);
    },
  },
  cannon: {
    tiring: true,
    build({ w, d, range, bug, vent, gadget, finish }) {
      const x = vent() + CANNON.reach - 60;
      // That's too far back by the end for whatever comes next to go without.
      w.hadVent = false;
      gadget('cannon', x, FLOOR, range(245, mix(280, 320, d)), mix(3.1, 2.5, d));
      // Behind it, for diving to once the shot's gone over.
      bug(x + 160, range(350, 420));
      finish(x + CANNON.prop + 10);
    },
  },
} satisfies Record<string, Obstacle>;
