// swipeui:settings-core@2.0.0
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { ImageSourcePropType } from 'react-native';
import { wait } from '@/components/swipeui/lib/screen-core';

/** A stored setting: a switch, a choice, or a number such as a text size step. */
export type SettingsValue = boolean | number | string;
/** Every stored setting by row id. */
export type SettingsValues = Readonly<Record<string, SettingsValue>>;

/** Built-in two-tone icons, drawn for SwipeUI. Pass your own node for anything else. */
export type SettingsIconName =
  | 'person'
  | 'account'
  | 'people'
  | 'bell'
  | 'palette'
  | 'globe'
  | 'ruler'
  | 'lock'
  | 'shield'
  | 'sparkles'
  | 'download'
  | 'export'
  | 'help'
  | 'info'
  | 'moon'
  | 'text'
  | 'clock'
  | 'mail'
  | 'card'
  | 'logout'
  | 'trash'
  | 'eye-off'
  | 'widgets'
  | 'haptics'
  | 'document'
  | 'document-shield'
  | 'sliders'
  | 'heart'
  | 'megaphone'
  | 'star'
  | 'lifebuoy'
  | 'crown'
  | 'chart'
  | 'bug'
  | 'speaker'
  | 'image'
  | 'arrow-up-right';

type SettingsRowBase = {
  /** Stable id. Rows that hold a value store it under this id in `values`. */
  id: string;
  /** The row's name. */
  title: string;
  /** A quieter second line. */
  subtitle?: string;
  /** A built-in icon name or your own node, drawn on a neutral tile. */
  icon?: SettingsIconName | ReactNode;
  /** The icon's colour, as a CSS colour variable. @default '--color-primary' */
  iconTint?: string;
  /** Extra words search matches, such as "dark mode" for Appearance. */
  keywords?: readonly string[];
  /**
   * The id of a toggle this row depends on. While that toggle (or anything it depends on) is off,
   * the row dims and can't be changed: a master switch.
   */
  dependsOn?: string;
  /** Can't be changed or opened. @default false */
  disabled?: boolean;
  /**
   * A paid feature the person hasn't unlocked: a Premium pill takes the place of the control, and
   * pressing the row calls the screen's `onUnlock`. @default false
   */
  locked?: boolean;
};

/** What a navigate row's `detail` can read besides the values, such as the app's theme. */
export type SettingsDetailContext = {
  /** The app's appearance choice: `system` follows the device. */
  scheme: 'light' | 'dark' | 'system';
};

/** Opens another page: one of `pages`, or a screen your app owns (such as `account`). */
export type SettingsNavigateRow = SettingsRowBase & {
  type: 'navigate';
  /** The page id passed to `onOpenPage`. */
  page: string;
  /** A trailing value, fixed or worked out from the current values or theme, such as "On". */
  detail?: string | ((values: SettingsValues, context: SettingsDetailContext) => string);
  /** A small dot before the detail, as a CSS colour variable, such as the accent colour. */
  swatch?: string;
  /** A count or short label in a badge, such as an update count. */
  badge?: string | number;
};

/** An on/off switch. */
export type SettingsToggleRow = SettingsRowBase & {
  type: 'toggle';
  /** Value before anyone changes it. @default false */
  defaultValue?: boolean;
};

export type SettingsSelectOption = {
  value: string;
  label: string;
  /** A line under the choice on its list page. */
  description?: string;
};

/** One choice out of several. */
export type SettingsSelectRow = SettingsRowBase & {
  type: 'select';
  options: readonly SettingsSelectOption[];
  /** @default the first option */
  defaultValue?: string;
  /**
   * `list` shows the choice and opens a page of options; `segmented` shows a segmented control in
   * the row, for two or three short options. @default 'list'
   */
  presentation?: 'list' | 'segmented';
};

/**
 * Hands off to something outside the settings pages: a web page, the store, a help centre or a
 * screen your app owns. The screen calls `onOpenLink`, or opens `href` when there is no handler.
 */
