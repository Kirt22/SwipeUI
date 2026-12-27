import type { PaletteCollection } from '../schema.ts';

/**
 * Silicon Sunset, pixel edition: one colour pair, Sunset and Violet, over ten slides. The first
 * and the ninth print each colour with its code and eight shades as exact swatches, seven scenes in
 * between are drawn in the two as pixel art, and the last sets both in type. The pair keeps the
 * palest and the deepest shade too (Sunset's first, Violet's last), as printed.
 */
export const siliconSunset: PaletteCollection = {
  slug: 'silicon-sunset',
  title: 'Silicon Sunset',
  summary:
    'Sunset orange and dusk violet, drawn as pixel art: an old computer, a bridge in the fog, a coast road and a campus at dusk.',
  added: '2026-12-19',
  slide: { width: 246, height: 1230, artHeight: 1230 },
  pair: {
    slides: [
      { id: 'sunset', name: 'Sunset' },
      { id: 'computer', name: 'Computer' },
      { id: 'bridge', name: 'Bridge' },
      { id: 'floppy', name: 'Floppy' },
      { id: 'highway', name: 'Highway' },
      { id: 'keyboard', name: 'Keyboard' },
      { id: 'campus', name: 'Campus' },
      { id: 'satellite', name: 'Satellite' },
      { id: 'violet', name: 'Violet' },
      { id: 'typography', name: 'Typography' },
    ],
    poster: 'computer',
  },
  palettes: [
    {
      id: 'sunset-and-violet',
      name: 'Sunset and Violet',
      blurb: 'A warm sunset orange and a dusk violet, with their palest peach and deepest violet.',
      steps: ['#F8A36C', '#534080', '#FFF1E4', '#251B40'],
      names: ['Sunset', 'Violet'],
    },
  ],
};
