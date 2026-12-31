import { z } from 'zod';

/**
 * The SwipeUI agent skills, by name. Public: names, titles and one line each, never a skill's
 * text. The two free skills ship with the public repository and the MCP server. The Pro skills
 * are installed by the CLI with a licence key and are served nowhere else.
 */
export type SkillEntry = {
  /** The skill's folder and the name an agent loads it by. */
  name: string;
  tier: 'free' | 'pro';
  /** A short title for lists and pages. */
  title: string;
  /** One line on what the skill does. */
  summary: string;
  /**
   * The component group a skill covers, as the registry's `category`. Left out for a skill about a
   * task, such as an audit.
   */
  group?: string;
};

export const SKILL_CATALOGUE = [
  {
    name: 'swipeui-design',
    tier: 'free',
    title: 'Design',
    summary: 'How to compose a screen from SwipeUI components: layout, type, colour and motion.',
  },
  {
    name: 'swipeui-architecture',
    tier: 'free',
    title: 'Architecture',
    summary: 'Where code goes in an Expo app: folders, navigation, data, state and tests.',
  },
  {
    name: 'swipeui-guide',
    tier: 'pro',
    title: 'Guide',
    summary:
      'Start here: which skill to use for what you asked, in what order, and what comes next.',
  },
  {
    name: 'swipeui-select',
    tier: 'pro',
    title: 'Component selector',
    summary: 'Picks the right component for each job, with a priority score for every candidate.',
  },
  {
    name: 'swipeui-app-builder',
    tier: 'pro',
    title: 'App builder',
    summary: 'Plans and builds a whole app or screen from one line, the way our kits are composed.',
  },
  {
    name: 'swipeui-polish',
    tier: 'pro',
    title: 'Polish',
    summary: 'Turns a plain screen into a finished one: spacing, type and colour, then components.',
  },
  {
    name: 'swipeui-theme-builder',
    tier: 'pro',
    title: 'Theme builder',
    summary: 'Turns brand colours into a full theme, with contrast checked in light and dark.',
  },
  {
    name: 'swipeui-motion-review',
    tier: 'pro',
    title: 'Motion review',
    summary: 'Reviews every animation on a screen: its job, its timing and Reduce Motion.',
  },
  {
    name: 'swipeui-accessibility-audit',
    tier: 'pro',
    title: 'Accessibility audit',
    summary:
      'Audits a screen for screen readers, touch, text size and contrast, and ranks the fixes.',
  },
  {
    name: 'swipeui-layout-audit',
    tier: 'pro',
    title: 'Layout audit',
    summary:
      'Checks a screen on small phones, tablets, large text, right-to-left and the keyboard.',
  },
  {
    name: 'swipeui-migrate',
    tier: 'pro',
    title: 'Migrate',
    summary:
      'Moves an existing app onto SwipeUI one pattern at a time, checking behaviour each step.',
  },
  {
    name: 'swipeui-device-check',
    tier: 'pro',
    title: 'Device check',
    summary: 'Finds the faults only a real phone shows, by reading the code before it gets there.',
  },
  {
    name: 'swipeui-native-standards',
    tier: 'pro',
    title: 'Native standards',
    summary: 'Current React Native and Expo coding standards, matched to the versions you have.',
  },
  // One for each component group, in the order the Components section lists them.
  {
    name: 'swipeui-cards',
    tier: 'pro',
    title: 'Cards',
    summary: 'Where each card goes: product grids, key numbers, tickets and stacks to swipe.',
    group: 'Cards',
  },
  {
    name: 'swipeui-buttons',
    tier: 'pro',
    title: 'Buttons',
    summary: 'Where each button goes: saving, buying, copying, confirming and creating.',
    group: 'Actions',
  },
  {
    name: 'swipeui-inputs',
    tier: 'pro',
    title: 'Inputs',
    summary: 'Where each field goes: forms, sign-in, codes, search, amounts and messages.',
    group: 'Inputs',
  },
  {
    name: 'swipeui-ai-chat',
    tier: 'pro',
    title: 'AI',
    summary: 'Where each part of an assistant goes: prompt, answers, steps, models and files.',
    group: 'AI',
  },
  {
    name: 'swipeui-social-media',
    tier: 'pro',
    title: 'Social media',
    summary: 'Where each part of a social app goes: feed, stories, reels, profiles and sharing.',
    group: 'Social media',
  },
  {
    name: 'swipeui-pickers',
    tier: 'pro',
    title: 'Selection and pickers',
    summary: 'Which control for which choice: switches, chips, menus, sliders, dates and times.',
    group: 'Selection and pickers',
  },
  {
    name: 'swipeui-feedback',
    tier: 'pro',
    title: 'Feedback',
    summary: 'Where each message, loader, badge, progress bar and empty screen goes.',
    group: 'Feedback',
  },
  {
    name: 'swipeui-text-motion',
    tier: 'pro',
    title: 'Text and motion',
    summary: 'Where moving text goes: counters, changing words, reveals and a shimmer.',
    group: 'Text and motion',
  },
  {
    name: 'swipeui-effects',
    tier: 'pro',
    title: 'Effects',
    summary: 'Which moment earns an effect: celebrations, seasons and the icon that performs.',
    group: 'Effects',
  },
  {
    name: 'swipeui-island',
    tier: 'pro',
    title: 'Living Island',
    summary: 'What belongs in the iPhone’s Dynamic Island, from uploads to timers, and how.',
    group: 'Island',
  },
  {
    name: 'swipeui-navigation',
    tier: 'pro',
    title: 'Navigation',
    summary: 'Where each header, tab bar, drawer and mini player goes in an app.',
    group: 'Navigation',
  },
  {
    name: 'swipeui-tab-bars',
    tier: 'pro',
    title: 'Tab bars',
    summary: 'Which custom tab bar suits which app, and how its icons, place and motion are set.',
    group: 'Tab bars',
  },
  {
    name: 'swipeui-overlays',
    tier: 'pro',
    title: 'Overlays and iOS modals',
    summary: 'What opens over a screen, and when: sheets, dialogs, menus, popovers and modals.',
    group: 'Overlays and iOS modals',
  },
  {
    name: 'swipeui-lists',
    tier: 'pro',
    title: 'Lists and data display',
    summary: 'Where each list part goes: rows, sections, inboxes, timelines and carousels.',
    group: 'Lists and data display',
  },
  {
    name: 'swipeui-charts',
    tier: 'pro',
    title: 'Charts',
    summary: 'Which chart answers which question, and where on a screen it goes.',
    group: 'Charts',
  },
  {
    name: 'swipeui-special',
    tier: 'pro',
    title: 'Special',
    summary: 'Where the one-of-a-kind parts go: seat maps, receipts, signatures and body maps.',
    group: 'Special',
  },
] as const satisfies readonly SkillEntry[];

