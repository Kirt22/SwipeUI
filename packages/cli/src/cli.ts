import path from 'node:path';
import type { Readable, Writable } from 'node:stream';
import { parseArgs } from 'node:util';
import packageJson from '../package.json' with { type: 'json' };
import { add } from './commands/add.ts';
import type { Context } from './commands/context.ts';
import { doctor } from './commands/doctor.ts';
import { init } from './commands/init.ts';
import { list } from './commands/list.ts';
import { skills } from './commands/skills.ts';
import { theme } from './commands/theme.ts';
import type { Env } from '@repo/project-core/env';
import { CliError, toCliError } from '@repo/project-core/errors';
import { createOutput } from './io/output.ts';

const HELP = `swipeui ${packageJson.version}: add SwipeUI components to your Expo or React Native app.

Usage
  npx @swipeui/cli <command> [options]

Commands
  init                 Set up Uniwind, the SwipeUI theme, components.json and the cn helper
  add <items…>         Add items and the items they depend on
  list                 List every item in the registry
  theme list|add|set|remove  Manage presets in swipeui-theme.css
  skills list          List the agent skills and what is installed here
  skills add [names…]  Install agent skills (no names: every skill your key allows)
  doctor               Check your setup and print a fix for each problem

Options
  --cwd <path>         Run in another folder (default: the current folder)
  -y, --yes            Don't ask before changing files
  --dry-run            Show what would change; write and install nothing
  --overwrite          Replace edited components, preset values or skill folders
  --skip-install       Don't install packages; print the command instead
  --theme <preset>     init: choose the base preset (default: ink)
  --family <family>    list: only this family, such as ui or tab-bar
  --tier <free|pro>    list: only free or Pro items
  --dir <path>         skills: use this folder instead of .claude/skills and .agents/skills
  --json               Print one JSON object (for scripts and agents)
  -h, --help           Show this help
  -v, --version        Show the version

Environment
  SWIPEUI_REGISTRY_URL Use another registry (default: https://swipeui.app)
  SWIPEUI_LICENSE_KEY  Pro licence key (keep it in .env.local, never EXPO_PUBLIC_)

Exit codes: 0 success, 1 error, 2 doctor found problems.
`;

export type RunOptions = {
  cwd: string;
  env: Env;
  stdin: Readable & { isTTY?: boolean };
  stdout: Writable & { isTTY?: boolean };
  stderr: Writable;
  fetch?: typeof fetch;
};

const COMMANDS = ['init', 'add', 'list', 'doctor', 'theme', 'skills'] as const;
type CommandName = (typeof COMMANDS)[number];

function parse(argv: readonly string[]) {
  return parseArgs({
    args: [...argv],
    allowPositionals: true,
    strict: true,
    options: {
      cwd: { type: 'string' },
      yes: { type: 'boolean', short: 'y', default: false },
      'dry-run': { type: 'boolean', default: false },
      overwrite: { type: 'boolean', default: false },
      'skip-install': { type: 'boolean', default: false },
      theme: { type: 'string' },
      family: { type: 'string' },
      tier: { type: 'string' },
      dir: { type: 'string' },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
      version: { type: 'boolean', short: 'v', default: false },
    },
  });
}

/** Runs the CLI and returns the exit code. */
export async function run(argv: readonly string[], options: RunOptions): Promise<number> {
  const json = argv.includes('--json');
  const output = createOutput({
    json,
    interactive: Boolean(options.stdin.isTTY && options.stdout.isTTY) && !options.env.CI,
    stdout: options.stdout,
    stderr: options.stderr,
  });
  let command = 'unknown';
  try {
    let parsed: ReturnType<typeof parse>;
    try {
      parsed = parse(argv);
    } catch (error) {
      throw new CliError(
        'usage',
        error instanceof Error ? error.message : String(error),
        'Run npx @swipeui/cli --help.',
      );
    }
    const { values, positionals } = parsed;
    if (values.version) {
      options.stdout.write(`${packageJson.version}\n`);
      return 0;
    }
    const [name, ...rest] = positionals;
    if (values.help || name === undefined || name === 'help') {
      options.stdout.write(HELP);
      return name === undefined && !values.help ? 1 : 0;
    }
    if (!COMMANDS.includes(name as CommandName)) {
      throw new CliError(
        'usage',
        `Unknown command "${name}".`,
        `Use one of: ${COMMANDS.join(', ')}.`,
      );
    }
    command = name;
    if (values.theme !== undefined && name !== 'init')
      throw new CliError(
        'usage',
        '--theme is an init option. Use theme set <preset> to change an existing base.',
      );
    if (values.dir !== undefined && (name !== 'skills' || values.dir.trim() === ''))
      throw new CliError(
        'usage',
        name === 'skills' ? '--dir needs a folder.' : '--dir is a skills option.',
        'npx @swipeui/cli skills add --dir .claude/skills',
      );
    if (values.tier !== undefined && values.tier !== 'free' && values.tier !== 'pro') {
      throw new CliError(
        'usage',
        '--tier must be free or pro.',
        'npx @swipeui/cli list --tier free',
      );
    }
    if (name !== 'add' && name !== 'theme' && name !== 'skills' && rest.length > 0) {
      throw new CliError(
        'usage',
        `${name} doesn't take arguments: ${rest.join(' ')}.`,
        'Run npx @swipeui/cli --help.',
      );
    }
    const context: Context = {
      cwd: path.resolve(options.cwd, values.cwd ?? '.'),
      env: options.env,
      output,
      flags: {
        ...(values.theme ? { theme: values.theme } : {}),
        yes: values.yes,
        dryRun: values['dry-run'],
        overwrite: values.overwrite,
        skipInstall: values['skip-install'],
        family: values.family,
        tier: values.tier,
        dir: values.dir,
      },
      ...(options.fetch ? { fetch: options.fetch } : {}),
    };
    switch (name as CommandName) {
      case 'init':
        return await init(context);
      case 'add':
        return await add(rest, context);
      case 'list':
        return await list(context);
      case 'theme':
        return await theme(rest, context);
      case 'skills':
        return await skills(rest, context);
      case 'doctor':
        return await doctor(context);
    }
  } catch (error) {
    output.fail(command, toCliError(error));
    return 1;
  }
}
