import type { PaletteCollection } from '../schema.ts';

/**
 * Liquid Glass: ten palettes of tinted glass. Each slide prints its palette from the palest tint to
 * one vivid colour, and the palettes are made for the Glass material, so their theme code turns it
 * on. Colours are as printed on the slides.
 */
export const liquidGlass: PaletteCollection = {
  slug: 'liquid-glass',
  title: 'Liquid Glass',
  summary:
    'Ten palettes of tinted glass, each rising from a pale frost to one vivid colour, made for the Glass material.',
  added: '2026-12-04',
  material: 'glass',
  slide: { width: 738, height: 3690, artHeight: 2330 },
  palettes: [
    {
      id: 'frost',
      name: 'Frost',
      blurb: 'Ice-white glass that deepens to a clear sky blue.',
      steps: ['#E9F7FE', '#BDEDFE', '#85E2FE', '#47D6FE', '#01BEFE'],
    },
    {
      id: 'aqua',
      name: 'Aqua',
      blurb: 'Pale water that deepens to a bright electric blue.',
      steps: ['#E4F2FE', '#BDE0FD', '#7FC5FE', '#44A0FE', '#0170FD'],
    },
    {
      id: 'nova',
      name: 'Nova',
      blurb: 'Lilac frost that ends in a vivid ultraviolet.',
      steps: ['#F1E9FD', '#DFC9FD', '#C9A4FD', '#9F5EFD', '#7E04FD'],
    },
    {
      id: 'orchid',
      name: 'Orchid',
      blurb: 'Blush-pink glass that blooms into hot magenta.',
      steps: ['#FEE6F8', '#FEC5F3', '#FD9BE8', '#FE56DA', '#FD03CD'],
    },
    {
      id: 'flux',
      name: 'Flux',
      blurb: 'Peach glass that heats up to a molten orange-red.',
      steps: ['#FEE5E1', '#FEC7BB', '#FD9F8C', '#FE7457', '#FE4C02'],
    },
    {
      id: 'solar',
      name: 'Solar',
      blurb: 'Cream glass that warms to a bright amber orange.',
      steps: ['#FEF2DB', '#FEE6A9', '#FED571', '#FEBD3D', '#FE9D01'],
    },
    {
      id: 'lime',
      name: 'Lime',
      blurb: 'Pale citrus glass that sharpens to an electric green.',
      steps: ['#F4FEE4', '#E1FDB3', '#BFFC75', '#87FC33', '#3FFD03'],
    },
    {
      id: 'cyan',
      name: 'Cyan',
      blurb: 'Mint glass that brightens to a vivid aqua.',
      steps: ['#E2FDF6', '#C1FCF1', '#86FBE8', '#2EFBDD', '#04F1CF'],
    },
    {
      id: 'aurora',
      name: 'Aurora',
      blurb: 'Cloud-white glass that settles into a soft cornflower blue.',
      steps: ['#E8F4FD', '#CCE7FD', '#A3D6FD', '#6FB9FD', '#4296FD'],
    },
    {
      id: 'haze',
      name: 'Haze',
      blurb: 'Lavender mist that deepens to a vivid violet.',
      steps: ['#EFE8FD', '#E6C9FD', '#D6ADFD', '#B476FD', '#9F49FD'],
    },
  ],
};
