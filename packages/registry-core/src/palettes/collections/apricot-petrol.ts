import type { PaletteCollection } from '../schema.ts';

/**
 * Apricot and Petrol: one colour pair over ten slides. The first and the ninth print each colour
 * with its code and its shades, seven scenes in between are lit in the two, and the last sets both
 * in type. The slides are soft photographs whose flat areas are not one exact colour, so the pair
 * keeps only its two printed codes, and the theme works out its pale screen; Petrol is dark enough
 * to be dark mode's screen as printed.
 */
export const apricotPetrol: PaletteCollection = {
  slug: 'apricot-petrol',
  title: 'Apricot and Petrol',
  summary:
    'A soft apricot and a deep petrol teal in seven sunlit scenes: a peeled orange, a stair arch, a jellyfish, sea cliffs and a shell.',
  added: '2026-12-19',
  slide: { width: 246, height: 1230, artHeight: 1230 },
  pair: {
    slides: [
      { id: 'apricot', name: 'Apricot' },
      { id: 'citrus', name: 'Citrus' },
      { id: 'architecture', name: 'Architecture' },
      { id: 'glass', name: 'Glass' },
      { id: 'coast', name: 'Coast' },
      { id: 'balloon', name: 'Balloon' },
      { id: 'botanical', name: 'Botanical' },
      { id: 'shell', name: 'Shell' },
      { id: 'petrol', name: 'Petrol' },
      { id: 'typography', name: 'Typography' },
    ],
    poster: 'citrus',
  },
  palettes: [
    {
      id: 'apricot-and-petrol',
      name: 'Apricot and Petrol',
      blurb: 'A soft apricot and a deep petrol teal: warm light against deep water.',
      steps: ['#FFC486', '#103D40'],
      names: ['Apricot', 'Petrol'],
    },
  ],
};