export type SettingsLinkRow = SettingsRowBase & {
  type: 'link';
  /** Where it goes, such as `https://example.com/privacy`. */
  href?: string;
  /** Leaves the app: an arrow in place of the chevron. @default false */
  external?: boolean;
};

/** Read-only information, such as the app version. */
export type SettingsValueRow = SettingsRowBase & {
  type: 'value';
  value: string;
};

/** A question asked in a dialog before an action runs. */
export type SettingsConfirm = {
  title: string;
  message?: string;
  confirmLabel: string;
  /** @default 'Cancel' */
  cancelLabel?: string;
};

/** An action such as signing out. The screen runs it through the adapter's `action`. */
export type SettingsDestructiveRow = SettingsRowBase & {
  type: 'destructive';
  /** Asks first in a dialog. Leave it out to act at once. */
  confirm?: SettingsConfirm;
  /**
   * `row` is a red row in its group; `button` is a full-width outlined button with the row's icon,
   * drawn without a group around it, such as Sign out at the end of the page. @default 'row'
   */
  presentation?: 'row' | 'button';
};

/** A non-destructive action, such as "Export now", run through the adapter's `action`. */
export type SettingsActionRow = SettingsRowBase & {
  type: 'action';
  /** Asks first in a dialog. Leave it out to act at once. */
  confirm?: SettingsConfirm;
  /**
   * `row` is a row in its group; `download` is a Download Button on its own that folds into a
   * progress ring while the action runs, shows done, and only then reports `onActionComplete`.
   * @default 'row'
   */
  presentation?: 'row' | 'download';
  /** The Download Button's words while it runs. @default the row title, Preparing, Exporting, Done, Retry */
  labels?: Partial<Record<'waiting' | 'downloading' | 'done' | 'failed', string>>;
};

/** Rows that run through the adapter's `action`. */
export type SettingsRunnableRow = SettingsDestructiveRow | SettingsActionRow;

/** What a custom row's `render` receives. */
export type SettingsCustomRowContext = {
  /** This row's value. */
  value: SettingsValue | undefined;
  /** Stores this row's value. */
  setValue: (value: SettingsValue) => void;
  /** Every value, for rows that read or write more than one (a time range). */
  values: SettingsValues;
  /** Stores any value by id. */
  set: (id: string, value: SettingsValue) => void;
  /** True while a master switch above it is off, or the row is disabled. */
  disabled: boolean;
};

/** Anything else: a slider, a theme switch, a pair of time pickers. */
export type SettingsCustomRow = SettingsRowBase & {
  type: 'custom';
  /** Value before anyone changes it. */
  defaultValue?: SettingsValue;
  /** Draws the row's content. */
  render: (context: SettingsCustomRowContext) => ReactNode;
  /** Draw the title above the content. @default true */
  showTitle?: boolean;
  /** Pad the content like a row. Off lets it fill the group, such as a list of choices. @default true */
  inset?: boolean;
};

export type SettingsRow =
  | SettingsNavigateRow
  | SettingsToggleRow
  | SettingsSelectRow
  | SettingsValueRow
  | SettingsLinkRow
  | SettingsActionRow
  | SettingsDestructiveRow
  | SettingsCustomRow;

export type SettingsSection = {
  id: string;
  /** A small heading above the group. */
  title?: string;
  /** A short explanation below the group. */
  footer?: string;
  rows: readonly SettingsRow[];
};

/** A sub-page, opened by a navigate row. */
export type SettingsPage = {
  title: string;
  sections: readonly SettingsSection[];
};

/** The person the settings belong to, shown in the profile row. */
export type SettingsProfile = {
  name: string;
  /** A second line, such as the email address or plan. */
  detail?: string;
  /** Their photo; initials show without one. */
  avatar?: ImageSourcePropType;
};

/** What the account screen shows and edits. */
export type SettingsAccount = {
  name: string;
  username: string;
  email: string;
  avatar?: ImageSourcePropType;
  subscription?: {
    plan: string;
    /** Such as "Renews 12 Dec 2026". */
    detail: string;
    /** Badge text, such as "Active". */
    status?: string;
    /** An allowance shown with a usage meter. */
    usage?: {
      label: string;
      limit: number;
      unit: string;
      segments: readonly { id: string; label: string; value: number }[];
    };
  };
  /** What deleting the account removes, one line each. */
  deletes?: readonly string[];
};

