/** What both servers say about SwipeUI, in the order an agent needs it. */
const ABOUT = 'SwipeUI components, blocks, themes and guidance for React Native and Expo apps.';

const SWIPEUI_FIRST =
  "SwipeUI first: for any UI, use an installed SwipeUI component, else find one with search_components and read it with get_component, and install it with the CLI (get_install_command). Configure it through its props, variants and tokens; edit its installed source if props aren't enough. Write new UI only when no item does the job, and say so.";

const SKILLS_FIRST =
  'Before designing, building, restyling or auditing UI, open the installed swipeui-* skill (swipeui-guide says which); if none, call get_skill with no arguments, or for structure and state with skill "architecture".';

const FOUNDATIONS =
  'Settle a screen before choosing components: write down what comes first, gaps, side margin, corners, text sizes and the one bright colour, then measure the result against it (get_skill, file foundations; refine for an existing screen).';

const SCREENS =
  "Screens: a risky choice with a safer alternative (Delete, where Archive would do) confirms in a minimal bottom sheet offering both; a simple yes or no uses a compact dialog; a row gets a subtitle only when its title can't say what it does.";

const HEADER =
  'Header: unless the project has its own, every app screen wears one minimal glass header, built on header-search: a circle button at the start, the title centred, one at the end, nothing else at the top (file header).';

const LAYOUT =
  "Layout: a screen holds from 320pt wide and at any text size. Text stops at the text limit (SwipeUI's Text applies it; pass maxFontSizeMultiplier to a raw Text or TextInput), text in a bar, chip, tab or tile has numberOfLines, and a card or multi-line row never takes the control radius (file layout).";

const PALETTES = 'SwipeUI colour palettes: file palettes.';

const READ_ONLY =
  'This server is read-only: it never edits the project. Make edits yourself, and install items with `npx @swipeui/cli add <item>`.';

/** The npm server's connect-time instructions: it runs in the project and reads its files. */
export const LOCAL_INSTRUCTIONS = [
  ABOUT,
  SWIPEUI_FIRST,
  SKILLS_FIRST,
  "The project's own design comes first: read get_profile and get_theme, and use get_tokens for every colour, radius and font.",
  FOUNDATIONS,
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
 * server. Some clients keep only the first 2,048 characters, so both texts stay within them.
 */
export const REMOTE_INSTRUCTIONS = [
  ABOUT,
  "This hosted server is read-only and can't see the project's files.",
  SWIPEUI_FIRST,
  SKILLS_FIRST,
  "The project's own design comes first: read its DESIGN.md, .swipeui/profile.json and swipeui-theme.css, and use its tokens for every colour, radius and font.",
  FOUNDATIONS,
  SCREENS,
  HEADER,
  LAYOUT,
  PALETTES,
  'get_profile, get_theme, get_tokens and audit_screen need the local server, `npx -y @swipeui/mcp`. Without it, check your changes against file checklist.',
].join(' ');
