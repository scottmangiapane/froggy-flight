import { Display } from './display.ts';
import { Game } from './game.ts';
import { Input } from './input.ts';
import { Loop } from './loop.ts';
import { platform } from './platform.ts';
import { Sound } from './sound.ts';
import { Counter } from './tally.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) throw new Error('Missing #game canvas');

const best = Number(await platform.load('best')) || 0;
const farthest = Number(await platform.load('farthest')) || 0;
const sound = new Sound((await platform.load('sound')) !== 'off', (await platform.load('music')) !== 'off');
const game = new Game(new Display(canvas), new Input(canvas), sound, best, farthest, new Counter(await platform.load('tally')));

window.addEventListener('blur', () => game.pause());
platform.onBack(() => game.back());

const loop = new Loop((dt) => {
  game.update(dt);
  game.render();
});

platform.onActiveChange((active) => {
  if (active) {
    loop.start();
  } else {
    game.pause();
    loop.stop();
    sound.sleep(true);
  }
});
loop.start();

// Our music makes way for the player's own. This can only be told apart from ours while the game's silent.
const checkMusic = async () => {
  if (!sound.silent) return;
  const playing = await platform.musicPlaying();
  if (sound.silent) sound.givesWay = playing;
};
void checkMusic();
setInterval(() => void checkMusic(), 500);

// Lets you inspect the running game from the browser console during development.
if (import.meta.env.DEV) Object.assign(window, { game, sound });