/** A card at the top of the main screen, such as an upgrade offer. */
export type SettingsPromo = {
  title: string;
  message?: string;
  /** The call to action under the message, such as "See plans". */
  action?: string;
  /** A built-in icon name or your own node before the title. @default 'crown' */
  icon?: SettingsIconName | ReactNode;
};

/** What the upgrade dialog says when a locked row or the promo card is pressed. */
export type SettingsUpgrade = {
  title: string;
  message?: string;
  /** The button that opens your plans, such as "See plans". */
  confirmLabel: string;
  /** @default 'Not now' */
  cancelLabel?: string;
};

/** Everything the Settings screens draw. One schema drives every screen. */
export type SettingsData = {
  /** The main screen's title. @default 'Settings' */
  title?: string;
  /** A card above the groups on the main screen. */
  promo?: SettingsPromo;
  /** Ask in a dialog with a gradient crown before locked rows and the promo card hand over. */
  upgrade?: SettingsUpgrade;
  profile?: SettingsProfile;
  /** The main screen's groups. */
  sections: readonly SettingsSection[];
  /** Sub-pages by id, opened by navigate rows. */
  pages?: Readonly<Record<string, SettingsPage>>;
  account?: SettingsAccount;
  /** A quiet line at the end of the main screen, such as the app version. */
  caption?: string;
};

export type SettingsUsernameCheck = {
  available: boolean;
  /** A free alternative to offer when it's taken. */
  suggestion?: string;
};

export type SettingsProfileDraft = { name: string; username: string; email: string };

/**
 * All of the kit's I/O. Values themselves go out through `onChange`; the adapter handles the
 * actions that talk to your server. Every method may reject; the screens show the failure.
 */
export type SettingsAdapter = {
  /** Runs an action or destructive row, such as signing out or exporting, by row id. */
  action: (id: string, signal?: AbortSignal) => Promise<void>;
  /** Whether a username is free, checked while the person types. */
  checkUsername: (username: string, signal?: AbortSignal) => Promise<SettingsUsernameCheck>;
  /** Saves the account screen's profile edits. */
  saveProfile: (profile: SettingsProfileDraft, signal?: AbortSignal) => Promise<void>;
  /** Deletes the account, after the hold to confirm. */
  deleteAccount: (signal?: AbortSignal) => Promise<void>;
};

/** Usernames the mock adapter treats as taken. */
export const TAKEN_USERNAMES: readonly string[] = ['admin', 'support', 'notes', 'alex'];

/**
 * A mock adapter with realistic, cancellable latency. Usernames in `TAKEN_USERNAMES` are taken and
 * come back with a numbered suggestion.
 */
export function createMockSettingsAdapter(latency = 400): SettingsAdapter {
  return {
    action: (_id, signal) => wait(latency, signal),
    checkUsername: async (username, signal) => {
      await wait(latency, signal);
      const taken = TAKEN_USERNAMES.includes(username.trim().toLowerCase());
      return taken
        ? { available: false, suggestion: `${username.trim()}${24}` }
        : { available: true };
    },
    saveProfile: (_profile, signal) => wait(latency, signal),
    deleteAccount: (signal) => wait(latency * 2, signal),
  };
}

/** Every row of every page, with the page it is on (`root` for the main screen). */
export function settingsRows(
  data: SettingsData,
): { page: string; section: SettingsSection; row: SettingsRow }[] {
  const pages: [string, readonly SettingsSection[]][] = [
    ['root', data.sections],
    ...Object.entries(data.pages ?? {}).map(([id, page]): [string, readonly SettingsSection[]] => [
      id,
      page.sections,
    ]),
  ];
  return pages.flatMap(([page, sections]) =>
    sections.flatMap((section) => section.rows.map((row) => ({ page, section, row }))),
  );
}

