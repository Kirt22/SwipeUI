import { resolveRegistryUrl } from '@repo/registry-core';
import { registryUrlFromComponentsJson } from './config-files.ts';
import { ENV_FILES } from './project.ts';

export type Env = Readonly<Record<string, string | undefined>>;

/** The registry base URL: SWIPEUI_REGISTRY_URL, then components.json's @swipeui entry, then the default. */
export function registryUrl(env: Env, componentsJson: string | undefined) {
  if (env.SWIPEUI_REGISTRY_URL?.trim()) return resolveRegistryUrl(env);
  const fromConfig = registryUrlFromComponentsJson(componentsJson);
  return resolveRegistryUrl(fromConfig ? { SWIPEUI_REGISTRY_URL: fromConfig } : {});
}

/** `KEY=value` lines from a dotenv file, with optional quotes and `export`. */
export function parseDotenv(content: string) {
  const values = new Map<string, string>();
  for (const line of content.split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match?.[1]) continue;
    const raw = match[2] ?? '';
    const quoted = /^(['"])(.*)\1$/.exec(raw);
    values.set(match[1], quoted ? (quoted[2] ?? '') : raw.replace(/\s+#.*$/, ''));
  }
  return values;
}

/**
 * The licence key from the environment, then the env files shadcn loads, in
 * its order. Callers must never print it.
 */
export function licenseKey(env: Env, files: ReadonlyMap<string, string>) {
  const fromEnv = env.SWIPEUI_LICENSE_KEY?.trim();
  if (fromEnv) return fromEnv;
  for (const file of ENV_FILES) {
    const value = parseDotenv(files.get(file) ?? '')
      .get('SWIPEUI_LICENSE_KEY')
      ?.trim();
    if (value) return value;
  }
  return undefined;
}

/** Env files that expose the key to the app bundle through an EXPO_PUBLIC_ variable. */
export function publicKeyFiles(files: ReadonlyMap<string, string>) {
  return ENV_FILES.filter((file) =>
    [...parseDotenv(files.get(file) ?? '').keys()].some(
      (key) => key.startsWith('EXPO_PUBLIC_') && key.includes('SWIPEUI_LICENSE_KEY'),
    ),
  );
}
