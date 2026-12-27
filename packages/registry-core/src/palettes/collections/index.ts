import type { Palette, PaletteCollection } from '../schema.ts';
import { minimalSpectrum } from './minimal-spectrum.ts';
import { liquidGlass } from './liquid-glass.ts';
import { evolution } from './evolution.ts';
import { galaxyBlackHole } from './galaxy-black-hole.ts';
import { floral } from './floral.ts';
import { brandAligned } from './brand-aligned.ts';
import { siliconSunset } from './silicon-sunset.ts';
import { apricotPetrol } from './apricot-petrol.ts';

/** Every palette collection, newest first. */
export const PALETTE_COLLECTIONS: readonly PaletteCollection[] = [
  siliconSunset,
  apricotPetrol,
  brandAligned,
  floral,
  galaxyBlackHole,
  evolution,
  liquidGlass,
  minimalSpectrum,
];

/** A palette's reference: `<collection>/<palette>`, as page addresses and the skill use it. */
export type PaletteRef = `${string}/${string}`;

/** Every palette's reference, in collection order. */
export const PALETTE_REFS: readonly PaletteRef[] = PALETTE_COLLECTIONS.flatMap((collection) =>
  collection.palettes.map((palette): PaletteRef => `${collection.slug}/${palette.id}`),
);

/** A collection by its slug. */
export function findCollection(slug: string): PaletteCollection | undefined {
  return PALETTE_COLLECTIONS.find((collection) => collection.slug === slug);
}

/** A palette and its collection, by reference (`minimal-spectrum/void`). */
export function findPalette(
  ref: string,
): { collection: PaletteCollection; palette: Palette } | undefined {
  const [slug, id] = ref.split('/');
  const collection = slug ? findCollection(slug) : undefined;
  const palette = collection?.palettes.find((candidate) => candidate.id === id);
  return collection && palette ? { collection, palette } : undefined;
}