/** The value each row starts with, by id. */
export function defaultSettingsValues(data: SettingsData): SettingsValues {
  const values: Record<string, SettingsValue> = {};
  for (const { row } of settingsRows(data)) {
    if (row.type === 'toggle') values[row.id] = row.defaultValue ?? false;
    else if (row.type === 'select') {
      const first = row.options[0]?.value;
      const value = row.defaultValue ?? first;
      if (value !== undefined) values[row.id] = value;
    } else if (row.type === 'custom' && row.defaultValue !== undefined)
      values[row.id] = row.defaultValue;
  }
  return values;
}

/**
 * True when a row can't be changed: it is disabled, or a toggle it depends on (directly or through
 * another dependency) is off. Cycles are treated as enabled rather than looping.
 */
export function isSettingsRowDisabled(
  data: SettingsData,
  row: SettingsRow,
  values: SettingsValues,
): boolean {
  if (row.disabled) return true;
  const byId = new Map(settingsRows(data).map((entry) => [entry.row.id, entry.row]));
  const seen = new Set<string>([row.id]);
  let parent = row.dependsOn;
  while (parent && !seen.has(parent)) {
    seen.add(parent);
    if (values[parent] === false) return true;
    parent = byId.get(parent)?.dependsOn;
  }
  return false;
}

/** The select row with this id, for its options page. */
export function findSelectRow(data: SettingsData, id: string): SettingsSelectRow | undefined {
  const found = settingsRows(data).find((entry) => entry.row.id === id)?.row;
  return found?.type === 'select' ? found : undefined;
}

/** A part of a string, and whether it matched the search. */
export type SettingsMatchPart = { text: string; match: boolean };

/** Splits text into matched and unmatched parts, ignoring case. */
export function highlightParts(text: string, query: string): SettingsMatchPart[] {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return [{ text, match: false }];
  const haystack = text.toLocaleLowerCase();
  const parts: SettingsMatchPart[] = [];
  let from = 0;
  let at = haystack.indexOf(needle, from);
  while (at !== -1) {
    if (at > from) parts.push({ text: text.slice(from, at), match: false });
    parts.push({ text: text.slice(at, at + needle.length), match: true });
    from = at + needle.length;
    at = haystack.indexOf(needle, from);
  }
  if (from < text.length) parts.push({ text: text.slice(from), match: false });
  return parts;
}

export type SettingsSearchResult = {
  /** `root` or the page id the row is on. */
  page: string;
  /** The page's title, for grouping results. */
  pageTitle: string;
  row: SettingsRow;
};

/**
 * Rows whose title, subtitle, keywords or choices match the query, across every page. Titles that
 * start with the query come first, then other title matches, then the rest; page order is kept.
 */
export function searchSettings(data: SettingsData, query: string): SettingsSearchResult[] {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return [];
  const rootTitle = data.title ?? 'Settings';
  const scored = settingsRows(data)
    .map(({ page, row }, order) => {
      const title = row.title.toLocaleLowerCase();
      const other = [
        row.subtitle ?? '',
        ...(row.keywords ?? []),
        ...(row.type === 'select' ? row.options.map((option) => option.label) : []),
      ].map((text) => text.toLocaleLowerCase());
      const rank = title.startsWith(needle)
        ? 0
        : title.includes(needle)
          ? 1
          : other.some((text) => text.includes(needle))
            ? 2
            : -1;
      return { page, row, rank, order };
    })
    .filter((entry) => entry.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.order - b.order);
  return scored.map(({ page, row }) => ({
    page,
    pageTitle: page === 'root' ? rootTitle : (data.pages?.[page]?.title ?? page),
    row,
  }));
}

