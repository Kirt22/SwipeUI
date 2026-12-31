/** The environment variable that turns a build into a release build. */
export const RELEASE_VARIABLE = 'SWIPEUI_RELEASE';

/**
 * True in a release build, which leaves out the held items (`HELD_ITEMS`). It is a variable and not a
 * flag because a release starts several programs below it (the website's build runs the registry
 * build and writes its own data), and each of them has to know. A value other than `1` throws, so
 * a mistyped one can't publish what is held.
 */
export function isReleaseBuild(env: Readonly<Record<string, string | undefined>>): boolean {
  const value = env[RELEASE_VARIABLE];
  if (value === undefined || value === '') return false;
  if (value === '1') return true;
  throw new Error(`${RELEASE_VARIABLE} must be 1 for a release build, or not set at all.`);
}
