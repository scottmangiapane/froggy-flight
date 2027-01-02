import type { Plane } from '../flight/plane.ts';
import { clamp } from '../maths.ts';
import { birdPose, catPose } from '../world/animals.ts';
import { DOMINO_WOBBLE, dominoPoses } from '../world/dominoes.ts';
import { axeAngle, ghostPose, spiderY } from '../world/gadgets/attic.ts';
import { hummingbirdPose, parrotPose, pigeonPoses, tinbirdPose } from '../world/gadgets/birds.ts';
import { HOOP, hoopsPose, pancakePose } from '../world/gadgets/busy.ts';
import { beat, type Gadget } from '../world/gadgets/gadget.ts';
import { ALARM_SECONDS, bikePose, engineAngle, pingPong, shutterY, TYRE, tyrePose } from '../world/gadgets/garage.ts';
import { barksSoFar, billow, binPose, geesePoses, mowerPose, owlPose } from '../world/gadgets/garden.ts';
import { trapPoses } from '../world/gadgets/greenhouse.ts';
import { fishPose, POOL, poolPose, sheepPoses, treePose } from '../world/gadgets/lounge.ts';
import { metronomeAngle, tubaPower } from '../world/gadgets/music.ts';
import { screenY } from '../world/gadgets/overhead.ts';
import { CANNON, cannonBall, jackPose, kidSpeed, TRAIN, trainX } from '../world/gadgets/playroom.ts';
import { bookPose, duckPose, jukeboxWarning, LOOSE, recordPoses, toolboxPose } from '../world/gadgets/popups.ts';
import { CANOE, sawPose } from '../world/gadgets/workshop.ts';
import { crazyPose, rocketPose } from '../world/gadgets/strays.ts';
import { fanPower, flameHeight, sizzle, sockPup, swingPose, toastPoses, vacuumX } from '../world/machines.ts';
import { dishPose, personPose } from '../world/people.ts';
import { ballPose, catBookPose, cuckooPose, performerPose, pillowChild, pillowPose } from '../world/performers.ts';
import { difficulty, FLOOR } from '../world/space.ts';
import { gustPower, lightningSeen, skyFlash, updraft } from '../world/weather.ts';
import { windAt, type World } from '../world/world.ts';
import type { HumName, SoundName } from './synth.ts';

/** What can be heard near the plane, worked out from the world each frame. */

interface Cue {
  name: SoundName;
  /** Where it's coming from. */
  x: number;
  volume: number;
  /** Chooses the note of anything musical. */
  step: number;
}

export type Hums = Partial<Record<HumName, { x: number; volume: number }>>;

/** The part of the world that's on screen. */
export interface View {
  left: number;
  right: number;
}

/** How far away things can be heard: further ahead, where they can be seen coming. */
const AHEAD = 950;

const BEHIND = 420;

/** From 1 beside the plane to 0 out of earshot. */
export function loudness(dx: number): number {
  const u = Math.max(0, 1 - Math.abs(dx) / (dx > 0 ? AHEAD : BEHIND));
  return Math.min(1, u * 1.5);
}

/**
 * Works out what's making a noise by watching for changes, so nothing in the
 * simulation has to know about sound.
 */
export class Listener {
  private was = new WeakMap<object, Map<string, number | boolean>>();
  private cues: Cue[] = [];

