import type { PaletteCollection } from '../schema.ts';

/**
 * Floral: ten flowers from around the world, each slide a place and its flower. Each slide prints
 * its palette from the palest petal to the boldest colour. Colours are as printed on the slides.
 */
export const floral: PaletteCollection = {
  slug: 'floral',
  title: 'Floral',
  summary:
    "Ten flowers from around the world, from Japan's sakura to Iceland's lupine, each rising from a pale petal to its boldest colour.",
  added: '2026-12-11',
  slide: { width: 738, height: 3690, artHeight: 3100 },
  palettes: [
    {
      id: 'sakura',
      name: 'Sakura',
      blurb: 'Cherry blossom under Mount Fuji: petal white, blush and a vivid sakura pink.',
      steps: ['#FFF4FC', '#FFC9E1', '#FF9CCC', '#FF7EB6', '#FF4E96'],
    },
    {
      id: 'tulip',
      name: 'Tulip',
      blurb: 'Dutch tulip fields at sunset: cream, apricot and a bright tulip red.',
      steps: ['#FFE8D3', '#FFD3AA', '#FFB37F', '#FF7E3C', '#FF4C3C'],
    },
    {
      id: 'lotus',
      name: 'Lotus',
      blurb: 'A lotus pond in India: cream, pale mint and a fresh lily-pad green.',
      steps: ['#F8F9E9', '#E4F5C8', '#D3F2A8', '#8EE17E', '#6CBF3C'],
    },
    {
      id: 'lavender',
      name: 'Lavender',
      blurb: 'Lavender fields in France: pale lilac through to a deep royal purple.',
      steps: ['#E6D7FF', '#D4BFFF', '#C3A8FF', '#9B6BFF', '#7A3ED2'],
    },
    {
      id: 'hibiscus',
      name: 'Hibiscus',
      blurb: 'A Hawaiian hibiscus: blush pink, coral and a deep hibiscus red.',
      steps: ['#FFE2E9', '#FFB7D1', '#FF87A4', '#FF4970', '#E71F52'],
    },
    {
      id: 'heliconia',
      name: 'Heliconia',
      blurb: "Heliconia leaves in Brazil's rainforest: pale lime to a deep jungle green.",
      steps: ['#E6F9D0', '#D5F0A4', '#BDE970', '#88C926', '#3E7F17'],
    },
    {
      id: 'bougainvillea',
      name: 'Bougainvillea',
      blurb: 'Bougainvillea over a Moroccan doorway: soft pink, hot pink and deep magenta.',
      steps: ['#FFD7EB', '#FF9ED7', '#FF62B4', '#FF2D8A', '#C71585'],
    },
    {
      id: 'wattle',
      name: 'Wattle',
      blurb: 'Golden wattle in Australia: cream, butter yellow and a warm wattle gold.',
      steps: ['#FFF8E1', '#FFEDA5', '#FFE16A', '#FFD700', '#E6A800'],
    },
    {
      id: 'wisteria',
      name: 'Wisteria',
      blurb: 'Wisteria over an Italian villa: lilac mist deepening to an electric violet.',
      steps: ['#E7D9FF', '#DBC2FF', '#D3B5FF', '#A87BE7', '#8B4CEC'],
    },
    {
      id: 'lupine',
      name: 'Lupine',
      blurb: 'Lupines by an Icelandic waterfall: ice blue, periwinkle and a deep lupine blue.',
      steps: ['#E3F1FF', '#B0D7FF', '#91B5FC', '#7D8CFA', '#4E6EEC'],
    },
  ],
};
