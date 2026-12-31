// swipeui:island-core@1.0.0
/**
 * What Expo's own modules say about this phone and this build. An app may have all of them, some or
 * none, and a plain React Native app has no `expo` at all: nothing here needs one, and nothing throws.
 */

type ExpoModules = {
  ExpoDevLauncher?: unknown;
  ExpoDevice?: { modelId?: unknown } | null;
  ExpoGo?: unknown;
  ExponentConstants?: { manifest?: unknown } | null;
};

/** The part of an app's config that is read here. */
type AppConfig = { ios?: { infoPlist?: Record<string, unknown> } } | null | undefined;

/** What `read` finds in Expo's modules. Asking a native module for something may throw. */
function fromExpo<T>(read: (modules: ExpoModules) => T | undefined): T | undefined {
  try {
    const { expo } = globalThis as unknown as { expo?: { modules?: ExpoModules } };
    return expo?.modules ? read(expo.modules) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * What the phone calls its own model, such as `iPhone18,1`, in an app that has expo-device. No other
 * module of Expo's or React Native's tells it, and a simulator gives the computer's.
 */
export function phoneModel(): string | undefined {
  return fromExpo(({ ExpoDevice }) => {
    const model = ExpoDevice?.modelId;
    return typeof model === 'string' ? model : undefined;
  });
}

/** Whether the app runs in Expo Go. That is somebody else's build, and none of the app's config is in it. */
export function inExpoGo(): boolean {
  return fromExpo(({ ExpoGo }) => ExpoGo != null) ?? false;
}

/**
 * Whether this is a development build with expo-dev-client. Its launcher puts a view controller of its own
 * between the window's and the app's screens, so iOS never asks a screen about the status bar. A release
 * build has no launcher in it.
 */
export function hasDevLauncher(): boolean {
  return fromExpo(({ ExpoDevLauncher }) => ExpoDevLauncher != null) ?? false;
}

/**
 * Whether each screen of this build says for itself if the status bar shows: the key
 * `UIViewControllerBasedStatusBarAppearance` is `true` in the app's config. expo-constants keeps the
 * config a build was made with, so this tells what is in it, and not what app.json says by now.
 */
export function screensOwnBar(): boolean {
  return (
    fromExpo(({ ExponentConstants }) => {
      const manifest = ExponentConstants?.manifest;
      const config = (typeof manifest === 'string' ? JSON.parse(manifest) : manifest) as AppConfig;
      return config?.ios?.infoPlist?.UIViewControllerBasedStatusBarAppearance === true;
    }) ?? false
  );
}