/** Words the Settings screens use. Replace them to translate. */
export type SettingsMessages = {
  search: string;
  cancel: string;
  noResults: (query: string) => string;
  results: (count: number) => string;
  back: string;
  selected: string;
  actionFailed: string;
  /** The pill on locked rows. */
  premium: string;
  /** Spoken after a locked row's name. */
  locked: string;
  /** Spoken after a row that leaves the app. */
  opensOutside: string;
  /** The upgrade dialog's cancel button. */
  notNow: string;
};
export const SETTINGS_MESSAGES: SettingsMessages = {
  search: 'Search',
  cancel: 'Cancel',
  noResults: (query) => `No settings match “${query}”.`,
  results: (count) => (count === 1 ? '1 setting found' : `${count} settings found`),
  back: 'Back',
  selected: 'selected',
  actionFailed: 'That didn’t work. Try again.',
  premium: 'Premium',
  locked: 'Premium feature',
  opensOutside: 'opens outside the app',
  notNow: 'Not now',
};

type SettingsStore = {
  values: SettingsValues;
  set: (id: string, value: SettingsValue) => void;
};

type SettingsContextValue = {
  adapter?: SettingsAdapter;
  data?: SettingsData;
  store?: SettingsStore;
};

const SettingsContext = createContext<SettingsContextValue>({});

export type SettingsProviderProps = {
  /** Shared I/O for every Settings screen below. @default the mock adapter */
  adapter?: SettingsAdapter;
  /** Shared schema, so each screen needs only its page. */
  data?: SettingsData;
  /** Controlled values for every screen below. */
  values?: SettingsValues;
  /** Starting values while uncontrolled. @default each row's default */
  defaultValues?: SettingsValues;
  /** Reports each change with the full set of values. */
  onChange?: (id: string, value: SettingsValue, values: SettingsValues) => void;
  children: ReactNode;
};

/**
 * Shares one adapter, one schema and one set of values with every Settings screen below it, so a
 * change on a detail page shows on the main screen at once.
 */
export function SettingsProvider({
  adapter,
  data,
  values,
  defaultValues,
  onChange,
  children,
}: SettingsProviderProps) {
  const [own, setOwn] = useState<SettingsValues>(() => ({
    ...(data ? defaultSettingsValues(data) : {}),
    ...defaultValues,
  }));
  const current = values ?? own;
  const set = useCallback(
    (id: string, value: SettingsValue) => {
      const next = { ...current, [id]: value };
      if (values === undefined) setOwn(next);
      onChange?.(id, value, next);
    },
    [current, onChange, values],
  );
  const context = useMemo(
    () => ({ adapter, data, store: { values: current, set } }),
    [adapter, data, current, set],
  );
  return <SettingsContext value={context}>{children}</SettingsContext>;
}

const fallbackAdapter = createMockSettingsAdapter();

/** The adapter prop, else the provider's, else the mock. */
export function useSettingsAdapter(adapter?: SettingsAdapter): SettingsAdapter {
  const shared = useContext(SettingsContext).adapter;
  return adapter ?? shared ?? fallbackAdapter;
}

/** The data prop, else the provider's, else `fallback` (the screens pass the sample). */
export function useSettingsData(
  data: SettingsData | undefined,
  fallback: SettingsData,
): SettingsData {
  const shared = useContext(SettingsContext).data;
  return data ?? shared ?? fallback;
}

/**
 * A screen's values: the `values` prop when given (controlled), else the provider's shared store,
 * else the screen's own state seeded from the row defaults.
 */
export function useSettingsValues(
  data: SettingsData,
  values?: SettingsValues,
  onChange?: (id: string, value: SettingsValue, values: SettingsValues) => void,
): SettingsStore {
  const shared = useContext(SettingsContext).store;
  const [own, setOwn] = useState<SettingsValues>(() => defaultSettingsValues(data));
  const base = values ?? shared?.values ?? own;
  const merged = useMemo(() => ({ ...defaultSettingsValues(data), ...base }), [data, base]);
  const set = useCallback(
    (id: string, value: SettingsValue) => {
      const next = { ...merged, [id]: value };
      if (values === undefined) {
        if (shared) shared.set(id, value);
        else setOwn(next);
      }
      onChange?.(id, value, next);
    },
    [merged, onChange, shared, values],
  );
  return useMemo(() => ({ values: merged, set }), [merged, set]);
}
