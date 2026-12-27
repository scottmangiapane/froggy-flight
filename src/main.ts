import { Display } from './display.ts';
import { Game } from './game.ts';
import { Input } from './input.ts';
import { Loop } from './loop.ts';
import { platform } from './platform.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) throw new Error('Missing #game canvas');

const best = Number(await platform.load('best')) || 0;
const game = new Game(new Display(canvas), new Input(canvas), best);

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
  }
});
loop.start();

// Lets you inspect the running game from the browser console during development.
if (import.meta.env.DEV) Object.assign(window, { game });