  /** Call once a frame. Returns whatever just started. The clock is the one furniture is drawn by. */
  hear(world: World, plane: Plane, clock = world.time, view: View = { left: plane.x - 400, right: plane.x + 900 }): Cue[] {
    this.cues = [];
    const now = world.time;
    const near = <T extends { x: number }>(things: T[], width = 0) =>
      things.filter((o) => o.x - plane.x < AHEAD && plane.x - o.x - width < BEHIND);

    for (const c of near(world.cats)) this.on(c, 'leap', catPose(c, now).phase === 'leap', 'meow', c.x);
    for (const b of near(world.birds)) this.on(b, 'off', birdPose(b, now).phase !== 'perch', 'chirp', b.x);
    for (const m of near(world.mice)) this.on(m, 'ran', m.ranAt >= 0, 'squeak', m.x, 0.7);
    for (const p of near(world.people)) {
      this.on(p, 'grab', personPose(p).phase === 'grab', 'flick', p.x);
      this.on(p, 'gasp', p.startledAt >= 0, 'gasp', p.x);
      this.on(p, 'phone', !p.grabs && p.startledAt >= 0 && now - p.startledAt > 0.6, 'clatter', p.x);
    }
    for (const p of near(world.dishwashers)) {
      const { phase } = dishPose(p);
      this.on(p, 'air', phase === 'air', 'gasp', p.x);
      this.on(p, 'smash', phase === 'smashed', 'smash', p.x - 90);
    }
    for (const t of near(world.toasters)) {
      this.on(t, 'up', toastPoses(t, now).length > 0, t.kind === 'toast' ? 'toast' : t.kind === 'sock' ? 'pop' : 'flick', t.x, 0.8);
      if (t.kind === 'sock') this.on(t, 'pup', sockPup(t, now) > 0.5, 'yip', t.x, 0.7);
    }
    for (const s of near(world.stoves)) {
      this.on(s, 'fire', flameHeight(s, now) > 0, 'whoosh', s.x);
      this.on(s, 'sizzle', sizzle(s, now) > 0, 'sizzle', s.x);
    }
    // Thunder's all around, not off to one side where its window is.
    for (const s of near(world.storms, 400)) this.on(s, 'flash', lightningSeen(s, now, view.left, view.right) > 0.1, 'thunder', plane.x, 0.6);
    for (const r of world.rooms) {
      if (r.theme === 'outside' && r.x0 < plane.x + 400 && r.x1 > plane.x) this.on(r, 'flash', skyFlash(now) > 0, 'thunder', plane.x, 0.6);
    }
    for (const s of near(world.swings)) this.each(s, 'way', Math.sign(swingPose(s, now).angle), 'creak', s.x, 0.4);
    for (const o of near(world.dominoes, 900)) {
      this.on(o, 'gasp', o.t > 0, 'gasp', o.x);
      this.on(o, 'go', o.t > DOMINO_WOBBLE, 'creak', o.x + 100);
      dominoPoses(o).forEach((pose, i) => this.on(o, `case${i}`, pose.angle > 0.4, 'thud', pose.x));
    }
    for (const s of near(world.solids)) {
      if (s.kind === 'clock') {
        // Once each time the pendulum passes the middle.
        const swings = Math.floor((clock * 3.2) / Math.PI);
        this.each(s, 'swing', swings, swings % 2 ? 'tick' : 'tock', s.x, 0.6);
      } else if (s.kind === 'piano') this.each(s, 'key', Math.floor(clock * 4.2), 'piano', s.x + s.w / 2, 0.9);
      // In time with its cones.
      else if (s.kind === 'speaker') this.each(s, 'beat', Math.floor((clock * 9) / (Math.PI * 2) + 0.9), 'thump', s.x + s.w / 2, 0.8);
    }
    this.performers(near(world.performers), now);
    for (const g of near(world.gadgets, 300)) this.gadget(g, now, plane);
    return this.cues;
  }

  private performers(performers: World['performers'], now: number): void {
    for (const a of performers) {
      const turn = Math.floor(now / a.period + a.phase);
      if (a.kind !== 'bookcat' && a.kind !== 'cuckoo') {
        this.on(a, 'gasp', a.startledAt >= 0 && now - a.startledAt < 1, 'gasp', a.x);
      }
      if (a.kind === 'jumper') this.each(a, 'hop', turn, 'puff', a.x, 0.55);
      else if (a.kind === 'bench') this.on(a, 'top', performerPose(a, now).u > 0.98, 'clink', a.x, 0.7);
      else if (a.kind === 'chinups') this.on(a, 'pull', now / a.period + a.phase - turn < 0.5, 'creak', a.x, 0.35);
      else if (a.kind === 'painter') this.each(a, 'stroke', Math.floor((now / a.period + a.phase) * 2), 'roll', a.x, 0.5);
      else if (a.kind === 'pillows') {
        const { f, from } = pillowPose(a);
        const { x } = pillowChild(a, from);
        this.on(a, 'throw', f > 0, 'flick', x, 0.7);
        this.each(a, 'catch', from, 'puff', x, 0.5);
      } else if (a.kind === 'tosser') this.on(a, 'throw', ballPose(a, now).f > 0, 'flick', a.x, 0.7);
      else if (a.kind === 'cuckoo') this.on(a, 'out', cuckooPose(a, now).out > 0.3, 'cuckoo', a.x);
      else if (a.kind === 'bookcat') this.on(a, 'down', catBookPose(a, now).f > 0.94, 'thud', a.x - 90, 0.8);
    }
  }

