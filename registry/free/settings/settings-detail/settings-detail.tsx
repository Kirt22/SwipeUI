// swipeui:settings-detail@2.0.0
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { ListRow } from '@/components/swipeui/ui/list-row';
import { ListSection } from '@/components/swipeui/ui/list-section';
import type {
  SettingsAdapter,
  SettingsData,
  SettingsMessages,
  SettingsValue,
  SettingsValues,
} from '@/components/swipeui/settings/settings-core';
import {
  isSettingsStandaloneRow,
  SettingsConfirmDialog,
  SettingsRowView,
  SettingsSectionView,
  SettingsStandaloneRow,
  SettingsUpgradeDialog,
  useSettingsUpgrade,
} from '@/components/swipeui/settings/settings-parts';
import {
  SettingsHeaderButton,
  SettingsScreenFrame,
  SettingsThemeButton,
  SETTINGS_HEADER_MESSAGES,
} from '@/components/swipeui/settings/settings-header';
import type { SettingsGlassProps, SettingsHeaderMessages } from '@/components/swipeui/settings/settings-header';
import { useSettingsDetail } from '@/components/swipeui/settings/use-settings-detail';

export type SettingsDetailProps = SettingsGlassProps & {
  /** A `pages` id, or a select row's id to show its choices. */
  page: string;
  /** The schema. @default the provider's data, then the sample */
  data?: SettingsData;
  /** Controlled values by row id. @default the provider's values, then each row's default */
  values?: SettingsValues;
  /** Reports each change with the full set of values. */
  onChange?: (id: string, value: SettingsValue, values: SettingsValues) => void;
  /** Runs destructive rows. @default the provider's adapter, then the mock */
  adapter?: SettingsAdapter;
  /** A navigate row on this page was pressed. */
  onOpenPage?: (page: string) => void;
  /** A list select row on this page was pressed. */
  onOpenSelect?: (id: string) => void;
  /** A link row on this page was pressed. @default opens its `href` */
  onOpenLink?: (id: string, href?: string) => void;
  /** A locked row on this page was pressed: show your upgrade offer. */
  onUnlock?: (id: string) => void;
  /** Ask in the upgrade dialog before locked rows call `onUnlock`. @default true when the schema has `upgrade` */
  upgradeDialog?: boolean;
  /** Go back. Shows a glass Back button at the start of the drawn header. */
  onBack?: () => void;
  /** The Back button's spoken name, usually the previous screen's title. @default 'Back' */
  backLabel?: string;
  /** Go back after picking a choice on a select page. @default false */
  closeOnSelect?: boolean;
  /** A destructive row's action finished. */
  onActionComplete?: (id: string) => void;
  /** A destructive row's action failed. */
  onActionError?: (error: unknown, id: string) => void;
  /** `default` draws the glass header (Header search, without search); `none` sits under a native header. @default 'default' */
  header?: 'default' | 'none';
  /** A glass button at the end of the drawn header that flips the app between Light and Dark. @default true */
  themeButton?: boolean;
  /** Your own content at the end of the drawn header, in place of the theme button. */
  headerTrailing?: ReactNode;
  /** Words on the header's buttons. @default English */
  headerMessages?: Partial<SettingsHeaderMessages>;
  /** Ask in a dialog before destructive rows that define `confirm`. Needs `OverlayProvider`. @default true */
  confirmDestructive?: boolean;
  /** Haptics for switches, choices and actions. @default true */
  haptics?: boolean;
  /** Local motion feel or spring override. @default the app feel */
  motion?: MotionOverride;
  /** Built-in words. @default English */
  messages?: Partial<SettingsMessages>;
  /** Root classes. */
  className?: string;
  /** Root style. */
  style?: StyleProp<ViewStyle>;
  /** Root identifier. Parts append `-back`, `-row-<id>`, `-option-<value>` and `-section-<id>`. */
  testID?: string;
};

