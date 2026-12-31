import { z } from 'zod';

/** Item names are kebab-case: `button`, `use-haptics`, `tab-bar-floating-pill`. */
export const itemNameSchema = z
  .string()
  .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/, 'Use kebab-case, for example "tab-bar-basic".');

/** Free items are namespaced `@swipeui/<name>`; Pro items `@swipeui-pro/<name>`. */
export const FREE_NAMESPACE = '@swipeui';
export const PRO_NAMESPACE = '@swipeui-pro';

const registryDependencySchema = z
  .string()
  .regex(
    /^@swipeui(?:-pro)?\/[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/,
    'Write registry dependencies as "@swipeui/<name>" (free) or "@swipeui-pro/<name>" (Pro).',
  );

/** An npm package name with an optional version or range: `clsx` or `tailwind-merge@^3.7.0`. */
const npmDependencySchema = z
  .string()
  .regex(
    /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*(?:@[^\s@]+)?$/,
    'Use an npm package name, optionally with a version: "clsx" or "clsx@^2.1.1".',
  );

/** The shadcn item and file types SwipeUI uses. */
export const itemTypeSchema = z.enum([
  'registry:lib',
  'registry:hook',
  'registry:ui',
  'registry:component',
  'registry:block',
  'registry:file',
  'registry:theme',
]);

const semverSchema = z
  .string()
  .regex(/^\d+\.\d+\.\d+$/, 'Use a plain semantic version such as "1.2.0".');

/** Website categories are separate from install-path families. */
export const categorySchema = z.enum([
  'Foundations',
  'Actions',
  'Inputs',
  'AI',
  'Social media',
  'Selection and pickers',
  'Feedback',
  'Text and motion',
  'Effects',
  'Island',
  'Cards',
  'Listings',
  'Lists and data display',
  'Overlays and iOS modals',
  'Glass',
  'Navigation',
  'Tab bars',
  'Charts',
  'Special',
  'Screen blocks',
]);

export const motionFeelSchema = z.enum(['smooth', 'snappy', 'springy', 'bouncy', 'none']);
export const motionRoleSchema = z.enum([
  'press',
  'toggle',
  'select',
  'morph',
  'layout',
  'overlay',
  'drag',
  'list',
  'number',
  'ambient',
]);
const notes = z.array(z.string().min(1));
/** Public usage guidance, never implementation source. */
export const itemGuidanceSchema = z.strictObject({
  category: categorySchema,
  keywords: notes,
  whenToUse: notes.min(1),
  whenNotToUse: notes.min(1),
  /** What happens when someone taps, holds, swipes or drags the item, in plain language. */
  interactions: notes,
  accessibility: notes,
  motion: z.strictObject({ roles: z.array(motionRoleSchema), notes }),
  layout: notes,
  performance: notes,
  aiNotes: notes,
  related: z.array(itemNameSchema),
  examples: z.array(z.strictObject({ title: z.string().min(1), code: z.string().min(1) })),
  exports: notes,
});

export const presetMetaSchema = z.strictObject({
  look: z.string().min(1),
  motion: motionFeelSchema,
  haptics: z.enum(['soft', 'light', 'rigid', 'off']),
  glass: z.enum(['solid', 'blur', 'navigation', 'liquid']),
  schemes: z.array(z.enum(['light', 'dark'])).min(1),
});

const cssVariables = z.record(z.string().regex(/^[a-z][a-z0-9-]*$/), z.string().min(1));
export const cssVarsSchema = z.strictObject({
  theme: cssVariables,
  light: cssVariables,
  dark: cssVariables,
});

/** SwipeUI's own fields, kept under shadcn's free-form `meta`. */
export const itemMetaSchema = z.strictObject({
  version: semverSchema,
  /** The date this version is published; drives the Pro updates window. */
  releasedAt: z.iso.date(),
  pro: z.boolean(),
  family: itemNameSchema,
  variants: z.array(itemNameSchema),
  platforms: z.array(z.enum(['ios', 'android'])).min(1),
  minExpoSdk: z.int().min(50),
  needsDevBuild: z.boolean(),
  video: z.url().optional(),
  poster: z.url().optional(),
  tags: z.array(itemNameSchema).optional(),
  ...itemGuidanceSchema.partial().shape,
  /**
   * Built readers (the CLI) accept any category, so a category added later never breaks an older
   * CLI. Source items keep the strict list through `sourceItemMetaSchema`.
   */
  category: z.string().min(1).optional(),
  preset: presetMetaSchema.optional(),
});

const sourceFileSchema = z.strictObject({
  /** Relative to the repository root, for example `registry/free/lib/cn/cn.ts`. */
  path: z
    .string()
    .regex(
      /^registry\/(?:free|pro)\/[a-z0-9/._-]+\.tsx?$/,
      'Point at a .ts or .tsx file under registry/free/ or registry/pro/.',
    ),
  type: itemTypeSchema.exclude(['registry:theme']),
  /** Where the CLI writes the file in the buyer's project. */
  target: z
    .string()
    .regex(/^components\/swipeui\/[a-z0-9/._-]+\.tsx?$/, 'Install under components/swipeui/.'),
});

const itemFields = {
  $schema: z.string().optional(),
  name: itemNameSchema,
  type: itemTypeSchema,
  title: z.string().min(1),
  description: z.string().min(1),
  dependencies: z.array(npmDependencySchema).optional(),
  devDependencies: z.array(npmDependencySchema).optional(),
  registryDependencies: z.array(registryDependencySchema).optional(),
  docs: z.string().optional(),
  meta: itemMetaSchema,
  cssVars: cssVarsSchema.optional(),
};

/** Source metadata requires v2 guidance; built readers also accept the preview's v1 items. */
export const sourceItemMetaSchema = itemMetaSchema.extend(itemGuidanceSchema.shape);

function checkTheme(
  item: {
    type: string;
    files: unknown[];
    cssVars?: z.infer<typeof cssVarsSchema>;
    meta: z.infer<typeof itemMetaSchema>;
  },
  ctx: z.RefinementCtx,
) {
  if (item.type === 'registry:theme') {
    if (item.files.length > 0)
      ctx.addIssue({
        code: 'custom',
        path: ['files'],
        message: 'Theme presets have no source files.',
      });
    if (!item.cssVars)
      ctx.addIssue({
        code: 'custom',
        path: ['cssVars'],
        message: 'Theme presets need theme, light and dark variable sets.',
      });
    if (!item.meta.preset)
      ctx.addIssue({
        code: 'custom',
        path: ['meta', 'preset'],
        message: 'Theme presets need preset metadata.',
      });
    if (item.meta.pro || item.meta.family !== 'theme')
      ctx.addIssue({
        code: 'custom',
        path: ['meta'],
        message: 'Theme presets are free and use the theme family.',
      });
    if (item.cssVars) {
      const light = Object.keys(item.cssVars.light).sort();
      const dark = Object.keys(item.cssVars.dark).sort();
      if (JSON.stringify(light) !== JSON.stringify(dark))
        ctx.addIssue({
          code: 'custom',
          path: ['cssVars'],
          message: 'Light and dark must define the same variables.',
        });
    }
  } else {
    if (item.files.length === 0)
      ctx.addIssue({
        code: 'custom',
        path: ['files'],
        message: 'Source items must ship at least one file.',
      });
    if (item.cssVars || item.meta.preset)
      ctx.addIssue({
        code: 'custom',
        message: 'cssVars and preset metadata belong to registry:theme items.',
      });
  }
}

/** Registry input requires complete v2 metadata. */
export const sourceItemSchema = z
  .strictObject({
    ...itemFields,
    meta: sourceItemMetaSchema,
    files: z.array(sourceFileSchema).default([]),
  })
  .superRefine(checkTheme);

/** Fileless shadcn theme output is normalized; other built items still require source. */
export const builtItemSchema = z
  .strictObject({
    ...itemFields,
    files: z.array(sourceFileSchema.extend({ content: z.string() })).default([]),
  })
  .superRefine(checkTheme);

export type ItemMeta = z.infer<typeof itemMetaSchema>;
export type SourceItem = z.infer<typeof sourceItemSchema>;
export type BuiltItem = z.infer<typeof builtItemSchema>;

/** Splits `@swipeui/cn` into its namespace and item name. */
export function parseRegistryDependency(dependency: string) {
  const slash = dependency.indexOf('/');
  const namespace = dependency.slice(0, slash);
  return { namespace, name: dependency.slice(slash + 1), pro: namespace === PRO_NAMESPACE };
}

/** The `registryDependencies` entry that points at an item. */
export function registryDependencyFor(name: string, pro: boolean) {
  return `${pro ? PRO_NAMESPACE : FREE_NAMESPACE}/${name}`;
}
