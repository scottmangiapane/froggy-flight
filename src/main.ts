import { Display } from './app/display.ts';
import { Game, type Scores } from './app/game.ts';
import { Input } from './app/input.ts';
import { Loop } from './app/loop.ts';
import { platform } from './app/platform.ts';
import { Counter } from './app/tally.ts';
import { Sound } from './audio/sound.ts';
import { recall } from './level/past.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) throw new Error('Missing #game canvas');

/** Each way of flying keeps its own scores. */
const load = async (saves: Scores['saves']): Promise<Scores> => ({
  saves, best: Number(await platform.load(saves.best)) || 0, counter: new Counter(await platform.load(saves.tally)),
});
const records = { usual: await load({ best: 'best', tally: 'tally' }), unfrogiving: await load({ best: 'bestUnfrogiving', tally: 'tallyUnfrogiving' }) };
const sound = new Sound((await platform.load('sound')) !== 'off', (await platform.load('music')) !== 'off');
const game = new Game(new Display(canvas), new Input(canvas), sound, records, recall(await platform.load('past')));

window.addEventListener('blur', () => game.pause());
platform.onBack(() => game.back());

let awake = false;
const loop = new Loop((dt) => {
  game.update(dt);
  game.render();
  if (game.busy !== awake) platform.keepAwake((awake = game.busy));
});

/** Our music starts switched off if the player has their own on. That can only be told apart from ours while the game's silent. */
const checkMusic = async (afresh: boolean) => {
  if (!sound.silent) return false;
  const slow = new Promise<null>((resolve) => setTimeout(() => resolve(null), 1000));
  const playing = await Promise.race([platform.musicPlaying(), slow]);
  // A press may have started a sound while the phone was answering.
  if (playing === null || !sound.silent) return false;
  sound.makeWay(playing, afresh);
  return true;
};
/** Whether the player has just come back, and their music hasn't been checked for since. */
let returned = true;
const lookForMusic = async () => {
  if (await checkMusic(returned)) returned = false;
};

let active = true;
platform.onActiveChange(async (nowActive) => {
  active = nowActive;
  if (active) {
    returned = true;
    // Before anything makes a sound.
    await lookForMusic();
    if (active) loop.start();
  } else {
    game.pause();
    loop.stop();
    sound.sleep(true);
  }
});
void lookForMusic();
// Again until the first press, as phones can be slow to answer, and music can be started without leaving the game.
setInterval(() => {
  if (active) void lookForMusic();
}, 1000);
loop.start();

// Lets you inspect the running game from the browser console during development.
if (import.meta.env.DEV) Object.assign(window, { game, sound });
