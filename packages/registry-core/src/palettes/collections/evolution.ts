import type { PaletteCollection } from '../schema.ts';

/**
 * Evolution: ten palettes from Earth's deep time, one era each, from the magma ocean 4.5 billion
 * years ago to tonight. Each slide is one gradient, top to bottom, from one colour through two more
 * to a fourth, and prints those four colours. Colours are as printed on the slides.
 */
export const evolution: PaletteCollection = {
  slug: 'evolution',
  title: 'Evolution',
  summary:
    "Earth's story in ten gradients, from a molten world 4.5 billion years ago to tonight's sky.",
  added: '2026-12-04',
  gradient: { angle: 180 },
  slide: { width: 738, height: 3690, artHeight: 2700 },
  palettes: [
    {
      id: 'molten',
      name: 'Molten',
      blurb: 'A magma ocean under a young moon: plum dusk, ember red and lava orange.',
      steps: ['#2A1522', '#5C1A16', '#DB5A22', '#2A0F0F'],
    },
    {
      id: 'first-life',
      name: 'First Life',
      blurb: 'Shallow seas and the first living mats: cream, apricot, lichen and sage.',
      steps: ['#FCE8D2', '#F6CCA6', '#D3D3A8', '#92BBA2'],
    },
    {
      id: 'oxygen',
      name: 'Oxygen',
      blurb: 'The first oxygen rusts the iron: blush, peach and rust.',
      steps: ['#F8DBCB', '#EDAD8E', '#D6805E', '#C26248'],
    },
    {
      id: 'snowball',
      name: 'Snowball',
      blurb: 'Ice from pole to equator: snow white through glacier blue.',
      steps: ['#F7FAFC', '#DFEDF7', '#B3D2EA', '#7FAAD3'],
    },
    {
      id: 'first-eyes',
      name: 'First Eyes',
      blurb: 'The first eyes open in a Cambrian sea: mint, aqua and lagoon teal.',
      steps: ['#D7F7F1', '#9BE5DD', '#4FC3C3', '#2E98B0'],
    },
    {
      id: 'coal-forest',
      name: 'Coal Forest',
      blurb: 'Giant ferns in air rich with oxygen: sage, fern and forest-floor green.',
      steps: ['#4C7769', '#2F5E48', '#284A2E', '#141F14'],
    },
    {
      id: 'last-sunset',
      name: 'Last Sunset',
      blurb: "The dinosaurs' last evening: violet sky, orchid cloud and coral sun.",
      steps: ['#5A4A8C', '#9E5F90', '#E58272', '#3A1E3C'],
    },
    {
      id: 'ice-age',
      name: 'Ice Age',
      blurb: 'Frost over the mammoth steppe: ice white, lavender grey and slate.',
      steps: ['#EEF0F6', '#D4D8E8', '#A9B2CC', '#7884A6'],
    },
    {
      id: 'harvest',
      name: 'Harvest',
      blurb: 'The first farms at harvest time: cream, wheat, honey and clay.',
      steps: ['#FFF2DA', '#F8D79B', '#EBAF5E', '#C9784A'],
    },
    {
      id: 'tonight',
      name: 'Tonight',
      blurb: 'A city night under a clear sky: midnight navy, indigo and streetlight gold.',
      steps: ['#090D22', '#1B2858', '#C98F4A', '#16142C'],
    },
  ],
};
