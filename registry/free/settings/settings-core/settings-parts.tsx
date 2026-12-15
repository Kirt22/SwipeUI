// swipeui:settings-core@2.0.1
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { I18nManager, Linking, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { resolveThemeName, ThemeScope, useTheme } from '@/components/swipeui/lib/theme';
import { Dialog } from '@/components/swipeui/overlay/dialog';
import { Badge } from '@/components/swipeui/ui/badge';
import { Button } from '@/components/swipeui/ui/button';
import { DownloadButton } from '@/components/swipeui/ui/download-button';
import type { DownloadStatus } from '@/components/swipeui/ui/download-button';
import { ListRow } from '@/components/swipeui/ui/list-row';
import { ListSection } from '@/components/swipeui/ui/list-section';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { SegmentedControl } from '@/components/swipeui/ui/segmented-control';
import { Slider } from '@/components/swipeui/ui/slider';
import { Switch } from '@/components/swipeui/ui/switch';
import { Text } from '@/components/swipeui/ui/text';
import type { TextVariant } from '@/components/swipeui/ui/text';
import { TimePicker } from '@/components/swipeui/ui/time-picker';
import { highlightParts } from '@/components/swipeui/settings/settings-core';
import { SETTINGS_ICONS, SettingsGlyph, SettingsIconTile } from '@/components/swipeui/settings/settings-icons';
import { SETTINGS_MESSAGES } from '@/components/swipeui/settings/settings-core';
import type {
  SettingsAdapter,
  SettingsCustomRow,
  SettingsActionRow,
  SettingsDetailContext,
  SettingsIconName,
  SettingsLinkRow,
  SettingsMessages,
  SettingsPromo,
  SettingsRow,
  SettingsRunnableRow,
  SettingsSection,
  SettingsUpgrade,
  SettingsValue,
  SettingsValues,
} from '@/components/swipeui/settings/settings-core';

/** The upgrade dialog's target when it was opened from the promo card rather than a row. */
const PROMO = '__settings-promo__';

export { SettingsGlyph, SettingsIconTile, SETTINGS_ICONS } from '@/components/swipeui/settings/settings-icons';

/** Text with the parts that match a search drawn in the primary colour. */
export function HighlightedText({
  text,
  query,
  className,
}: {
  text: string;
  query: string;
  className?: string;
}) {
  return (
    <Text className={className}>
      {highlightParts(text, query).map((part, index) =>
        part.match ? (
          <Text key={index} className={cn(className, 'text-primary')}>
            {part.text}
          </Text>
        ) : (
          part.text
        ),
      )}
    </Text>
  );
}

export type SettingsRowViewProps = {
  row: SettingsRow;
  values: SettingsValues;
  set: (id: string, value: SettingsValue) => void;
  /** True while a master switch above the row is off. */
  disabled: boolean;
  /** Highlights matches of this search in the title. */
  query?: string;
  /** Shown as the second line when the row has none, such as the page a search result is on. */
  context?: string;
  onOpenPage?: (page: string) => void;
  onOpenSelect?: (id: string) => void;
  /** An action or destructive row was pressed. */
  onDestructive?: (row: SettingsRunnableRow) => void;
  /** A link row was pressed. @default opens its `href` */
  onOpenLink?: (id: string, href?: string) => void;
  /** A locked row was pressed: show your upgrade offer. */
  onUnlock?: (id: string) => void;
  /** Built-in words for the Premium pill and spoken hints. @default English */
  messages?: SettingsMessages;
  haptics: boolean;
  motion?: MotionOverride;
  /** Each row gets `<testID>-<row id>`; controls append their part. */
  testID?: string;
};

/** One schema row drawn as a List Row with the control its type needs. */
export function SettingsRowView({
  row,
  values,
  set,
  disabled,
  query,
  context,
  onOpenPage,
  onOpenSelect,
  onDestructive,
  onOpenLink,
  onUnlock,
  messages = SETTINGS_MESSAGES,
  haptics,
  motion,
  testID,
}: SettingsRowViewProps) {
  const { scheme } = useTheme();
  const id = testID ? `${testID}-${row.id}` : undefined;
  const leading = row.icon ? <SettingsIconTile icon={row.icon} tint={row.iconTint} /> : undefined;
  const titleContent = query ? (
    <HighlightedText text={row.title} query={query} className="font-semibold" />
  ) : undefined;
  const subtitle = row.subtitle ?? context;
  const shared = { title: row.title, titleContent, subtitle, leading, disabled, haptics, motion };
  const detailContext: SettingsDetailContext = { scheme };

  if (row.locked && row.type !== 'custom')
    return (
      <ListRow
        {...shared}
        accessibilityLabel={[row.title, subtitle, messages.locked].filter(Boolean).join(', ')}
        trailing={<SettingsPremiumPill label={messages.premium} />}
        chevron={false}
        onPress={() => onUnlock?.(row.id)}
        testID={id}
      />
    );

  switch (row.type) {
    case 'navigate': {
      const detail =
        typeof row.detail === 'function' ? row.detail(values, detailContext) : row.detail;
      const badge = row.badge === undefined ? undefined : String(row.badge);
      return (
        <ListRow
          {...shared}
          accessibilityLabel={[row.title, subtitle, detail, badge].filter(Boolean).join(', ')}
          trailing={
            detail || badge ? (
              <View className="flex-row items-center gap-2">
                {badge ? (
                  <Badge variant="destructive" textTone="light">
                    {badge}
                  </Badge>
                ) : null}
                {detail && row.swatch ? <SettingsSwatchDot tint={row.swatch} /> : null}
                {detail ? <Text className="text-muted-foreground">{detail}</Text> : null}
              </View>
            ) : undefined
          }
          onPress={() => onOpenPage?.(row.page)}
          testID={id}
        />
      );
    }
    case 'toggle':
      return (
        <ListRow
          {...shared}
          trailing={
            <Switch
              checked={values[row.id] === true}
              onCheckedChange={(next) => set(row.id, next)}
              accessibilityLabel={row.title}
              accessibilityHint={row.subtitle}
              disabled={disabled}
              haptics={haptics}
              motion={motion}
              testID={id ? `${id}-switch` : undefined}
            />
          }
          testID={id}
        />
      );
    case 'select': {
      const current = row.options.find((option) => option.value === values[row.id]);
      if (row.presentation === 'segmented')
        return (
          <View className={cn(disabled && 'opacity-50')} testID={id}>
            <ListRow {...shared} disabled={false} className="pb-2" />
            <SegmentedControl
              options={row.options}
              value={current?.value}
              onValueChange={(next) => set(row.id, next)}
              accessibilityRole="radiogroup"
              accessibilityLabel={row.title}
              disabled={disabled}
              haptics={haptics}
              motion={motion}
              className="mx-4 mt-2 mb-4"
              testID={id ? `${id}-control` : undefined}
            />
          </View>
        );
      return (
        <ListRow
          {...shared}
          accessibilityLabel={[row.title, subtitle, current?.label].filter(Boolean).join(', ')}
          trailing={
            current ? <Text className="text-muted-foreground">{current.label}</Text> : undefined
          }
          onPress={() => onOpenSelect?.(row.id)}
          testID={id}
        />
      );
    }
    case 'link':
      return (
        <ListRow
          {...shared}
          accessibilityLabel={[row.title, subtitle, row.external ? messages.opensOutside : '']
            .filter(Boolean)
            .join(', ')}
          trailing={row.external ? <SettingsExternalMark /> : undefined}
          chevron={!row.external}
          onPress={() => openSettingsLink(row, onOpenLink)}
          testID={id}
        />
      );
    case 'action':
      return (
        <ListRow
          {...shared}
          titleContent={
            <Text className="font-semibold text-primary">
              {query ? <HighlightedText text={row.title} query={query} /> : row.title}
            </Text>
          }
          chevron={false}
          onPress={() => onDestructive?.(row)}
          testID={id}
        />
      );
    case 'value':
      return (
        <ListRow
          {...shared}
          trailing={<Text className="text-muted-foreground">{row.value}</Text>}
          testID={id}
        />
      );
    case 'destructive':
      return (
        <ListRow
          {...shared}
          titleContent={
            <Text className="font-semibold text-destructive">
              {query ? <HighlightedText text={row.title} query={query} /> : row.title}
            </Text>
          }
          chevron={false}
          onPress={() => onDestructive?.(row)}
          testID={id}
        />
      );
    case 'custom':
      return (
        <CustomRow
          row={row}
          values={values}
          set={set}
          disabled={disabled}
          titleContent={titleContent}
          // A search result always names itself, even when the row normally hides its title.
          showTitle={query ? true : row.showTitle !== false}
          testID={id}
        />
      );
  }
}

/** Opens a link row: your handler when there is one, else its `href`. */
export function openSettingsLink(
  row: SettingsLinkRow,
  onOpenLink?: (id: string, href?: string) => void,
) {
  if (onOpenLink) onOpenLink(row.id, row.href);
  else if (row.href) void Linking.openURL(row.href).catch(() => undefined);
}

/** The pill on a locked row: a lock and "Premium" in the accent colour. */
export function SettingsPremiumPill({ label }: { label: string }) {
  const color = useCSSVariable('--color-primary');
  return (
    <View className="flex-row items-center gap-1.5 rounded-full bg-primary/12 px-3 py-1.5">
      <SettingsGlyph
        name="lock"
        color={typeof color === 'string' ? color : 'transparent'}
        size={14}
        strokeWidth={2}
      />
      <Text variant="footnote" className="shrink-0 font-semibold text-primary">
        {label}
      </Text>
    </View>
  );
}

/** The quiet arrow on a link that leaves the app. */
function SettingsExternalMark() {
  const color = useCSSVariable('--color-muted-foreground');
  return (
    <SettingsGlyph
      name="arrow-up-right"
      color={typeof color === 'string' ? color : 'transparent'}
      size={16}
      strokeWidth={2}
    />
  );
}

/** A small dot in a token colour, before a detail such as the current theme. */
function SettingsSwatchDot({ tint }: { tint: string }) {
  const color = useCSSVariable(tint);
  return (
    <View
      className="size-2.5 rounded-full"
      style={{ backgroundColor: typeof color === 'string' ? color : 'transparent' }}
    />
  );
}

function CustomRow({
  row,
  values,
  set,
  disabled,
  titleContent,
  showTitle,
  testID,
}: {
  row: SettingsCustomRow;
  values: SettingsValues;
  set: (id: string, value: SettingsValue) => void;
  disabled: boolean;
  titleContent?: ReactNode;
  showTitle: boolean;
  testID?: string;
}) {
  const content = row.render({
    value: values[row.id],
    setValue: (value) => set(row.id, value),
    values,
    set,
    disabled,
  });
  return (
    <View
      className={cn(row.inset === false ? 'gap-0' : 'gap-3 px-4 py-3', disabled && 'opacity-50')}
      testID={testID}
    >
      {showTitle ? (
        <View className="flex-row items-center gap-3">
          {row.icon ? <SettingsIconTile icon={row.icon} tint={row.iconTint} /> : null}
          <View className="min-w-0 flex-1 gap-0.5">
            {titleContent ?? <Text className="font-semibold">{row.title}</Text>}
            {row.subtitle ? (
              <Text variant="subheadline" className="text-muted-foreground">
                {row.subtitle}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
      {content}
    </View>
  );
}

/** One group of rows in a List Section, with the section's title and footer. */
export function SettingsSectionView({
  section,
  children,
  testID,
}: {
  section: Pick<SettingsSection, 'id' | 'title' | 'footer'> & {
    rows?: SettingsSection['rows'];
  };
  children: ReactNode;
  testID?: string;
}) {
  // A group of standalone rows (Sign out, an Export button) stands on its own, without the card.
  if (section.rows?.length && section.rows.every(isSettingsStandaloneRow))
    return (
      <View
        className="items-stretch gap-2"
        testID={testID ? `${testID}-section-${section.id}` : undefined}
      >
        {children}
        {section.footer ? (
          <Text variant="caption-1" className="px-4 text-center text-muted-foreground">
            {section.footer}
          </Text>
        ) : null}
      </View>
    );
  return (
    <ListSection
      title={section.title}
      footer={section.footer}
      testID={testID ? `${testID}-section-${section.id}` : undefined}
    >
      {children}
    </ListSection>
  );
}

/** True for a destructive row drawn as a full-width button. */
export function isSettingsButtonRow(row: SettingsRow): boolean {
  return row.type === 'destructive' && row.presentation === 'button';
}

/** True for an action row drawn as a Download Button. */
export function isSettingsDownloadRow(row: SettingsRow): row is SettingsActionRow {
  return row.type === 'action' && row.presentation === 'download';
}

/** True for rows drawn on their own, outside a group's card. */
export function isSettingsStandaloneRow(row: SettingsRow): boolean {
  return isSettingsButtonRow(row) || isSettingsDownloadRow(row);
}

/** How long the done state shows before the row reports completion, and before it resets. */
const DOWNLOAD_DONE_HOLD = 900;
const DOWNLOAD_RESET = 2600;

/**
 * An action row as a Download Button: it folds into a progress ring while `perform` runs, shows
 * done, and only once that has played calls `complete` (such as to show a toast).
 */
export function SettingsDownloadRow({
  row,
  perform,
  complete,
  disabled,
  haptics,
  testID,
}: {
  row: SettingsActionRow;
  perform: (row: SettingsRunnableRow) => Promise<void>;
  complete: (row: SettingsRunnableRow) => void;
  disabled?: boolean;
  haptics: boolean;
  testID?: string;
}) {
  const [status, setStatus] = useState<DownloadStatus>('idle');
  const [progress, setProgress] = useState(0);
  const attempt = useRef(0);
  const finished = useRef(false);

  const begin = useCallback(() => {
    const current = ++attempt.current;
    finished.current = false;
    setProgress(0);
    perform(row).then(
      () => {
        if (attempt.current === current) finished.current = true;
      },
      () => {
        if (attempt.current === current) setStatus('failed');
      },
    );
  }, [perform, row]);

  useEffect(() => {
    if (status === 'waiting') {
      const timer = setTimeout(() => setStatus('downloading'), 400);
      return () => clearTimeout(timer);
    }
    if (status === 'downloading') {
      // The ring creeps toward 90% while the work runs, then fills once it has finished.
      const timer = setInterval(() => {
        setProgress((value) => {
          const next = finished.current ? Math.min(1, value + 0.25) : value + (0.9 - value) * 0.12;
          if (next >= 1) setStatus('done');
          return next;
        });
      }, 90);
      return () => clearInterval(timer);
    }
    if (status === 'done') {
      const report = setTimeout(() => complete(row), DOWNLOAD_DONE_HOLD);
      const reset = setTimeout(() => {
        setStatus('idle');
        setProgress(0);
      }, DOWNLOAD_RESET);
      return () => {
        clearTimeout(report);
        clearTimeout(reset);
      };
    }
    return undefined;
  }, [complete, row, status]);

  return (
    <DownloadButton
      status={status}
      progress={progress}
      onStatusChange={(next) => {
        if (next === 'idle') attempt.current += 1;
        setStatus(next);
      }}
      onStart={begin}
      onRetry={begin}
      labels={{
        idle: row.title,
        waiting: row.labels?.waiting ?? 'Preparing',
        downloading: row.labels?.downloading ?? 'Exporting',
        done: row.labels?.done ?? 'Done',
        failed: row.labels?.failed ?? 'Retry',
      }}
      size="lg"
      disabled={disabled}
      haptics={haptics}
      className="self-center"
      testID={testID}
    />
  );
}

/** A standalone row: a full-width button (Sign out) or a Download Button (Export). */
export function SettingsStandaloneRow({
  row,
  request,
  perform,
  complete,
  disabled,
  haptics,
  testID,
}: {
  row: SettingsRow;
  request: (row: SettingsRunnableRow) => void;
  perform: (row: SettingsRunnableRow) => Promise<void>;
  complete: (row: SettingsRunnableRow) => void;
  disabled?: boolean;
  haptics: boolean;
  testID?: string;
}) {
  if (isSettingsDownloadRow(row))
    return (
      <SettingsDownloadRow
        row={row}
        perform={perform}
        complete={complete}
        disabled={disabled}
        haptics={haptics}
        testID={testID}
      />
    );
  return (
    <SettingsButtonRow
      row={row}
      onPress={() => {
        if (row.type === 'destructive') request(row);
      }}
      disabled={disabled}
      haptics={haptics}
      testID={testID}
    />
  );
}

/** A destructive row drawn as a full-width outlined button with its icon, such as Sign out. */
export function SettingsButtonRow({
  row,
  onPress,
  disabled,
  haptics,
  testID,
}: {
  row: SettingsRow;
  onPress: () => void;
  disabled?: boolean;
  haptics: boolean;
  testID?: string;
}) {
  return (
    <Button
      variant="outline"
      tone="destructive"
      block
      size="lg"
      leadingIcon={
        typeof row.icon === 'string'
          ? ({ color, size }) => (
              <SettingsGlyph
                name={row.icon as Parameters<typeof SettingsGlyph>[0]['name']}
                color={color}
                size={size}
                strokeWidth={2}
              />
            )
          : (row.icon as ReactNode)
      }
      disabled={disabled}
      onPress={onPress}
      haptics={haptics}
      testID={testID}
    >
      {row.title}
    </Button>
  );
}

/** A back control for screens that draw their own header: a chevron and the previous title. */
export function SettingsBackButton({
  label,
  onPress,
  testID,
}: {
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  const color = useCSSVariable('--color-primary');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      haptics={false}
      className="min-h-11 flex-row items-center gap-1 pe-2"
      testID={testID}
    >
      <View style={{ transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }] }}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path
            d="m15 5-7 7 7 7"
            stroke={typeof color === 'string' ? color : 'transparent'}
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </View>
      <Text className="shrink text-primary">{label}</Text>
    </Pressable>
  );
}

/** One appearance choice on the theme list. */
export type SettingsThemeOption = {
  value: 'system' | 'light' | 'dark';
  label: string;
  description?: string;
};

/** The three appearance choices, in the order the theme list shows them. */
export const SETTINGS_THEME_OPTIONS: readonly SettingsThemeOption[] = [
  { value: 'system', label: 'System', description: 'Use device setting' },
  { value: 'light', label: 'Light', description: 'Bright and clear' },
  { value: 'dark', label: 'Dark', description: 'Easy on the eyes at night' },
];

/** The label of the app's current appearance choice, for a navigate row's `detail`. */
export function settingsThemeLabel(
  scheme: SettingsDetailContext['scheme'],
  options: readonly SettingsThemeOption[] = SETTINGS_THEME_OPTIONS,
): string {
  return options.find((option) => option.value === scheme)?.label ?? scheme;
}

/** A small preview of a scheme: its background with an accent dot, drawn in that scheme's tokens. */
function SchemeSwatch({ scheme }: { scheme: 'light' | 'dark' }) {
  return (
    <ThemeScope scheme={scheme}>
      <View className="flex-1 items-center justify-center bg-background">
        <View className="size-2.5 rounded-full bg-primary" />
      </View>
    </ThemeScope>
  );
}

/** The swatch for a choice: light, dark, or both halves for System. */
export function SettingsThemeSwatch({ value }: { value: SettingsThemeOption['value'] }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="size-8 flex-row overflow-hidden rounded-full border border-border"
    >
      {value === 'system' ? (
        <>
          <View className="flex-1 overflow-hidden">
            <View className="absolute inset-y-0 start-0 w-8">
              <SchemeSwatch scheme="light" />
            </View>
          </View>
          <View className="flex-1 overflow-hidden">
            <View className="absolute inset-y-0 end-0 w-8">
              <SchemeSwatch scheme="dark" />
            </View>
          </View>
        </>
      ) : (
        <View className="flex-1">
          <SchemeSwatch scheme={value} />
        </View>
      )}
    </View>
  );
}

function ThemeCheck() {
  const color = useCSSVariable('--color-primary');
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="m5 12.5 4.5 4.5L19 7.5"
        stroke={typeof color === 'string' ? color : 'transparent'}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** The theme list: one row per choice with its swatch, applied to the whole app at once. */
function SettingsThemeList({
  options,
  disabled,
  selectedLabel,
  onPick,
}: {
  options: readonly SettingsThemeOption[];
  disabled: boolean;
  selectedLabel: string;
  onPick: (value: SettingsThemeOption['value']) => void;
}) {
  const { scheme, setScheme } = useTheme();
  return (
    <View accessibilityRole="radiogroup">
      {options.map((option, index) => {
        const chosen = scheme === option.value;
        return (
          <View key={option.value}>
            {index > 0 ? <View className="mx-4 h-px bg-foreground/5" /> : null}
            <ListRow
              title={option.label}
              subtitle={option.description}
              leading={<SettingsThemeSwatch value={option.value} />}
              trailing={chosen ? <ThemeCheck /> : undefined}
              chevron={false}
              disabled={disabled}
              accessibilityLabel={[option.label, option.description, chosen ? selectedLabel : '']
                .filter(Boolean)
                .join(', ')}
              onPress={() => {
                setScheme(option.value);
                onPick(option.value);
              }}
              testID={`settings-theme-${option.value}`}
            />
          </View>
        );
      })}
    </View>
  );
}

/**
 * The theme list: System, Light and Dark, each with a swatch, a line of description and a check on
 * the current one. A choice applies to the whole app at once through the theme provider, and is
 * stored under `id` too.
 */
export function settingsThemeRow({
  id = 'theme',
  title = 'Theme',
  keywords = ['dark mode', 'light mode', 'appearance', 'system'],
  options = SETTINGS_THEME_OPTIONS,
  selectedLabel = 'selected',
}: {
  id?: string;
  title?: string;
  keywords?: readonly string[];
  options?: readonly SettingsThemeOption[];
  /** Spoken after the current choice. */
  selectedLabel?: string;
} = {}): SettingsCustomRow {
  return {
    id,
    type: 'custom',
    title,
    keywords: [...keywords, ...options.map((option) => option.label)],
    showTitle: false,
    inset: false,
    render: ({ disabled, setValue }) => (
      <SettingsThemeList
        options={options}
        disabled={disabled}
        selectedLabel={selectedLabel}
        onPick={setValue}
      />
    ),
  };
}

/** One colour theme on the theme list: an installed preset's name and how it reads. */
export type SettingsColorTheme = {
  /** The preset name passed to `setPreset`, such as `ink`. */
  value: string;
  label: string;
  description?: string;
};

/** SwipeUI's free presets that differ most in colour. List only presets your app installs. */
export const SETTINGS_COLOR_THEMES: readonly SettingsColorTheme[] = [
  { value: 'ink', label: 'Ink', description: 'Black and white with blue' },
  { value: 'default', label: 'Indigo', description: 'Indigo on quiet slate' },
  { value: 'cinema', label: 'Cinema', description: 'True black and rose red' },
  { value: 'tempo', label: 'Tempo', description: 'Forest dark and fresh green' },
  { value: 'cupertino', label: 'Cupertino', description: 'Soft greys and system blue' },
];

/** A preset's swatch: its accent on its own background, drawn in that preset's tokens. */
export function SettingsColorSwatch({ preset }: { preset: string }) {
  const { resolvedScheme } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="size-8 overflow-hidden rounded-full border border-border"
    >
      <ThemeScope preset={preset} scheme={resolvedScheme}>
        <View className="flex-1 items-center justify-center bg-background">
          <View className="size-5 rounded-full bg-primary" />
        </View>
      </ThemeScope>
    </View>
  );
}

/**
 * The options whose presets the app has installed in both schemes. Picking or drawing a preset
 * that isn't registered would throw, so a list copied into an app with fewer presets just shrinks.
 */
export function useInstalledColorThemes(
  options: readonly SettingsColorTheme[],
): readonly SettingsColorTheme[] {
  const value = useCSSVariable('--swipeui-base-preset');
  const base = typeof value === 'string' && /^[a-z][a-z0-9-]*$/.test(value) ? value : 'ink';
  return options.filter((option) => {
    try {
      resolveThemeName(option.value, 'light', base);
      resolveThemeName(option.value, 'dark', base);
      return true;
    } catch {
      return false;
    }
  });
}

/** The colour theme list, applied through the theme provider as you pick. */
function SettingsColorThemeList({
  options,
  disabled,
  selectedLabel,
  onPick,
}: {
  options: readonly SettingsColorTheme[];
  disabled: boolean;
  selectedLabel: string;
  onPick: (value: string) => void;
}) {
  const { preset, setPreset } = useTheme();
  const installed = useInstalledColorThemes(options);
  return (
    <View accessibilityRole="radiogroup">
      {installed.map((option, index) => {
        const chosen = preset === option.value;
        return (
          <View key={option.value}>
            {index > 0 ? <View className="mx-4 h-px bg-foreground/5" /> : null}
            <ListRow
              title={option.label}
              subtitle={option.description}
              leading={<SettingsColorSwatch preset={option.value} />}
              trailing={chosen ? <ThemeCheck /> : undefined}
              chevron={false}
              disabled={disabled}
              accessibilityLabel={[option.label, option.description, chosen ? selectedLabel : '']
                .filter(Boolean)
                .join(', ')}
              onPress={() => {
                setPreset(option.value);
                onPick(option.value);
              }}
              testID={`settings-color-${option.value}`}
            />
          </View>
        );
      })}
    </View>
  );
}

/**
 * The colour theme list: one row per preset with its swatch and a check on the current one. A
 * pick calls the theme provider's `setPreset`, so wrap the settings in `ThemeScope` to keep the
 * change inside them; it is stored under `id` too.
 */
export function settingsColorThemeRow({
  id = 'color-theme',
  title = 'Theme',
  keywords = ['colour', 'color', 'accent', 'theme'],
  options = SETTINGS_COLOR_THEMES,
  selectedLabel = 'selected',
}: {
  id?: string;
  title?: string;
  keywords?: readonly string[];
  options?: readonly SettingsColorTheme[];
  /** Spoken after the current choice. */
  selectedLabel?: string;
} = {}): SettingsCustomRow {
  return {
    id,
    type: 'custom',
    title,
    keywords: [...keywords, ...options.map((option) => option.label)],
    showTitle: false,
    inset: false,
    render: ({ disabled, setValue }) => (
      <SettingsColorThemeList
        options={options}
        disabled={disabled}
        selectedLabel={selectedLabel}
        onPick={setValue}
      />
    ),
  };
}

/** The card at the top of the main screen, such as an upgrade offer, in the accent colour. */
export function SettingsPromoCard({
  promo,
  onPress,
  haptics,
  motion,
  testID,
}: {
  promo: SettingsPromo;
  onPress?: () => void;
  haptics: boolean;
  motion?: MotionOverride;
  testID?: string;
}) {
  const ink = useCSSVariable('--color-primary-foreground');
  const color = typeof ink === 'string' ? ink : 'transparent';
  const icon = promo.icon ?? 'crown';
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[promo.title, promo.message, promo.action].filter(Boolean).join(', ')}
      disabled={!onPress}
      onPress={onPress}
      haptics={haptics}
      motion={motion}
      className="gap-2 rounded-card bg-primary p-5"
      testID={testID}
    >
      <View className="flex-row items-center gap-3">
        {typeof icon === 'string' ? (
          <SettingsGlyph
            name={icon as Parameters<typeof SettingsGlyph>[0]['name']}
            color={color}
            size={26}
            strokeWidth={1.9}
          />
        ) : (
          icon
        )}
        <Text variant="title-3" className="min-w-0 flex-1 font-semibold text-primary-foreground">
          {promo.title}
        </Text>
      </View>
      {promo.message ? (
        <Text variant="subheadline" className="text-primary-foreground/85">
          {promo.message}
        </Text>
      ) : null}
      {promo.action ? (
        <View className="flex-row items-center gap-1 pt-1">
          <Text className="shrink font-semibold text-primary-foreground">{promo.action}</Text>
          <View style={{ transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }] }}>
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
              <Path
                d="m9 5 7 7-7 7"
                stroke={color}
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Text sizes, smallest first, as Text variants so every preset's type scale applies. */
export const SETTINGS_TEXT_SIZES: readonly TextVariant[] = [
  'footnote',
  'subheadline',
  'callout',
  'body',
  'title-3',
];

/**
 * A text-size slider with a live sample above it. The value is the step index into
 * `SETTINGS_TEXT_SIZES`; map it to your own scale where you apply it.
 */
export function settingsTextSizeRow({
  id = 'text-size',
  title = 'Text size',
  sample = 'Notes keep their shape at every size.',
  labels = ['Smallest', 'Small', 'Medium', 'Default', 'Large'],
  defaultValue = 3,
  keywords = ['font', 'larger text', 'accessibility'],
}: {
  id?: string;
  title?: string;
  sample?: string;
  labels?: readonly string[];
  defaultValue?: number;
  keywords?: readonly string[];
} = {}): SettingsCustomRow {
  const last = SETTINGS_TEXT_SIZES.length - 1;
  return {
    id,
    type: 'custom',
    title,
    keywords,
    defaultValue,
    showTitle: false,
    render: ({ value, setValue, disabled }) => {
      const step = Math.min(last, Math.max(0, typeof value === 'number' ? Math.round(value) : 3));
      return (
        <View className="gap-3">
          <View className="min-h-16 justify-center rounded-control bg-foreground/5 px-4 py-3">
            <Text variant={SETTINGS_TEXT_SIZES[step]}>{sample}</Text>
          </View>
          <Slider
            label={title}
            min={0}
            max={last}
            step={1}
            value={step}
            onValueChange={(next) => setValue(typeof next === 'number' ? next : next[0])}
            formatValue={(next) => labels[Math.round(next)] ?? String(next)}
            marks={SETTINGS_TEXT_SIZES.map((_, index) => index)}
            bubble="never"
            disabled={disabled}
          />
        </View>
      );
    },
  };
}

/** Splits a stored `HH:mm/HH:mm` range. */
export function parseTimeRange(
  value: SettingsValue | undefined,
  fallback: string,
): [string, string] {
  const [start, end] = (typeof value === 'string' ? value : fallback).split('/');
  const [fallbackStart = '22:00', fallbackEnd = '07:00'] = fallback.split('/');
  return [start || fallbackStart, end || fallbackEnd];
}

/** A From / To pair of time pickers, stored as one `HH:mm/HH:mm` value, such as quiet hours. */
export function settingsTimeRangeRow({
  id,
  title,
  dependsOn,
  defaultValue = '22:00/07:00',
  startLabel = 'From',
  endLabel = 'To',
  minuteStep = 15,
  keywords,
}: {
  id: string;
  title: string;
  dependsOn?: string;
  defaultValue?: string;
  startLabel?: string;
  endLabel?: string;
  minuteStep?: number;
  keywords?: readonly string[];
}): SettingsCustomRow {
  return {
    id,
    type: 'custom',
    title,
    dependsOn,
    keywords,
    defaultValue,
    showTitle: false,
    render: ({ value, setValue, disabled }) => {
      const [start, end] = parseTimeRange(value, defaultValue);
      return (
        <View className="flex-row gap-3">
          <View className="min-w-0 flex-1">
            <TimePicker
              label={startLabel}
              value={start}
              onValueChange={(next) => next && setValue(`${next}/${end}`)}
              minuteStep={minuteStep}
              disabled={disabled}
            />
          </View>
          <View className="min-w-0 flex-1">
            <TimePicker
              label={endLabel}
              value={end}
              onValueChange={(next) => next && setValue(`${start}/${next}`)}
              minuteStep={minuteStep}
              disabled={disabled}
            />
          </View>
        </View>
      );
    },
  };
}

/**
 * Runs action and destructive rows through the adapter: rows with `confirm` wait for the dialog, others run
 * at once. Success plays a success haptic and calls `onActionComplete`; failures call
 * `onActionError` (the dialog also keeps itself open with its own message).
 */
export function useSettingsDestructive({
  adapter,
  confirm,
  haptics,
  onActionComplete,
  onActionError,
}: {
  adapter: SettingsAdapter;
  confirm: boolean;
  haptics: boolean;
  onActionComplete?: (id: string) => void;
  onActionError?: (error: unknown, id: string) => void;
}) {
  const feedback = useHaptics(haptics);
  const [pending, setPending] = useState<SettingsRunnableRow>();
  /** Runs the action; failures play the error haptic and reach `onActionError`. */
  const perform = useCallback(
    async (row: SettingsRunnableRow) => {
      try {
        await adapter.action(row.id);
      } catch (error) {
        feedback.notification('error');
        onActionError?.(error, row.id);
        throw error;
      }
    },
    [adapter, feedback, onActionError],
  );
  /** Reports success: the success haptic and `onActionComplete`. */
  const complete = useCallback(
    (row: SettingsRunnableRow) => {
      feedback.notification('success');
      onActionComplete?.(row.id);
    },
    [feedback, onActionComplete],
  );
  const run = useCallback(
    async (row: SettingsRunnableRow) => {
      await perform(row);
      complete(row);
    },
    [complete, perform],
  );
  const request = useCallback(
    (row: SettingsRunnableRow) => {
      if (confirm && row.confirm) setPending(row);
      else void run(row).catch(() => undefined);
    },
    [confirm, run],
  );
  const dismiss = useCallback(() => setPending(undefined), []);
  return { pending, request, run, perform, complete, dismiss };
}

/**
 * The row a dialog shows, kept through its closing animation: clearing it as the dialog starts to
 * close would empty the title and buttons mid-animation, which reads as a glitch.
 */
function useShownWhileClosing<T>(value: T | undefined): T | undefined {
  const [last, setLast] = useState(value);
  if (value !== undefined && value !== last) setLast(value);
  return value ?? last;
}

/**
 * The confirmation for an action or destructive row, in the shared Dialog, with its two buttons
 * side by side. Needs `OverlayProvider`.
 */
export function SettingsConfirmDialog({
  pending,
  onDismiss,
  run,
  messages,
  haptics,
  motion,
  testID,
}: {
  pending: SettingsRunnableRow | undefined;
  onDismiss: () => void;
  run: (row: SettingsRunnableRow) => Promise<void>;
  messages: SettingsMessages;
  haptics: boolean;
  motion?: MotionOverride;
  testID?: string;
}) {
  const shown = useShownWhileClosing(pending);
  const confirm = shown?.confirm;
  return (
    <Dialog
      title={confirm?.title ?? ''}
      description={confirm?.message}
      open={pending !== undefined}
      onOpenChange={(open) => {
        if (!open) onDismiss();
      }}
      actions={[
        { id: 'cancel', label: confirm?.cancelLabel ?? messages.cancel },
        {
          id: 'confirm',
          label: confirm?.confirmLabel ?? '',
          destructive: shown?.type === 'destructive',
          onPress: () => (pending ? run(pending) : undefined),
        },
      ]}
      actionLayout="inline"
      pillActions
      primaryActionId="confirm"
      messages={{ actionError: messages.actionFailed }}
      haptics={haptics}
      motion={motion}
      testID={testID ? `${testID}-confirm` : undefined}
    />
  );
}

/** A built-in icon filled with a gradient between two token colours, such as the upgrade crown. */
export function SettingsGradientGlyph({
  name,
  size = 30,
  from = '--color-warning',
  to = '--color-chart-4',
}: {
  name: SettingsIconName;
  size?: number;
  /** The gradient's first colour, as a CSS colour variable. @default '--color-warning' */
  from?: string;
  /** The gradient's last colour, as a CSS colour variable. @default '--color-chart-4' */
  to?: string;
}) {
  const [start, end] = useCSSVariable([from, to]).map((value) =>
    typeof value === 'string' ? value : 'transparent',
  );
  const icon = SETTINGS_ICONS[name];
  const id = `settings-gradient-${name}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={start} />
          <Stop offset="1" stopColor={end} />
        </LinearGradient>
      </Defs>
      {[...(icon.fill ?? []), ...(icon.solid ?? [])].map((d) => (
        <Path key={`f${d}`} d={d} fill={`url(#${id})`} fillOpacity={0.35} />
      ))}
      {icon.stroke.map((d) => (
        <Path
          key={d}
          d={d}
          stroke={`url(#${id})`}
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}

/** The crown on a soft gradient disc, the upgrade dialog's icon. */
function UpgradeIcon() {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="size-16 items-center justify-center rounded-full bg-warning/15"
    >
      <SettingsGradientGlyph name="crown" size={34} />
    </View>
  );
}

/**
 * The upgrade offer for a locked row or the promo card: a gradient crown, the schema's `upgrade`
 * words, and two buttons side by side. Confirm hands over to `onConfirm` (your paywall).
 */
export function SettingsUpgradeDialog({
  upgrade,
  open,
  onOpenChange,
  onConfirm,
  messages,
  haptics,
  motion,
  testID,
}: {
  upgrade: SettingsUpgrade;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  messages: SettingsMessages;
  haptics: boolean;
  motion?: MotionOverride;
  testID?: string;
}) {
  return (
    <Dialog
      title={upgrade.title}
      description={upgrade.message}
      icon={<UpgradeIcon />}
      open={open}
      onOpenChange={onOpenChange}
      actions={[
        { id: 'cancel', label: upgrade.cancelLabel ?? messages.notNow },
        { id: 'confirm', label: upgrade.confirmLabel, onPress: onConfirm },
      ]}
      actionLayout="inline"
      pillActions
      primaryActionId="confirm"
      haptics={haptics}
      motion={motion}
      testID={testID ? `${testID}-upgrade` : undefined}
    />
  );
}

/**
 * Locked rows and the promo card ask through the upgrade dialog when the schema has `upgrade`, then
 * call your handler; without it they call the handler at once.
 */
export function useSettingsUpgrade({
  upgrade,
  enabled,
  onUnlock,
  onOpenPromo,
}: {
  upgrade: SettingsUpgrade | undefined;
  enabled: boolean;
  onUnlock?: (id: string) => void;
  onOpenPromo?: () => void;
}) {
  const [target, setTarget] = useState<string>();
  const ask = enabled && upgrade !== undefined;
  const unlock = useCallback(
    (id: string) => (ask ? setTarget(id) : onUnlock?.(id)),
    [ask, onUnlock],
  );
  const promo = useCallback(() => (ask ? setTarget(PROMO) : onOpenPromo?.()), [ask, onOpenPromo]);
  const confirm = useCallback(() => {
    if (target === PROMO) onOpenPromo?.();
    else if (target !== undefined) onUnlock?.(target);
  }, [onOpenPromo, onUnlock, target]);
  return {
    unlock,
    promo,
    dialog: ask
      ? {
          upgrade,
          open: target !== undefined,
          onOpenChange: (open: boolean) => {
            if (!open) setTarget(undefined);
          },
          onConfirm: confirm,
        }
      : undefined,
  };
}
