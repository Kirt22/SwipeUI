import type { PaletteCollection } from '../schema.ts';

/**
 * Brand Aligned: ten apps known by their colours, one slide each, with the app's mark on one of its
 * colours, its name and four colours. Each slide prints them in its own order, so the palettes are
 * colour sets: each names its main colour, the one its buttons take. Colours are as printed on the
 * slides.
 */
export const brandAligned: PaletteCollection = {
  slug: 'brand-aligned',
  title: 'Brand Aligned',
  summary:
    "Ten apps you know by their colours, from Apple's black and blue to Duolingo's green, each as four colours to build with.",
  added: '2026-12-11',
  slide: { width: 738, height: 3690, artHeight: 3000 },
  palettes: [
    {
      id: 'apple',
      name: 'Apple',
      blurb: 'Black, silver and off-white, with a bright system blue for buttons and links.',
      steps: ['#000000', '#B8BEC3', '#F5F5F7', '#0071E3'],
      main: '#0071E3',
    },
    {
      id: 'spotify',
      name: 'Spotify',
      blurb: 'Near-black and white, with a bright green for buttons and a soft mint.',
      steps: ['#191414', '#1DB954', '#90F0B1', '#FFFFFF'],
      main: '#1DB954',
    },
    {
      id: 'figma',
      name: 'Figma',
      blurb: "The logo's orange, purple, blue and green, with the purple for buttons.",
      steps: ['#F7762E', '#A259FF', '#1ABCFE', '#0ACF83'],
      main: '#A259FF',
    },
    {
      id: 'airbnb',
      name: 'Airbnb',
      blurb: 'White and deep plum, with coral for buttons and a raspberry red beside it.',
      steps: ['#FFFFFF', '#FF5A5F', '#E61E4D', '#6A0038'],
      main: '#FF5A5F',
    },
    {
      id: 'dropbox',
      name: 'Dropbox',
      blurb: 'White and ice blue, with a vivid blue for buttons and deep navy for text.',
      steps: ['#FFFFFF', '#BDEAFF', '#0061FF', '#0C1E7F'],
      main: '#0061FF',
    },
    {
      id: 'stripe',
      name: 'Stripe',
      blurb: 'White and soft lavender, with a bright violet for buttons and navy for text.',
      steps: ['#FFFFFF', '#E9D5FF', '#635BFF', '#0A2540'],
      main: '#635BFF',
    },
    {
      id: 'discord',
      name: 'Discord',
      blurb: 'White and periwinkle, with blurple for buttons and charcoal for dark mode.',
      steps: ['#FFFFFF', '#B5BAFF', '#5865F2', '#23272A'],
      main: '#5865F2',
    },
    {
      id: 'slack',
      name: 'Slack',
      blurb: "White, with the logo's raspberry, gold and green, and the green for buttons.",
      steps: ['#FFFFFF', '#E01E5A', '#ECB22E', '#2EB67D'],
      main: '#2EB67D',
    },
    {
      id: 'duolingo',
      name: 'Duolingo',
      blurb: 'White, with a lime green for buttons, a sunny yellow and a bright orange.',
      steps: ['#FFFFFF', '#58CC02', '#FFD600', '#FF9600'],
      main: '#58CC02',
    },
    {
      id: 'asana',
      name: 'Asana',
      blurb: 'Deep plum, coral, salmon and cream, with the coral for buttons and links.',
      steps: ['#2D1836', '#F06A6A', '#F99B8A', '#FFF4E8'],
      main: '#F06A6A',
    },
  ],
};
