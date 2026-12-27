import { z } from 'zod';
import { luminance } from './color.ts';
import { lightestFirst, paletteTone } from './tone.ts';

/** A colour as printed on a palette slide: `#` and six capital hex digits. */
export const paletteHexSchema = z
  .string()
  .regex(/^#[0-9A-F]{6}$/, 'Write colours as #RRGGBB in capitals, as the slide prints them.');

const idSchema = z.string().regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/, 'Use a kebab-case id.');

/** What every palette has besides its colours. */
const paletteFields = {
  /** Kebab-case id, unique in its collection; the last part of the palette page's address. */
  id: idSchema,
  /** The name printed on the slide. */
  name: z.string().min(1).max(24),
  /** One line about the look, for the palette page and its social card. */
  blurb: z.string().min(20).max(90),
};

/** One palette: five colours in the order its slide prints them. */
export const paletteSchema = z.strictObject({
  ...paletteFields,
  /**
   * The five colours as the slide prints them: darkest first (a dark palette, such as Minimal
   * Spectrum's) or lightest first (a light one, such as Liquid Glass's), one way throughout.
   */
  steps: z
    .tuple([
      paletteHexSchema,
      paletteHexSchema,
      paletteHexSchema,
      paletteHexSchema,
      paletteHexSchema,
    ])
    .refine((steps) => {
      const levels = steps.map((step) => luminance(step));
      const rising = levels.every((level, i) => i === 0 || level > (levels[i - 1] ?? 1));
      const falling = levels.every((level, i) => i === 0 || level < (levels[i - 1] ?? 0));
      return rising || falling;
    }, 'List the five colours as the slide prints them: darkest to lightest, or lightest to darkest.'),
});

/**
 * One palette of a gradient collection: the four colours of the gradient its slide shows, in the
 * order the slide prints them (from, via, via, to). A gradient runs through any lightness, so the
 * theme reads its colours by lightness instead (see `themeRamp`).
 */
export const gradientPaletteSchema = z.strictObject({
  ...paletteFields,
  /** The gradient's four colours as the slide prints them: from, via, via and to. */
  steps: z.tuple([paletteHexSchema, paletteHexSchema, paletteHexSchema, paletteHexSchema]),
});

/**
 * One palette of a colour set: four colours as its slide prints them, in no order of lightness
 * (a brand's colours, say), and `main`, the one it is known by. The theme puts the main colour on
 * the buttons, links and active tab, and finds the screens and text among the other three (see
 * `setParts`).
 */
export const setPaletteSchema = z
  .strictObject({
    ...paletteFields,
    /** The four colours as the slide prints them. */
    steps: z.tuple([paletteHexSchema, paletteHexSchema, paletteHexSchema, paletteHexSchema]),
    /** The colour the palette is known by, one of its four: buttons, links and the active tab. */
    main: paletteHexSchema,
  })
  .refine(
    (palette) => palette.steps.includes(palette.main),
    "Name one of the palette's own four colours as its main colour.",
  );

/**
 * One palette of a colour pair: the two colours a post is made of, as it names them,
 * a light one and a deep one in either order (Sunset and Violet). Where its slides print their
 * shades as exact swatches, it keeps the palest and the deepest too, which become light mode's
 * screen and dark mode's; without them the theme works both out from the pair. The deep colour
 * leads in light mode and the light one in dark mode (see `pairParts`).
 */
export const pairPaletteSchema = z
  .strictObject({
    ...paletteFields,
    /**
     * The pair's two colours as the post prints them, in its order; then, where its slides print
     * them exactly, the palest and the deepest of their shades.
     */
    steps: z.union([
      z.tuple([paletteHexSchema, paletteHexSchema]),
      z.tuple([paletteHexSchema, paletteHexSchema, paletteHexSchema, paletteHexSchema]),
    ]),
    /** The names the post gives its two colours, in the same order. */
    names: z.tuple([z.string().min(1).max(16), z.string().min(1).max(16)]),
  })
  .refine((palette) => palette.steps[0] !== palette.steps[1], 'A pair is two different colours.')
  .refine((palette) => {
    const [first, second, palest, deepest] = palette.steps;
    if (palest === undefined || deepest === undefined) return true;
    const levels = [first, second].map((step) => luminance(step));
    return levels.every((level) => luminance(palest) > level && luminance(deepest) < level);
  }, "List a pair's shades after its two colours: the palest, then the deepest.");

/** Where the art sits on a collection's slides, for the website's crops. */
export const slideSchema = z.strictObject({
  /** The slide's size in pixels. */
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  /**
   * The rows from the top that hold only art, above the printed name and colours. A colour pair's
   * slides are shown whole, so theirs is the slide's height.
   */
  artHeight: z.number().int().positive(),
});

/** One slide of a colour pair's post, which is not a palette of its own. */
export const pairSlideSchema = z.strictObject({
  /** Kebab-case id, unique in its post; its file is `NN-<id>.png`. */
  id: idSchema,
  /** What it shows, as the wall's caption names it. */
  name: z.string().min(1).max(24),
});

/**
 * A colour pair's post: its slides in the post's order (its two colours, the scenes
 * drawn in them and a type slide), as they are not a palette each, and the slide its palette's
 * page shows.
 */
