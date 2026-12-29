import type { Display } from './display.ts';
import type { Catch, Run } from './run.ts';
import { WORLD_HEIGHT } from './world.ts';

/** What the screen shows: everything drawing needs to know, and how much of the world fits. */

/** Always shows at least this much, so a squarer screen sees as far ahead as a phone does. */
const MIN_VIEW_WIDTH = 1200;

/** Held upright there isn't the width for that. */
const MIN_VIEW_WIDTH_UPRIGHT = 760;

const PLANE_SCREEN_X = 0.26;

/** A button picked out without a pointer. */
export type Choice = 'music' | 'sound' | null;

export type CrashPose = { x: number; y: number; angle: number; rest: number; side: number };

export interface Scene {
  run: Run;
  time: number;
  trail: { x: number; y: number }[];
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
  chosen: Choice;
  /** Whether the sound and music buttons are showing. */
  buttons: boolean;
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
  Math.min(height / WORLD_HEIGHT, width / (width > height ? MIN_VIEW_WIDTH : MIN_VIEW_WIDTH_UPRIGHT));

/** The part of the world that's on screen while flying. */
export function viewOf(display: Display, planeX: number): { left: number; right: number } {
  const across = display.width / scaleOf(display);
  const left = planeX - across * PLANE_SCREEN_X;
  return { left, right: left + across };
}

/** How far something at this spot is swaying, -1 to 1. */
export type Wake = (x: number, y: number) => number;

export const STILL: Wake = () => 0;

/** How long beating the best score is celebrated for. */
export const CHEER_SECONDS = 1.6;