function Check() {
  const color = useCSSVariable('--color-primary');
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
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

/**
 * Any settings sub-page from the schema, such as Notifications with a master switch that dims its
 * children, or Appearance with a live theme switch and a text-size slider. Given a select row's
 * id, it lists that row's choices with a check on the current one.
 */
export function SettingsDetail({
  page,
  data,
  values,
  onChange,
  adapter,
  onOpenPage,
  onOpenSelect,
  onOpenLink,
  onUnlock,
  upgradeDialog = true,
  onBack,
  backLabel,
  closeOnSelect = false,
  onActionComplete,
  onActionError,
  header = 'default',
  themeButton = true,
  headerTrailing,
  headerMessages,
  material,
  glassStyle,
  confirmDestructive = true,
  haptics = true,
  motion,
  messages: messageOverrides,
  className,
  style,
  testID,
}: SettingsDetailProps) {
  const insets = useSafeAreaInsets();
  const state = useSettingsDetail({
    page,
    data,
    values,
    onChange,
    adapter,
    messages: messageOverrides,
    confirmDestructive,
    haptics,
    onActionComplete,
    onActionError,
  });
  const { store, messages, select, destructive } = state;
  const upgrade = useSettingsUpgrade({
    upgrade: state.schema.upgrade,
    enabled: upgradeDialog,
    onUnlock,
  });
  const rowTestID = testID ? `${testID}-row` : undefined;

  let body: ReactNode;
  if (state.sections) {
    body = state.sections.map((section) => (
      <SettingsSectionView key={section.id} section={section} testID={testID}>
        {section.rows.map((row) =>
          isSettingsStandaloneRow(row) ? (
            <SettingsStandaloneRow
              key={row.id}
              row={row}
              request={destructive.request}
              perform={destructive.perform}
              complete={destructive.complete}
              disabled={state.disabledOf(row)}
              haptics={haptics}
              testID={rowTestID ? `${rowTestID}-${row.id}` : undefined}
            />
          ) : (
            <SettingsRowView
              key={row.id}
              row={row}
              values={store.values}
              set={store.set}
              disabled={state.disabledOf(row)}
              onOpenPage={onOpenPage}
              onOpenSelect={onOpenSelect}
              onOpenLink={onOpenLink}
              onUnlock={upgrade.unlock}
              onDestructive={destructive.request}
              messages={messages}
              haptics={haptics}
              motion={motion}
              testID={rowTestID}
            />
          ),
        )}
      </SettingsSectionView>
    ));
  } else if (select) {
    const disabled = state.disabledOf(select);
    body = (
      <ListSection testID={testID ? `${testID}-options` : undefined}>
        {select.options.map((option) => {
          const chosen = store.values[select.id] === option.value;
          return (
            <ListRow
              key={option.value}
              title={option.label}
              subtitle={option.description}
              accessibilityLabel={[
                option.label,
                option.description,
                chosen ? messages.selected : '',
              ]
                .filter(Boolean)
                .join(', ')}
              trailing={chosen ? <Check /> : undefined}
              chevron={false}
              disabled={disabled}
              onPress={() => {
                store.set(select.id, option.value);
                if (closeOnSelect) onBack?.();
              }}
              haptics={haptics}
              motion={motion}
              testID={testID ? `${testID}-option-${option.value}` : undefined}
            />
          );
        })}
      </ListSection>
    );
  } else {
    body = null;
  }

  const content = <View className="gap-6 px-4 pt-2">{body}</View>;
  const glass = { material, glassStyle };
  const words = { ...SETTINGS_HEADER_MESSAGES, ...headerMessages };
  const back = onBack ? (
    <SettingsHeaderButton
      {...glass}
      kind="back"
      accessibilityLabel={backLabel ?? words.back}
      onPress={onBack}
      haptics={haptics}
      motion={motion}
      testID={testID ? `${testID}-back` : undefined}
    />
  ) : undefined;
  const trailing =
    headerTrailing ??
    (themeButton ? (
      <SettingsThemeButton
        {...glass}
        haptics={haptics}
        motion={motion}
        messages={headerMessages}
        testID={testID ? `${testID}-theme` : undefined}
      />
    ) : undefined);
  const dialog = (
    <>
      <SettingsConfirmDialog
        pending={destructive.pending}
        onDismiss={destructive.dismiss}
        run={destructive.run}
        messages={messages}
        haptics={haptics}
        motion={motion}
        testID={testID}
      />
      {upgrade.dialog ? (
        <SettingsUpgradeDialog
          {...upgrade.dialog}
          messages={messages}
          haptics={haptics}
          motion={motion}
          testID={testID}
        />
      ) : null}
    </>
  );

  if (header === 'none')
    return (
      <View className={cn('flex-1 bg-background', className)} style={style} testID={testID}>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        >
          {content}
        </ScrollView>
        {dialog}
      </View>
    );

  return (
    <SettingsScreenFrame
      title={state.title}
      leading={back}
      trailing={trailing}
      glass={glass}
      haptics={haptics}
      motion={motion}
      overlay={dialog}
      className={className}
      style={style}
      testID={testID}
    >
      {content}
    </SettingsScreenFrame>
  );
}
