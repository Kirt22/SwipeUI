import type { PaletteCollection } from '../schema.ts';

/**
 * Galaxy Black Hole: ten palettes from the life of a black hole, from primordial gas a billion
 * years before it to new worlds a billion years after. Each slide is one gradient, top to bottom,
 * and each starts where the one before it ends, so the ten run as one spectrum from deep navy
 * through violet and gold to maroon. Colours are as printed on the slides.
 */
export const galaxyBlackHole: PaletteCollection = {
  slug: 'galaxy-black-hole',
  title: 'Galaxy Black Hole',
  summary:
    "A black hole's life in ten gradients, from primordial gas a billion years before it to new worlds a billion years after.",
  added: '2026-12-04',
  gradient: { angle: 180 },
  slide: { width: 246, height: 1230, artHeight: 840 },
  palettes: [
    {
      id: 'origin',
      name: 'Origin',
      blurb: 'Primordial gas cools and the first stars kindle: deep navy to cobalt.',
      steps: ['#08142E', '#0E2A5E', '#1B3C7A', '#274F9E'],
    },
    {
      id: 'first-light',
      name: 'First Light',
      blurb: 'The first galaxies light up: navy, sapphire and cornflower blue.',
      steps: ['#1B3C7A', '#254F9E', '#3F66B5', '#5A7FD1'],
    },
    {
      id: 'collision',
      name: 'Collision',
      blurb: 'Two galaxies merge in bursts of new stars: cobalt, periwinkle and lilac.',
      steps: ['#3F66B5', '#5A7FD1', '#7E8CFF', '#A397FF'],
    },
    {
      id: 'collapse',
      name: 'Collapse',
      blurb: "A massive star's core collapses: periwinkle, lilac and orchid.",
      steps: ['#7E8CFF', '#A397FF', '#B889FF', '#D7A1FF'],
    },
    {
      id: 'the-spin',
      name: 'The Spin',
      blurb: 'Gas spirals in under extreme gravity: violet, lilac and a gold disk.',
      steps: ['#B889FF', '#D7A1FF', '#FFD48A', '#FFB56E'],
    },
    {
      id: 'singularity',
      name: 'Singularity',
      blurb: 'The event horizon, where nothing escapes: gold, apricot and flame.',
      steps: ['#FFD48A', '#FFB56E', '#FF9F50', '#FF7A36'],
    },
    {
      id: 'jets',
      name: 'Jets',
      blurb: 'Relativistic jets blast out: tangerine, flame, coral and hot pink.',
      steps: ['#FF9F50', '#FF7A36', '#FF6A6A', '#FF4566'],
    },
    {
      id: 'afterglow',
      name: 'Afterglow',
      blurb: 'Shock waves set new stars alight: coral, hot pink and raspberry.',
      steps: ['#FF6A6A', '#FF4566', '#E8457A', '#C93A71'],
    },
    {
      id: 'enrichment',
      name: 'Enrichment',
      blurb: 'Heavy elements seed the galaxy: raspberry, crimson and garnet.',
      steps: ['#E8457A', '#C93A71', '#C6284D', '#A2243E'],
    },
    {
      id: 'new-worlds',
      name: 'New Worlds',
      blurb: 'New systems and second-generation life: crimson to deep maroon.',
      steps: ['#C6284D', '#A2243E', '#7A1D29', '#4A0D1B'],
    },
  ],
};
