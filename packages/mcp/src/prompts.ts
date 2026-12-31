import * as z from 'zod';

/**
 * Prompts: workflows a person can start from their MCP client (Claude Code shows
 * them as slash commands). Each one expands into the steps the skills teach, so
 * the agent searches the catalogue, installs through the CLI, composes SwipeUI
 * first with the MVVM split, audits, and reports what it couldn't verify.
 */
export type PromptDefinition = {
  name: string;
  title: string;
  description: string;
  argsSchema: z.ZodObject<{ request: z.ZodString }> | z.ZodObject<{ path: z.ZodString }>;
  message(args: Record<string, string>): string;
};

const SWIPEUI_FIRST_STEPS = [
  'Use SwipeUI components first. For every piece of UI: an installed SwipeUI component, else a catalogue item (search_components, then get_component), installed with the CLI command get_install_command gives you.',
  "Configure items through their props and variants, restyle them with tokens and the theme, and edit their installed source (keeping the `// swipeui:` stamp) only when props aren't enough. Write new UI only when no item does the job, and say so.",
  'Never invent a component, prop, variant or token: use only what get_component or the installed source shows.',
];

const REPORT =
  'Finish with a short report: what you built and with which items, the defaults you assumed, the checks that passed, and what you could not verify (the rendered screen, native behaviour).';

export const PROMPTS: readonly PromptDefinition[] = [
  {
    name: 'build-screen',
    title: 'Build a screen with SwipeUI',
    description:
      "Builds or restyles one screen: SwipeUI components first, the project's design and the flow's header kept, an audit before finishing.",
    argsSchema: z.object({
      request: z.string().min(1).describe('The screen to build, in plain words.'),
    }),
    message: ({ request }) =>
      [
        `Build this screen: ${request}`,
        '',
        'Work in this order:',
        '1. Call get_skill (no arguments) and follow its Build workflow; load the references it points to, including "foundations", "type-and-colour", "composition" and "header" for screens and flows. Call get_profile and get_theme to learn the project\'s design.',
        "2. State the screen's purpose and its one primary action in a sentence. Then write its sheet before you choose any component: what the eye should land on first, the gaps, the side margin, the corners, the text sizes, and where the one bright colour goes and why. For a screen that already exists, follow the Refine workflow and keep its words, numbers and order.",
        ...SWIPEUI_FIRST_STEPS.map((step, index) => `${index + 3}. ${step}`),
        "6. Match the screens around it: the same header component, title style and back behaviour as the flow it sits in. Where the app has no header of its own, give the screen SwipeUI's one glass header (get_skill, file header): header-search with a glass circle button at the start, the title centred and one glass circle button at the end, and no other block at the top. No subtitles or footer text a title already says.",
        '7. Keep the screen a view: state, derived values and handlers go in a view-model hook (use-<screen>.ts); I/O goes in a service. Call get_skill with skill "architecture" for the structure.',
        '8. Cover loading, empty, error, disabled and long-content states. Keep the layout whole from 320pt wide and at the largest text size: a raw Text or TextInput passes the text limit, and text in a box that cannot grow has numberOfLines (get_skill, file layout).',
        '9. Measure the screen against its sheet with the twelve checks (get_skill, file refine), then run audit_screen on the files you changed, fix every violation, and run it again.',
        `10. ${REPORT}`,
      ].join('\n'),
  },
  {
    name: 'add-feature',
    title: 'Add a feature with SwipeUI',
    description:
      'Adds a feature end to end: feature folder, views, view-model hooks, services and state, built from SwipeUI components and checked by the audit.',
    argsSchema: z.object({ request: z.string().min(1).describe('The feature, in plain words.') }),
    message: ({ request }) =>
      [
        `Add this feature: ${request}`,
        '',
        'Work in this order:',
        '1. Call get_skill with skill "architecture" (no file) and follow its Build a feature workflow: the folders, the MVVM split, where each kind of state lives and how services and repositories work. Follow the project\'s existing architecture and libraries first.',
        "2. Call get_skill (design) for the screens, and get_profile and get_theme for the project's design.",
        '3. For whole screens, check the SwipeUI kits first (search_components with kind "block"); wire a kit through its adapter and provider rather than rebuilding it.',
        ...SWIPEUI_FIRST_STEPS.map((step, index) => `${index + 4}. ${step}`),
        "7. Run the project's typecheck and lint, then audit_screen on the feature folder; fix every violation and run it again.",
        `8. ${REPORT}`,
      ].join('\n'),
  },
  {
    name: 'review',
    title: "Review code against SwipeUI's rules",
    description:
      'Reviews a file or folder: SwipeUI first, architecture, accessibility, tokens and the screens-and-flows principles, as provable violations and judgement.',
    argsSchema: z.object({ path: z.string().min(1).describe('A file or folder in the project.') }),
    message: ({ path }) =>
      [
        `Review ${path}.`,
        '',
        '1. Run audit_screen on it. Report its violations with file, line and fix, and look at each "check" before reporting it.',
        '2. Read the code against the checklists: get_skill with file "checklist" (design) and get_skill with skill "architecture" and file "checklist".',
        '3. Report two lists, kept apart: violations a tool or a search can prove, and observations that are judgement (hierarchy, consistency with the screens around it, extra text, state handling). Give a concrete fix for each.',
        '4. Say what you could not check: the rendered screen and native behaviour.',
        "Don't change any files unless asked.",
      ].join('\n'),
  },
];
