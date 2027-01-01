import type { Solid, SolidKind } from '../../world/furniture.ts';
import { blend, CORD_IN_DARK, type Palette } from '../palettes.ts';
import type { Wake } from '../scene.ts';
import type { Ctx } from '../shapes.ts';

/** What furniture's artwork is made with. */

/** Lampshades are paler than other furniture in the dark, as they hang where you fly. */
export const shadeIn = (p: Palette, dark: boolean): string => (dark ? blend(p.accent, CORD_IN_DARK, 0.5) : p.accent);

/** What furniture's drawing depends on, besides where it is. */
export interface Setting {
  p: Palette;
  dark: boolean;
  time: number;
  wake: Wake;
  planeX: number;
}

export type SolidArtist = (ctx: Ctx, s: Solid, setting: Setting) => void;
export type SolidArt = Partial<Record<SolidKind, SolidArtist>>;
