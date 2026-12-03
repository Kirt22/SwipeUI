// swipeui:settings-grouped@2.0.0
import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { Avatar } from '@/components/swipeui/ui/avatar';
import { ListRow } from '@/components/swipeui/ui/list-row';
import { ListSection } from '@/components/swipeui/ui/list-section';
import { SearchField } from '@/components/swipeui/ui/search-field';
import { Text } from '@/components/swipeui/ui/text';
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
  SettingsPromoCard,
  SettingsRowView,
  SettingsSectionView,
  SettingsStandaloneRow,
  SettingsUpgradeDialog,
  useSettingsUpgrade,
} from '@/components/swipeui/settings/settings-parts';
import {
  SettingsHeaderButton,
  SettingsScreenFrame,
  SETTINGS_HEADER_MESSAGES,
} from '@/components/swipeui/settings/settings-header';
import type { SettingsGlassProps, SettingsHeaderMessages } from '@/components/swipeui/settings/settings-header';
import { useSettingsGrouped } from '@/components/swipeui/settings/use-settings-grouped';

export type SettingsGroupedProps = SettingsGlassProps & {
  /** The schema: profile, sections and sub-pages. @default the provider's data, then the sample */
  data?: SettingsData;
  /** Controlled values by row id. @default the provider's values, then each row's default */
  values?: SettingsValues;
  /** Reports each change with the full set of values. */
  onChange?: (id: string, value: SettingsValue, values: SettingsValues) => void;
  /** Runs destructive rows such as Sign out. @default the provider's adapter, then the mock */
  adapter?: SettingsAdapter;
  /** A navigate row was pressed. Push the page (a `pages` id, or a screen you own such as `account`). */
  onOpenPage?: (page: string) => void;
  /** A list select row was pressed. Push Settings Detail with this row id as its `page`. */
  onOpenSelect?: (id: string) => void;
  /** The profile row was pressed. @default opens the `account` page through `onOpenPage` */
  onOpenProfile?: () => void;
  /** A link row was pressed, such as Privacy Policy. @default opens its `href` */
  onOpenLink?: (id: string, href?: string) => void;
  /** A locked row was pressed: show your upgrade offer. */
  onUnlock?: (id: string) => void;
  /** The promo card was pressed, such as to open your plans. */
  onOpenPromo?: () => void;
  /** The schema's promo card at the top. @default true when the schema has one */
  showPromo?: boolean;
  /**
   * Ask in the upgrade dialog (a gradient crown and the schema's `upgrade` words) before locked rows
   * and the promo card call `onUnlock` and `onOpenPromo`. @default true when the schema has `upgrade`
   */
  upgradeDialog?: boolean;
  /** A destructive row's action finished, such as signing out. */
  onActionComplete?: (id: string) => void;
  /** A destructive row's action failed. */
  onActionError?: (error: unknown, id: string) => void;
  /** The screen's title. @default the schema's title, then 'Settings' */
  title?: string;
  /**
   * `default` draws the glass header (Header search): a centred title, Back or Close at the start
   * and the search button at the end. `none` sits under a native header. @default 'default'
   */
  header?: 'default' | 'none';
  /** Go back. Shows a glass Back button at the start of the header. */
  onBack?: () => void;
  /** Close the screen, such as a settings page sheet. Shows a glass Close button in place of Back. */
  onClose?: () => void;
  /** Your own content at the start of the drawn header, in place of Back or Close. */
  headerLeading?: ReactNode;
  /** Your own content at the end of the drawn header. Shown only with `search={false}`. */
  headerTrailing?: ReactNode;
  /**
   * Search every row on every page and highlight matches: the header's glass search button
   * stretches into the field (with `header="none"`, a field above the list). @default true
   */
  search?: boolean;
  /** Words on the header's Back and Close buttons. @default English */
  headerMessages?: Partial<SettingsHeaderMessages>;
  /** The profile row at the top. @default true when the schema has a profile */
  showProfile?: boolean;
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
  /** Root identifier. Parts append `-search`, `-profile`, `-row-<id>` and `-section-<id>`. */
  testID?: string;
};

/**
 * The main settings screen: a profile row, search across every page, and grouped switches,
 * choices, links and badges from one schema, with sign-out behind a dialog.
 */
