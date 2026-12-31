import { DEFAULT_REGISTRY_URL, RegistryError } from '@repo/registry-core';

export type CliErrorCode =
  | 'usage'
  | 'no-project'
  | 'not-react-native'
  | 'unsupported-styling'
  | 'not-initialised'
  | 'invalid-config'
  | 'install-failed'
  | 'cancelled'
  | 'unexpected'
  | RegistryError['code'];

/** A failure the CLI explains to the buyer: what went wrong and, when there is one, how to fix it. */
export class CliError extends Error {
  readonly code: CliErrorCode;
  readonly fix: string | undefined;

  constructor(code: CliErrorCode, message: string, fix?: string) {
    super(message);
    this.name = 'CliError';
    this.code = code;
    this.fix = fix;
  }
}

const REGISTRY_FIXES: Partial<Record<RegistryError['code'], string>> = {
  network: 'Check your connection. To use another registry, set SWIPEUI_REGISTRY_URL.',
  'not-found': 'Run `npx @swipeui/cli list` to see every item.',
  'invalid-name': 'Run `npx @swipeui/cli list` to see every item.',
  unauthorized: `Put SWIPEUI_LICENSE_KEY=<your key> in .env.local. Your key is at ${DEFAULT_REGISTRY_URL}/account; get Pro at ${DEFAULT_REGISTRY_URL}/pricing.`,
  'rate-limited': 'Wait a minute, then run the command again.',
  server: 'Wait a minute, then run the command again.',
};

/** Turns anything thrown into a CliError. Registry messages are already safe to show. */
export function toCliError(error: unknown): CliError {
  if (error instanceof CliError) return error;
  if (error instanceof RegistryError) {
    return new CliError(error.code, error.message, REGISTRY_FIXES[error.code]);
  }
  const message = error instanceof Error ? error.message : String(error);
  return new CliError(
    'unexpected',
    `Something went wrong: ${message}`,
    'Run the command again. If it keeps failing, report it with the command you ran and this message.',
  );
}