  private gadget(g: Gadget, now: number, plane: Plane): void {
    const b = beat(g, now);
    const on = (key: string, is: boolean, name: SoundName, volume = 1, x = g.x) => this.on(g, key, is, name, x, volume);
    const each = (key: string, value: number, name: SoundName, volume = 1) => this.each(g, key, value, name, g.x, volume);
    switch (g.kind) {
      case 'train': {
        const front = trainX(g, now);
        const out = front < g.x + TRAIN.half && front + TRAIN.length > g.x - TRAIN.half;
        on('out', out, 'whistle', 0.8, g.x + TRAIN.half);
        if (out) this.each(g, 'chug', Math.floor(now * 7), 'chug', front, 0.8);
        break;
      }
      case 'jackbox':
        on('wind', g.t >= 0, 'windup');
        on('out', jackPose(g).out > 0, 'spring');
        break;
      case 'parrot': {
        const { fluffed, flying } = parrotPose(g);
        on('hello', g.t >= 0, 'squawk', 0.6);
        on('ready', fluffed > 0, 'squawk', 1);
        on('fly', flying, 'flutter');
        break;
      }
      case 'hummingbird':
        each('dart', hummingbirdPose(g, now).stop, 'chirp', 0.7);
        break;
      case 'tinbird': {
        const { flying, spent } = tinbirdPose(g);
        on('wind', g.t >= 0, 'windup');
        on('fly', flying, 'flutter');
        on('land', spent, 'clatter', 0.9, g.x - 480);
        break;
      }
      case 'pigeons':
        on('coo', g.t >= 0, 'coo');
        pigeonPoses(g).forEach(({ flying, x }, i) => on(`fly${i}`, flying, 'flutter', 0.8, x));
        break;
      case 'popupbook': {
        const { up, creak } = bookPose(g, now);
        on('creak', creak > 0.5, 'creak');
        on('open', up > 0.3, 'paper');
        break;
      }
      case 'duck': {
        const { up, rattle } = duckPose(g, now);
        on('rattle', rattle > 0.5, 'clatter', 0.6);
        on('up', up > 0, 'splash', 0.8);
        on('quack', up > 0.8, 'quack');
        break;
      }
      case 'jukebox':
        each('note', Math.floor(now * 5.4), 'jukebox', 0.6);
        on('ready', jukeboxWarning(g, now) > 0, 'slideUp');
        on('flip', recordPoses(g, now).length > 0, 'flick');
        break;
      case 'toolbox': {
        const { out, rattle, loose } = toolboxPose(g, now);
        on('rattle', rattle > 0.5, 'clatter', 0.6);
        on('out', out > 0.1, 'spring');
        for (let i = 1; i <= LOOSE.hops.length; i++) on(`hop${i}`, loose !== null && loose.hop >= i, 'boing', 0.5 / i, loose?.x);
        break;
      }
      case 'balloon':
      case 'bubble':
        on('pop', g.poppedAt >= 0, g.kind === 'balloon' ? 'pop' : 'bubble');
        break;
      case 'mobile':
        each('turn', Math.floor(now * 2.2), 'musicBox', 0.8);
        break;
      case 'tuba':
        this.on(g, 'puff', tubaPower(g, now) > 0, 'tuba', g.x, 0.9, Math.floor(now / g.period + g.phase));
        break;
      case 'trombone':
        on('up', b < 0.5, 'tromboneUp', 0.9);
        on('down', b >= 0.5, 'tromboneDown', 0.9);
        break;
      case 'metronome':
        each('tick', Math.sign(metronomeAngle(g, now)), metronomeAngle(g, now) > 0 ? 'tick' : 'tock', 1.6);
        break;
      case 'flytrap':
        trapPoses(g, now).forEach(({ ready, shut, scale, x }, i) => {
          on(`ready${i}`, ready > 0 && scale === 1, 'creak', 1, x);
          on(`shut${i}`, shut > 0.5, 'chomp', scale, x);
        });
        break;
      case 'ghost':
        on('there', ghostPose(g, now).there > 0.75, 'boo', 0.8);
        break;
      case 'bat':
        on('wake', g.t >= 0, 'squeak');
        on('fly', g.t > 0.42, 'flutter');
        break;
      case 'spider': {
        const y = spiderY(g, now) - g.y;
        on('cut', g.poppedAt >= 0, 'snip');
        on('land', g.poppedAt >= 0 && y + g.y > FLOOR - 40, 'thud', 0.6);
        if (g.poppedAt >= 0) break;
        on('down', b < 0.35 && y > 4, 'slideDown');
        on('up', b > 0.55 && y < g.size - 4 && y > 0, 'slideUp');
        break;
      }
      case 'knight':
        on('raise', g.t >= 0, 'creak', 1.3);
        on('fall', axeAngle(g) < -1.5, 'clang');
        break;
      case 'catflap':
        on('peek', g.t > 0.1, 'yip', 0.6);
        on('push', g.poppedAt >= 0, 'lid');
        break;
      case 'dog':
        each('bark', barksSoFar(g), 'bark');
        on('hit', plane.rattled > 0.8, 'flutter');
        break;
      case 'umbrella':
        on('gasp', g.t >= 0, 'gasp');
        on('throw', g.t > 0.12, 'flick');
        on('land', g.t > 1.27, 'puff', 0.7, g.x + 320);
        break;
      case 'pond':
        // One frog, then the other.
        on('hello', g.t > 0.1, 'ribbit', 0.8, g.x - 158);
        on('reply', g.t > 0.75, 'ribbit', 0.6, g.x + 158);
        // Everyone at once, when someone drops in.
        if (plane.resting >= 0 && plane.resting < 4 && Math.abs(plane.x - g.x) < 140) {
          const calls = Math.floor(plane.resting / 0.38);
          this.each(g, 'party', calls, 'ribbit', g.x + (calls % 2 ? 158 : -158), 0.75);
          this.each(g, 'splashes', Math.floor(plane.resting / 0.6), 'plop', g.x, 0.5);
        }
        break;
      case 'line':
        for (const i of [0, 1]) on(`flap${i}`, billow(g, now, i).drop < g.size * 0.8, 'flick', 0.6);
        break;
      case 'mower': {
        const { x, lift } = mowerPose(g, now);
        on('leap', lift > 0, 'puff', 0.6, x);
        on('land', lift === 0, 'clatter', 0.5, x);
        break;
      }
      case 'bin': {
        const { x, lid } = binPose(g, now);
        on('clap', lid < 0.2, 'thud', 0.6, x);
        on('off', g.t > 0.5, 'clatter');
        break;
      }
      case 'owl':
        on('hoot', g.t >= 0, 'hoot');
        on('fly', owlPose(g).flying, 'flutter');
        break;
      case 'tubeman':
        each('flap', Math.floor(now * 1.4 + g.phase), 'paper', 0.45);
        break;
      case 'fish': {
        const { f } = fishPose(g, now);
        on('leap', f > 0 && f < 1, 'plip');
        on('home', f === 0, 'plop');
        break;
      }
      case 'chef': {
        const { f } = pancakePose(g, now);
        on('flip', f > 0, 'flick');
        on('land', f === 0, 'sizzle');
        break;
      }
      case 'drone':
        on('run', g.t >= 0, 'gasp', 0.8);
        if (kidSpeed(g) > 0) each('step', Math.floor(now * 5.4), 'tick', 0.35);
        break;
      case 'hoops': {
        const { y, f } = hoopsPose(g, now);
        on('bounce', y > FLOOR - 45, 'thud', 0.5, f > 1 ? g.x - HOOP : g.x);
        on('throw', f > 0, 'flick', 0.8);
        on('in', f > 0.98, 'puff', 0.6, g.x - HOOP);
        break;
      }
      case 'car':
        if (now - g.startledAt < ALARM_SECONDS) each('honk', Math.floor((now - g.startledAt) * 2.4), 'honk', 0.8);
        break;
      case 'motorbike': {
        const { revving, up, along } = bikePose(g, now);
        on('rev', revving, 'rev');
        on('land', along > 0 && up === 0, 'thud', 0.6, g.x - along - 205);
        break;
      }
      case 'tyre': {
        const { x, full, hop } = tyrePose(g, now);
        if (full < 1) each('pump', Math.floor(full * 5), 'puff', 0.35);
        on('away', hop > 0, 'pop', 1.1, x);
        for (let i = 2; i <= TYRE.hops + 1; i++) on(`hop${i}`, hop >= i, 'boing', 0.5, x);
        break;
      }
      case 'engine':
        each('way', Math.sign(engineAngle(g, now)), 'creak', 0.5);
        break;
      case 'pingpong':
        each('knock', pingPong(g, now).knocks, 'pock', 0.7);
        break;
      case 'repair':
        each('tap', Math.floor(now * 1.3 + g.phase), 'clink', 0.35);
        break;
      case 'canoe':
        if (g.size === 0) break;
        on('gasp', g.t >= 0, 'gasp', 1, g.x - CANOE.person);
        on('slip', g.t > 0.2, 'slideDown', 1.4);
        on('jam', g.t > 0.95, 'thud', 0.8);
        on('jam2', g.t > 1.22, 'thud', 1);
        on('woken', g.t > 1.3, 'meow', 0.6);
        break;
      case 'screen':
        if (g.t >= 0 && g.t < 1) each('slat', Math.floor(screenY(g) / 22), 'slat', 0.4);
        on('down', g.t > 0.95, 'thud', 0.5);
        break;
      case 'yoyo':
        on('down', b < 0.2, 'slideDown', 0.5);
        on('up', b > 0.6 && b < 0.8, 'slideUp', 0.5);
        on('caught', b > 0.82, 'tick', 0.7);
        break;
      case 'airer':
        each('creak', Math.floor(b * 2), 'creak', 0.5);
        break;
      case 'ladder':
        on('hatch', g.t > 0.05, 'creak', 0.9);
        on('slide', g.t > 0.5, 'slideDown', 0.8);
        on('down', g.t > 0.9, 'clatter', 0.7);
        break;
      case 'kite':
        each('flap', Math.floor(now * 2.2 + g.phase), 'paper', 0.35);
        break;
      case 'geese':
        if (g.t >= 0 && g.t < 4) this.each(g, 'call', Math.floor(g.t * 2.6), 'goose', geesePoses(g, now)[0]!.x, 0.6);
        break;
      case 'sawyer': {
        const { sawing, strokes } = sawPose(g, now);
        if (sawing) each('stroke', Math.floor(strokes * 2), 'flick', 0.55);
        break;
      }
      case 'rollerdoor':
        if (g.t >= 0) each('slat', Math.floor((shutterY(g) - g.y) / 13), 'slat', 0.7);
        on('shut', g.t > g.period + 0.35, 'thud', 0.7);
        break;
      case 'cattree':
        on('ready', g.t >= 0, 'meow', 0.7);
        on('swipe', treePose(g).out > 0, 'flick');
        break;
      case 'pool': {
        const { x, f } = poolPose(g, now);
        on('miscue', f > 0, 'tock', 1.3, g.x - POOL.spot);
        on('oops', f > 0.12, 'gasp', 0.6);
        on('land', f > 1, 'clink', 0.6, x);
        break;
      }
      case 'cannon': {
        const ball = cannonBall(g, now);
        on('fire', ball !== null, 'pop', 1.3);
        on('land', ball !== null && ball.f > 1, 'boing', 0.5, g.x - CANNON.reach);
        break;
      }
      case 'server':
        each('serve', g.served?.length ?? 0, 'pock', 1.3);
        on('spots', g.t >= 0, 'tick', 0.7);
        break;
      case 'rocket': {
        const { x, turn, flying, spent } = rocketPose(g);
        on('lit', g.t >= 0, 'sizzle', 0.9);
        on('away', flying, 'pop', 1.1);
        if (flying) this.each(g, 'turn', turn, 'slideUp', x, 0.45);
        on('down', spent, 'clatter', 0.7, x);
        break;
      }
      case 'crazyball': {
        const { x, bounces } = crazyPose(g, now);
        on('oops', g.t >= 0, 'gasp', 0.8);
        this.each(g, 'bounce', bounces, 'boing', x, 0.6);
        break;
      }
      case 'skipper':
        // As the rope passes under their feet.
        each('turn', Math.floor(now / g.period + g.phase + 0.5), 'slap');
        break;
      case 'sheep':
        sheepPoses(g, now).forEach((s, i) => on(`sheep${i}`, s.there > 0 && s.x < g.x + 170, 'baa', 0.8));
        break;
      default:
    }
  }