export function SettingsGrouped({
  data,
  values,
  onChange,
  adapter,
  onOpenPage,
  onOpenSelect,
  onOpenProfile,
  onOpenLink,
  onUnlock,
  onOpenPromo,
  showPromo = true,
  upgradeDialog = true,
  onActionComplete,
  onActionError,
  title,
  header = 'default',
  onBack,
  onClose,
  headerLeading,
  headerTrailing,
  search = true,
  headerMessages,
  material,
  glassStyle,
  showProfile = true,
  confirmDestructive = true,
  haptics = true,
  motion,
  messages: messageOverrides,
  className,
  style,
  testID,
}: SettingsGroupedProps) {
  const insets = useSafeAreaInsets();
  const state = useSettingsGrouped({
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
  const { schema, store, messages, destructive } = state;
  const rowTestID = testID ? `${testID}-row` : undefined;
  const openProfile = onOpenProfile ?? (onOpenPage ? () => onOpenPage('account') : undefined);
  const profile = showProfile ? schema.profile : undefined;
  const promo = showPromo ? schema.promo : undefined;
  const upgrade = useSettingsUpgrade({
    upgrade: schema.upgrade,
    enabled: upgradeDialog,
    onUnlock,
    onOpenPromo,
  });
  const heading = title ?? schema.title ?? 'Settings';

  const rowProps = {
    values: store.values,
    set: store.set,
    onOpenPage,
    onOpenSelect,
    onDestructive: destructive.request,
    onOpenLink,
    onUnlock: upgrade.unlock,
    messages,
    haptics,
    motion,
    testID: rowTestID,
  };

  const body = (
    <View className="gap-6 px-4 pt-2">
      {search && header === 'none' ? (
        <SearchField
          placeholder={messages.search}
          accessibilityLabel={messages.search}
          returnKeyType="search"
          value={state.query}
          onValueChange={state.setQuery}
          haptics={haptics}
          motion={motion}
          testID={testID ? `${testID}-search` : undefined}
        />
      ) : null}
      {state.searching ? (
        state.groups.length ? (
          state.groups.map((group) => (
            <SettingsSectionView
              key={group.page}
              section={{ id: `results-${group.page}`, title: group.title }}
              testID={testID}
            >
              {group.results.map(({ row }) => (
                <SettingsRowView
                  key={row.id}
                  row={row}
                  disabled={state.disabledOf(row)}
                  query={state.query}
                  {...rowProps}
                />
              ))}
            </SettingsSectionView>
          ))
        ) : (
          <Text className="py-6 text-center text-muted-foreground">
            {messages.noResults(state.query.trim())}
          </Text>
        )
      ) : (
        <Fragment>
          {promo ? (
            <SettingsPromoCard
              promo={promo}
              onPress={onOpenPromo || upgrade.dialog ? upgrade.promo : undefined}
              haptics={haptics}
              motion={motion}
              testID={testID ? `${testID}-promo` : undefined}
            />
          ) : null}
          {profile ? (
            <ListSection testID={testID ? `${testID}-profile` : undefined}>
              <ListRow
                title={profile.name}
                subtitle={profile.detail}
                leading={<Avatar name={profile.name} source={profile.avatar} size="lg" />}
                onPress={openProfile}
                haptics={haptics}
                motion={motion}
                testID={testID ? `${testID}-profile-row` : undefined}
              />
            </ListSection>
          ) : null}
          {schema.sections.map((section) => (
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
                    disabled={state.disabledOf(row)}
                    {...rowProps}
                  />
                ),
              )}
            </SettingsSectionView>
          ))}
          {schema.caption ? (
            <Text
              variant="footnote"
              className="-mt-2 text-center text-muted-foreground"
              testID={testID ? `${testID}-caption` : undefined}
            >
              {schema.caption}
            </Text>
          ) : null}
        </Fragment>
      )}
    </View>
  );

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
  const scrollProps = {
    keyboardShouldPersistTaps: 'handled' as const,
    keyboardDismissMode: 'on-drag' as const,
    showsVerticalScrollIndicator: false,
  };

  if (header === 'none')
    return (
      <View className={cn('flex-1 bg-background', className)} style={style} testID={testID}>
        <ScrollView
          {...scrollProps}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        >
          {body}
        </ScrollView>
        {dialog}
      </View>
    );

  const words = { ...SETTINGS_HEADER_MESSAGES, ...headerMessages };
  const glass = { material, glassStyle };
  const leading =
    headerLeading ??
    (onClose ? (
      <SettingsHeaderButton
        {...glass}
        kind="close"
        accessibilityLabel={words.close}
        onPress={onClose}
        haptics={haptics}
        motion={motion}
        testID={testID ? `${testID}-close` : undefined}
      />
    ) : onBack ? (
      <SettingsHeaderButton
        {...glass}
        kind="back"
        accessibilityLabel={words.back}
        onPress={onBack}
        haptics={haptics}
        motion={motion}
        testID={testID ? `${testID}-back` : undefined}
      />
    ) : undefined);

  return (
    <SettingsScreenFrame
      title={heading}
      leading={leading}
      trailing={headerTrailing}
      search={
        search
          ? { value: state.query, onValueChange: state.setQuery, label: messages.search }
          : undefined
      }
      glass={glass}
      haptics={haptics}
      motion={motion}
      scrollViewProps={scrollProps}
      overlay={dialog}
      className={className}
      style={style}
      testID={testID}
    >
      {body}
    </SettingsScreenFrame>
  );
}
