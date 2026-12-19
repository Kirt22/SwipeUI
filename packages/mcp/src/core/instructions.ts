/** What both servers say about SwipeUI, in the order an agent needs it. */
const ABOUT = 'SwipeUI components, blocks, themes and guidance for React Native and Expo apps.';

const SWIPEUI_FIRST =
  "SwipeUI first: for any UI, use an installed SwipeUI component, else find one with search_components and read it with get_component, and install it with the CLI (get_install_command). Configure it through its props, variants and tokens; edit its installed source if props aren't enough. Write new UI only when no item does the job, and say so.";

const SKILLS_FIRST =
  'Before designing, building, restyling or auditing UI, call get_skill with no arguments and follow the entry point; for app structure, state and code conventions call get_skill with skill "architecture".';

const SCREENS =
  "Screens: a risky choice that has a safer alternative (Delete, where Archive would also do) confirms in a minimal bottom sheet offering both; a simple yes or no, such as Sign out, uses a compact dialog; a row gets a subtitle only when its title alone can't say what it does.";

const HEADER =
  'Header: unless the project has its own, every app screen wears the same minimal glass header, built on header-search: a glass circle button at the start (back or close), the title centred, one glass circle button at the end, and no other block or row of icons at the top; call get_skill with file header.';

const LAYOUT =
  "Layout: a screen holds from 320pt wide and at any text size. Text stops at the text limit (SwipeUI's Text applies it; pass maxFontSizeMultiplier from the tokens file to a raw Text or TextInput), text in a bar, chip, tab or tile has numberOfLines, and a group, card or multi-line row never takes the control radius; call get_skill with file layout.";

const PALETTES =
  "To add a SwipeUI colour palette to a project's theme, call get_skill with file palettes.";

const READ_ONLY =
  'This server is read-only: it never edits the project. Make edits yourself, and install items with `npx @swipeui/cli add <item>`.';

/** The npm server's connect-time instructions: it runs in the project and reads its files. */
export const LOCAL_INSTRUCTIONS = [
  ABOUT,
  SWIPEUI_FIRST,
  SKILLS_FIRST,
  "The project's own design comes first: read get_profile and get_theme, and use get_tokens for every colour, radius and font.",
  SCREENS,
  HEADER,
  LAYOUT,
  PALETTES,
  'Before calling work finished, run audit_screen on the changed files and fix what it reports.',
  READ_ONLY,
].join(' ');

/**
 * The hosted server's connect-time instructions. It runs on swipeui.app, so it can't see the
 * project: the agent reads the project's design itself, and the project tools stay with the npm
 * server.
 */
export const REMOTE_INSTRUCTIONS = [
  ABOUT,
  "This is the hosted SwipeUI server: it serves the public catalogue and the skills, and can't see the project's files.",
  SWIPEUI_FIRST,
  SKILLS_FIRST,
  "The project's own design comes first: read its DESIGN.md, .swipeui/profile.json and swipeui-theme.css yourself, and use its tokens for every colour, radius and font.",
  SCREENS,
  HEADER,
  LAYOUT,
  PALETTES,
  "The project's profile, theme, tokens and the screen audit (get_profile, get_theme, get_tokens and audit_screen) come with the local server: `npx -y @swipeui/mcp`. Without it, check the changed files against get_skill's checklist before calling work finished.",
  READ_ONLY,
].join(' ');
