import * as z from 'zod';
import { readConfined } from '../core/project.ts';
import { openProject, projectInput } from '../core/project-tools.ts';
import { text } from '../core/results.ts';
import { READ_ONLY_LOCAL, defineTool } from '../core/tool.ts';

/** `.swipeui/profile.json`, as the design skill's profile reference describes it. Unknown fields are kept. */
export const profileSchema = z.looseObject({
  version: z.literal(1),
  theme: z
    .looseObject({ preset: z.string().min(1), extraPresets: z.array(z.string()).optional() })
    .optional(),
  style: z
    .looseObject({
      density: z.enum(['compact', 'comfortable', 'spacious']).optional(),
      motion: z.enum(['smooth', 'snappy', 'springy', 'bouncy', 'none']).optional(),
      haptics: z.boolean().optional(),
      glass: z.string().optional(),
    })
    .optional(),
  navigation: z.record(z.string(), z.string()).optional(),
  preferredVariants: z.record(z.string(), z.string()).optional(),
  learned: z
    .array(
      z.looseObject({
        statement: z.string().min(1),
        context: z.string().optional(),
        scope: z.string().optional(),
        confidence: z.number().min(0).max(1).optional(),
        evidence: z.array(z.string()).optional(),
        createdAt: z.string().optional(),
      }),
    )
    .optional(),
});

export const getProfile = defineTool({
  name: 'get_profile',
  title: "Get the project's design profile",
  description: [
    "Returns the project's design profile: DESIGN.md and .swipeui/profile.json (preset, density, motion, haptics, glass, navigation choices, preferred variants and learned preferences).",
    "Read it before designing: the user's words come first, then this profile, then what the code already does, then SwipeUI's house style.",
    'With no profile, infer the design from the code and say which defaults you assumed; offer the skill\'s init workflow (get_skill with file "init") once. Never write or change these files without showing the change and getting a yes.',
  ].join(' '),
  inputSchema: z.object({ project: projectInput }),
  annotations: READ_ONLY_LOCAL,
  run(input, context) {
    const opened = openProject(input.project, context);
    if (!opened.ok) return opened.result;
    const root = opened.files.root;
    const design = readConfined(root, 'DESIGN.md');
    const raw = readConfined(root, '.swipeui/profile.json');
    if (design === undefined && raw === undefined) {
      return text(
        'This project has no DESIGN.md and no .swipeui/profile.json.',
        'Read the design from the code instead (the theme file, two or three screens, components/), say which house defaults you assumed, and offer the init workflow once: get_skill with file "init".',
      );
    }
    const blocks: string[] = [];
    if (raw !== undefined) {
      let note: string;
      try {
        const parsed = profileSchema.safeParse(JSON.parse(raw));
        note = parsed.success
          ? 'Valid profile (version 1).'
          : `The profile doesn't match the expected shape: ${parsed.error.issues
              .slice(0, 5)
              .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
              .join('; ')}. Follow what it clearly says, and point out the problem once.`;
      } catch {
        note = "The profile is not valid JSON. Point that out once; don't rewrite it.";
      }
      blocks.push(`## .swipeui/profile.json\n${note}\n\n\`\`\`json\n${raw.trim()}\n\`\`\``);
    } else blocks.push('No .swipeui/profile.json.');
    blocks.push(design !== undefined ? `## DESIGN.md\n\n${design.trim()}` : 'No DESIGN.md.');
    return text(...blocks);
  },
});