export const pairPostSchema = z
  .strictObject({
    slides: z.array(pairSlideSchema).min(2).max(12),
    /** The id of the slide the pair's page shows beside its colours. */
    poster: idSchema,
  })
  .refine(
    (post) => new Set(post.slides.map((slide) => slide.id)).size === post.slides.length,
    'Each slide of a post needs its own id.',
  )
  .refine(
    (post) => post.slides.some((slide) => slide.id === post.poster),
    "Name one of the post's own slides as its poster.",
  );

/** A collection: the palettes of one post, in the post's order. */
export const paletteCollectionSchema = z
  .strictObject({
    /** Kebab-case id; the collection page's address. */
    slug: idSchema,
    /** The collection's title, as the post names it. */
    title: z.string().min(1).max(32),
    /** One sentence about the collection. */
    summary: z.string().min(40).max(140),
    /** The day the collection was added to the website (YYYY-MM-DD). */
    added: z.iso.date(),
    /**
     * The material the slides show. `glass` palettes are made for SwipeUI's Glass material: their
     * theme code turns it on, and their pages show it. Leave it out for solid colour.
     */
    material: z.enum(['solid', 'glass']).optional(),
    /**
     * A gradient collection's slides each show one gradient, from one colour through two more to a
     * fourth, at `angle` degrees as CSS reads it (180 runs top to bottom). Its palettes are those
     * four colours. Leave it out for five-colour palettes.
     */
    gradient: z.strictObject({ angle: z.number().int().min(0).max(359) }).optional(),
    slide: slideSchema,
    /**
     * A colour pair's post: its slides, which are not a palette each. Its one palette is the pair.
     * Leave it out when each slide is a palette.
     */
    pair: pairPostSchema.optional(),
    /**
     * Five-colour palettes; in a gradient collection, its gradients' four colours; in a colour
     * set, four colours each with its main one; in a colour pair's post, the pair alone.
     */
    palettes: z
      .array(z.union([paletteSchema, gradientPaletteSchema, setPaletteSchema, pairPaletteSchema]))
      .min(1)
      .max(12),
  })
  .refine(
    (collection) =>
      new Set(collection.palettes.map((palette) => palette.id)).size === collection.palettes.length,
    'Each palette in a collection needs its own id.',
  )
  .refine(
    (collection) => collection.slug !== 'page',
    'Choose another slug: /palettes/page/<n> holds the palettes index after its first page.',
  )
  .refine(
    (collection) =>
      collection.pair
        ? collection.slide.artHeight === collection.slide.height
        : collection.slide.artHeight < collection.slide.height,
    "The art sits above the printed colours, so it is shorter than the slide; a colour pair's slides are shown whole.",
  )
  .refine(
    (collection) =>
      collection.pair
        ? collection.palettes.length === 1 &&
          collection.gradient === undefined &&
          collection.palettes.every((palette) => 'names' in palette)
        : collection.palettes.length >= 2 &&
          collection.palettes.every((palette) => !('names' in palette)),
    "A colour pair's post has one palette, the pair, and its slides; every other collection has a palette per slide, two or more.",
  )
  .refine(
    (collection) =>
      collection.palettes.every((palette) =>
        'main' in palette || 'names' in palette
          ? collection.gradient === undefined
          : (palette.steps.length === 4) === (collection.gradient !== undefined),
      ),
    "A gradient collection's palettes are its gradients' four colours; a colour set's are four colours and their main one; every other palette is five.",
  )
  .refine(
    (collection) => new Set(collection.palettes.map((palette) => 'main' in palette)).size === 1,
    'Give every palette of a colour set its main colour, and no palette of another collection one.',
  )
  .refine(
    // A gradient's colours are named by place (from, via, to) and a colour set's by role, so their
    // palettes may differ in tone.
    (collection) =>
      collection.gradient !== undefined ||
      collection.palettes.some((palette) => 'main' in palette) ||
      new Set(
        collection.palettes.map((palette) => `${lightestFirst(palette)} ${paletteTone(palette)}`),
      ).size === 1,
    'Print every palette in a collection the same way and keep them all dark or all light, so one set of role names fits.',
  );

/**
 * A palette: five colours, a gradient's four, a colour set's four and its main one, or a colour
 * pair's two and their names.
 */
export type Palette =
  | z.infer<typeof paletteSchema>
  | z.infer<typeof gradientPaletteSchema>
  | z.infer<typeof setPaletteSchema>
  | z.infer<typeof pairPaletteSchema>;
/** A colour set's palette: four colours and the main one. */
export type SetPalette = z.infer<typeof setPaletteSchema>;
/** A colour pair's palette: its two colours, their names and, where printed, two shades. */
export type PairPalette = z.infer<typeof pairPaletteSchema>;
/** A colour pair's post: its slides and its poster. */
export type PairPost = z.infer<typeof pairPostSchema>;
/** One slide of a colour pair's post. */
export type PairSlide = z.infer<typeof pairSlideSchema>;
export type PaletteCollection = z.infer<typeof paletteCollectionSchema>;
export type PaletteSlide = z.infer<typeof slideSchema>;
export type PaletteMaterial = NonNullable<PaletteCollection['material']>;
export type PaletteGradient = NonNullable<PaletteCollection['gradient']>;