  /** Makes the sound when something becomes true. */
  private on(thing: object, key: string, is: boolean, name: SoundName, x: number, volume = 1, step = 0): void {
    if (this.changed(thing, key, is) && is) this.cues.push({ name, x, volume, step });
  }

  /** Makes the sound whenever a number changes. */
  private each(thing: object, key: string, value: number, name: SoundName, x: number, volume = 1): void {
    if (this.changed(thing, key, value)) this.cues.push({ name, x, volume, step: Math.abs(value) });
  }

  /** The first look at something never counts as a change. */
  private changed(thing: object, key: string, value: number | boolean): boolean {
    let seen = this.was.get(thing);
    if (!seen) this.was.set(thing, (seen = new Map()));
    const before = seen.get(key);
    seen.set(key, value);
    return before !== undefined && before !== value;
  }
}

/** How close the nearest thing playing its own music is, from 0 to 1. */
export function bandNear(world: World, plane: Plane): number {
  let nearest = 0;
  for (const s of world.solids) {
    if (s.kind === 'piano' || s.kind === 'speaker') nearest = Math.max(nearest, loudness(s.x + s.w / 2 - plane.x));
  }
  for (const g of world.gadgets) {
    if (g.kind === 'tuba' || g.kind === 'trombone' || g.kind === 'mobile' || g.kind === 'jukebox') nearest = Math.max(nearest, loudness(g.x - plane.x));
  }
  return nearest;
}

