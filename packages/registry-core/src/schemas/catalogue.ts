import { z } from 'zod';
import {
  itemMetaSchema,
  itemNameSchema,
  itemTypeSchema,
  presetMetaSchema,
  sourceItemMetaSchema,
} from './item.ts';

/**
 * One entry in `/r/index.json`. The index lists Pro items so agents and the
 * gallery can see them, but never their source.
 */
export const catalogueItemSchema = z.strictObject({
  name: itemNameSchema,
  title: z.string().min(1),
  description: z.string().min(1),
  family: itemNameSchema,
  tier: z.enum(['free', 'pro']),
  version: itemMetaSchema.shape.version,
  releasedAt: itemMetaSchema.shape.releasedAt,
  platforms: itemMetaSchema.shape.platforms,
  video: z.url().optional(),
  poster: z.url().optional(),
  docs: z.url(),
  type: itemTypeSchema.optional(),
  preset: presetMetaSchema.optional(),
});

/** `/r/index.json`, the public catalogue. */
export const catalogueSchema = z.strictObject({
  generatedAt: z.iso.datetime(),
  items: z.array(catalogueItemSchema),
});

export type CatalogueItem = z.infer<typeof catalogueItemSchema>;
export type Catalogue = z.infer<typeof catalogueSchema>;

/**
 * Rich metadata catalogue; strict allowlist deliberately has no file/source field.
 *
 * Its readers are published packages (the MCP server), so the category is any
 * name: a category added later must never make an older release refuse the whole
 * file. Source items keep the strict list through `sourceItemMetaSchema`, which
 * the registry build checks before it writes a catalogue.
 */
export const richCatalogueItemSchema = catalogueItemSchema.extend({
  type: itemTypeSchema,
  dependencies: z.array(z.string()),
  registryDependencies: z.array(z.string()),
  meta: sourceItemMetaSchema.extend({ category: z.string().min(1) }),
  markdown: z.url(),
  install: z.string().min(1),
});
export const richCatalogueSchema = z.strictObject({
  generatedAt: z.iso.datetime(),
  items: z.array(richCatalogueItemSchema),
});
export type RichCatalogue = z.infer<typeof richCatalogueSchema>;
export type RichCatalogueItem = z.infer<typeof richCatalogueItemSchema>;
