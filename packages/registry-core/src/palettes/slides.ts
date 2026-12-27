import type { Palette, PaletteCollection } from './schema.ts';

/** One slide of a collection's post, and the palette it opens. */
export type CollectionSlide = {
  /** Its id: its file is `NN-<id>` in the collection's folder, its exports `<id>-…`. */
  readonly id: string;
  /** What the wall's caption calls it. */
  readonly name: string;
  /** The palette it opens. */
  readonly palette: Palette;
};

/**
 * A collection's slides in the post's order: one per palette, or a colour pair's post's own
 * slides, which all open its one palette.
 */
export function collectionSlides(collection: PaletteCollection): CollectionSlide[] {
  const [pair] = collection.palettes;
  if (collection.pair && pair)
    return collection.pair.slides.map((slide) => ({
      id: slide.id,
      name: slide.name,
      palette: pair,
    }));
  return collection.palettes.map((palette) => ({ id: palette.id, name: palette.name, palette }));
}

/** The slide a palette's page shows beside its colours: its own, or a colour pair's poster. */
export function posterSlide(collection: PaletteCollection, palette: Palette): CollectionSlide {
  const slides = collectionSlides(collection);
  const id = collection.pair ? collection.pair.poster : palette.id;
  return slides.find((slide) => slide.id === id) ?? { id, name: palette.name, palette };
}
