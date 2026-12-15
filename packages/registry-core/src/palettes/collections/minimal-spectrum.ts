import type { PaletteCollection } from '../schema.ts';

/**
 * Minimal Spectrum: ten palettes from one band of light. Side by side, the ten slides make one
 * panorama, an arc that rises from deep blue to morning cream. Colours are as printed on the slides.
 */
export const minimalSpectrum: PaletteCollection = {
  slug: 'minimal-spectrum',
  title: 'Minimal Spectrum',
  summary:
    'Ten minimal palettes cut from one band of light, from deep-space blue to morning cream.',
  added: '2026-12-04',
  slide: { width: 738, height: 3690, artHeight: 2900 },
  palettes: [
    {
      id: 'void',
      name: 'Void',
      blurb: 'Deep-space navy that rises to a cold, clear blue.',
      steps: ['#050B16', '#0B2042', '#174C91', '#377FDC', '#9CCBFF'],
    },
    {
      id: 'orbit',
      name: 'Orbit',
      blurb: 'Midnight indigo with a bright electric-blue accent.',
      steps: ['#080E25', '#142C58', '#2257A5', '#447BFA', '#A3C4FF'],
    },
    {
      id: 'radiance',
      name: 'Radiance',
      blurb: 'Ink violet that glows into soft lavender.',
      steps: ['#100D29', '#30245F', '#6742C6', '#A18AFF', '#E7D8FF'],
    },
    {
      id: 'plasma',
      name: 'Plasma',
      blurb: 'Plum and orchid with a charged magenta lift.',
      steps: ['#1C102C', '#54226D', '#9639C2', '#D46AE6', '#F8C9FA'],
    },
    {
      id: 'fusion',
      name: 'Fusion',
      blurb: 'Wine-dark berry warming into blush pink.',
      steps: ['#291221', '#6D254C', '#B93770', '#F276AD', '#FFD0E5'],
    },
    {
      id: 'ignition',
      name: 'Ignition',
      blurb: 'Burnt maroon with a coral flame and peach light.',
      steps: ['#2B1117', '#742C35', '#D34F48', '#FF8B70', '#FFD0B3'],
    },
    {
      id: 'flare',
      name: 'Flare',
      blurb: 'Ember brown that flares into tangerine and apricot.',
      steps: ['#2B140D', '#743516', '#D76A26', '#FFA05C', '#FFDDAD'],
    },
    {
      id: 'aurora',
      name: 'Aurora',
      blurb: 'Bronze shadow rising into honey gold and cream.',
      steps: ['#28190C', '#78501C', '#CB8B28', '#F5B94F', '#FFE6A2'],
    },
    {
      id: 'dusk',
      name: 'Dusk',
      blurb: 'Smoky cocoa softening into clay and sand.',
      steps: ['#211817', '#554139', '#9D7966', '#CDA78D', '#F4DDC5'],
    },
    {
      id: 'dawn',
      name: 'Dawn',
      blurb: 'Warm charcoal resolving into linen and morning light.',
      steps: ['#211D1C', '#62534D', '#A79589', '#D6C4B4', '#FFF4E5'],
    },
  ],
};
