import type { Display } from '../app/display.ts';
import type { Mode } from '../app/game.ts';
import type { Catch, Run } from '../flight/run.ts';
import { clamp01, scatter } from '../maths.ts';
import { WORLD_HEIGHT } from '../world/space.ts';

/** What the screen shows: everything drawing needs to know, and how much of the world fits. */

/** Always shows at least this much, so a squarer screen sees as far ahead as a phone does. */
const MIN_VIEW_WIDTH = 1100;

/** Held upright there isn't the width for that. */
const MIN_VIEW_WIDTH_UPRIGHT = 700;

const PLANE_SCREEN_X = 0.26;

/** A button picked out without a pointer. */
export type Choice = 'mode' | 'fullScreen' | 'sound' | 'privacy' | null;

export type CrashPose = { x: number; y: number; angle: number; rest: number; side: number };

export interface Scene {
  run: Run;
  time: number;
  trail: { x: number; y: number }[];
  /** How high the plane has been lately, every so often. */
  heights: readonly { x: number; y: number }[];
  /** Points floating up from eaten bugs; t is when they appeared. */
  popups: (Catch & { t: number })[];
  score: number;
  best: number;
  /** Seconds into the frog's escape: 0 until the first press, and null once flying. */
  intro: number | null;
  paused: boolean;
  /** Whether each is switched on. */
  sound: boolean;
  music: boolean;
  /** Whether it's filling the screen, or null if that can't be changed. */
  fullScreen: boolean | null;
  chosen: Choice;
  /** Whether the buttons in the corner are showing. */
  buttons: boolean;
  mode: {
    /** Whether this flight is Unfrogiving. */
    flatOut: boolean;
    /** The best scores on the switch between the two, or null if it isn't showing. */
    bests: Readonly<Record<Mode, number>> | null;
    /** Whether this flight's what unlocked it. */
    unlocked: boolean;
  };
  /** Seconds since the crash, or null while flying. */
  crashTime: number | null;
  crashPose: CrashPose;
  /** Where the best score was beaten, and how many seconds ago. */
  cheer: { x: number; since: number } | null;
  /** Still learning, so a reminder of how to fly wouldn't hurt. */
  beginner: boolean;
  /** Fades the new run in, from 1 to 0. */
  wipe: number;
}

export const scaleOf = ({ width, height }: Display): number =>
  Math.min(height / WORLD_HEIGHT, width / (width >= height ? MIN_VIEW_WIDTH : MIN_VIEW_WIDTH_UPRIGHT));

/** The part of the world that's on screen while flying. */
export function viewOf(display: Display, planeX: number): { left: number; right: number } {
  const across = display.width / scaleOf(display);
  const left = planeX - across * PLANE_SCREEN_X;
  return { left, right: left + across };
}

/** How far something at this spot is swaying, -1 to 1. */
export type Wake = (x: number, y: number) => number;

export const STILL: Wake = () => 0;

/** How crooked the plane has left something that hangs here: it swings, then settles out of true. */
export function crookedness({ heights, run }: Scene, x: number, y: number): number {
  const past = run.plane.x - x;
  const height = past > 0 && heights.find((h) => h.x >= x);
  if (!height) return 0;
  const closeness = clamp01(1.3 * (1 - Math.abs(height.y - y) / 260));
  const side = scatter(Math.round(x / 10)) < 0.5 ? -1 : 1;
  return closeness * (0.13 * Math.exp(-past / 210) * Math.sin(past / 32) + side * 0.065 * (1 - Math.exp(-past / 130)));
}

/** Presses are ignored until this long after a crash, so a panicked tap doesn't skip what happened. The button to go again appears just then. */
export const RESTART_DELAY = 0.5;

/** When the room starts to dim after a crash. */
export const OVER_AT = 0.25;

/** How long beating the best score is celebrated for. */
export const CHEER_SECONDS = 1.6;