/** Steady sounds, and how loud each is. The loudest of each kind wins. */
export function humsAround(world: World, plane: Plane, flying: boolean): Hums {
  const hums: Hums = {};
  const now = world.time;
  const add = (name: HumName, x: number, volume = 1) => {
    const heard = volume * loudness(x - plane.x);
    if (heard > (hums[name]?.volume ?? 0)) hums[name] = { x, volume: heard };
  };
  if (flying) {
    const wind = windAt(world, plane.x, plane.y);
    // Always there, as vents stand out more with nothing behind them.
    const stream = Math.min(1, Math.abs(wind.up) / 500);
    hums.air = { x: plane.x, volume: 0.3 + 0.7 * stream + 0.1 * difficulty(plane.x, world.flatOut) };
  }
  for (const v of world.vacuums) add('vacuum', vacuumX(v, now));
  for (const f of world.fans) if (f.push !== 0 || f.up < 0) add('fan', f.x + f.w / 2, fanPower(f, now));
  for (const s of world.showers) add('water', s.x + s.w / 2);
  for (const s of world.storms) {
    add('rain', s.x + s.w / 2);
    add('gust', s.x + s.w / 2, gustPower(s, now));
  }
  for (const r of world.rooms) {
    if (r.theme !== 'outside') continue;
    const x = clamp(plane.x, r.x0, r.x1);
    add('rain', x);
    add('gust', x, 0.15 + 0.6 * updraft(now));
  }
  for (const a of world.performers) {
    if (a.kind === 'dryer') add('dryer', a.x);
    else if (a.kind === 'runner') add('treadmill', a.x);
  }
  for (const g of world.gadgets) {
    if (g.kind === 'beehive') add('bees', g.x);
    else if (g.kind === 'washer') add('washer', g.x);
    else if (g.kind === 'sprinkler') add('water', g.x, 0.7);
    else if (g.kind === 'drone') add('drone', g.x);
    else if (g.kind === 'mower') add('vacuum', mowerPose(g, now).x);
    else if (g.kind === 'hose') add('water', g.x, 0.8);
    else if (g.kind === 'tubeman') add('dryer', g.x, 0.6);
  }
  return hums;
}