type Entry = (typeof SKILL_CATALOGUE)[number];
export type SkillName = Entry['name'];
/** A skill for one component group. */
export type GroupSkillName = Extract<Entry, { group: string }>['name'];
/** A skill about a task: designing, building, choosing, auditing. */
export type TaskSkillName = Exclude<SkillName, GroupSkillName>;

export const FREE_SKILLS: readonly SkillEntry[] = SKILL_CATALOGUE.filter(
  (skill) => skill.tier === 'free',
);
export const PRO_SKILLS: readonly SkillEntry[] = SKILL_CATALOGUE.filter(
  (skill) => skill.tier === 'pro',
);

/** The skills about a task, whatever the component. */
export const TASK_SKILLS: readonly SkillEntry[] = (SKILL_CATALOGUE as readonly SkillEntry[]).filter(
  (skill) => skill.group === undefined,
);
/** One skill for each component group: where its components normally go. */
export const GROUP_SKILLS: readonly SkillEntry[] = (
  SKILL_CATALOGUE as readonly SkillEntry[]
).filter((skill) => skill.group !== undefined);

/** The catalogue entry for a name, or undefined for a name that is not a skill. */
export function findSkill(name: string): SkillEntry | undefined {
  return SKILL_CATALOGUE.find((skill) => skill.name === name);
}

/** The command that installs skills into a project. */
export const SKILLS_INSTALL_COMMAND = 'npx @swipeui/cli skills add';

/** A skill's name: `swipeui-` and lowercase words. */
export const skillNameSchema = z
  .string()
  .max(64)
  .regex(/^swipeui-[a-z]+(-[a-z]+)*$/);

/**
 * A file's path inside its skill folder: forward slashes, no `..`, no leading slash or dot,
 * and one of the kinds a skill holds, or the folder's own `LICENSE`. The CLI checks it again
 * before it writes anything.
 */
export const skillFilePathSchema = z
  .string()
  .max(120)
  .regex(/^(LICENSE|[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*\.(md|mjs|json))$/i);

/** One skill as it is delivered: every file of its folder, as text. */
export const skillBundleSchema = z.object({
  name: skillNameSchema,
  tier: z.enum(['free', 'pro']),
  /** `metadata.version` from the skill's `SKILL.md`. */
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  files: z
    .array(z.object({ path: skillFilePathSchema, content: z.string() }))
    .min(1)
    .max(64),
});
export type SkillBundle = z.infer<typeof skillBundleSchema>;

/** `/r/skills/index.json`: every skill by name, with the version on offer. Never a skill's text. */
export const skillIndexSchema = z.object({
  skills: z.array(
    z.object({
      name: skillNameSchema,
      tier: z.enum(['free', 'pro']),
      title: z.string(),
      summary: z.string(),
      version: z.string(),
    }),
  ),
});
export type SkillIndex = z.infer<typeof skillIndexSchema>;
