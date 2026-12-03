// swipeui:settings-account@2.0.0
import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { Sheet } from '@/components/swipeui/sheet/sheet';
import { Avatar } from '@/components/swipeui/ui/avatar';
import { Badge } from '@/components/swipeui/ui/badge';
import { FormScrollView } from '@/components/swipeui/ui/form';
import { HoldToConfirm } from '@/components/swipeui/ui/hold-to-confirm';
import { InlineEdit } from '@/components/swipeui/ui/inline-edit';
import { ListRow } from '@/components/swipeui/ui/list-row';
import { ListSection } from '@/components/swipeui/ui/list-section';
import { Text } from '@/components/swipeui/ui/text';
import { UsageMeter } from '@/components/swipeui/ui/usage-meter';
import type {
  SettingsAdapter,
  SettingsData,
  SettingsProfileDraft,
} from '@/components/swipeui/settings/settings-core';
import { SettingsIconTile } from '@/components/swipeui/settings/settings-parts';
import {
  SettingsHeaderButton,
  SettingsScreenFrame,
  SettingsThemeButton,
} from '@/components/swipeui/settings/settings-header';
import type { SettingsGlassProps, SettingsHeaderMessages } from '@/components/swipeui/settings/settings-header';
import { useSettingsAccount } from '@/components/swipeui/settings/use-settings-account';

/** Words the account screen uses. Replace them to translate. */
export type SettingsAccountMessages = {
  title: string;
  back: string;
  name: string;
  email: string;
  /** Shown under the email field when a save fails or the address is not an email. */
  emailFailed: string;
  /** Shown under the name field when a save fails or it is empty. */
  nameFailed: string;
  subscription: string;
  /** A heading over the delete section; empty leaves it untitled, since its row says "Delete account". */
  dangerZone: string;
  deleteAccount: string;
  deleteTitle: string;
  deleteIntro: string;
  holdToDelete: string;
  deleting: string;
  deleted: string;
  retry: string;
};

export const SETTINGS_ACCOUNT_MESSAGES: SettingsAccountMessages = {
  title: 'Manage account',
  back: 'Settings',
  name: 'Name',
  email: 'Email',
  emailFailed: 'Enter an email address, then save again.',
  nameFailed: 'Enter a name, then save again.',
  subscription: 'Subscription',
  dangerZone: '',
  deleteAccount: 'Delete account',
  deleteTitle: 'Delete your account?',
  deleteIntro: 'This can’t be undone. It removes:',
  holdToDelete: 'Hold to delete account',
  deleting: 'Deleting',
  deleted: 'Account deleted',
  retry: 'Hold to retry',
};

export type SettingsAccountProps = SettingsGlassProps & {
  /** The schema; this screen reads its `account`. @default the provider's data, then the sample */
  data?: SettingsData;
  /** Saves the profile and deletes the account. @default the provider's adapter, then the mock */
  adapter?: SettingsAdapter;
  /** Go back. Shows a glass Back button at the start of the drawn header. */
  onBack?: () => void;
  /** A field was saved; receives the whole profile. */
  onSaved?: (profile: SettingsProfileDraft) => void;
  /** The account was deleted. Sign the person out and leave the screen here. */
  onDeleted?: () => void;
  /** The subscription row was pressed. Without it the row is plain. */
  onManageSubscription?: () => void;
  /** The subscription section with its usage meter. @default true when the account has one */
  showSubscription?: boolean;
  /** The delete-account row and its sheet. @default true */
  allowDelete?: boolean;
  /** How long to hold before the account is deleted, in milliseconds. @default 1500 */
  deleteHoldDuration?: number;
  /** `default` draws the glass header (Header search, without search); `none` sits under a native header. @default 'default' */
  header?: 'default' | 'none';
  /** A glass button at the end of the drawn header that flips the app between Light and Dark. @default true */
  themeButton?: boolean;
  /** Your own content at the end of the drawn header, in place of the theme button. */
  headerTrailing?: ReactNode;
  /** Words on the header's theme button. @default English */
  headerMessages?: Partial<SettingsHeaderMessages>;
  /** Haptics for saving and the hold. @default true */
  haptics?: boolean;
  /** Local motion feel or spring override. @default the app feel */
  motion?: MotionOverride;
  /** Built-in words. @default English */
  messages?: Partial<SettingsAccountMessages>;
  /** Root classes. */
  className?: string;
  /** Root style. */
  style?: StyleProp<ViewStyle>;
  /** Root identifier. Parts append `-name`, `-email`, `-subscription`, `-delete-row`, `-delete-sheet` and `-hold`. */
  testID?: string;
};

/**
 * Manage account: the photo and name, Name and Email that edit in place (the field turns into a
 * check and a cross while editing, and the check saves), the subscription and its usage, and Delete
 * account, which opens a detached sheet sized to its content that ends in a hold to confirm.
 */
export function SettingsAccount({
  data,
  adapter,
  onBack,
  onSaved,
  onDeleted,
  onManageSubscription,
  showSubscription = true,
  allowDelete = true,
  deleteHoldDuration = 1500,
  header = 'default',
  themeButton = true,
  headerTrailing,
  headerMessages,
  material,
  glassStyle,
  haptics = true,
  motion: motionOverride,
  messages: overrides,
  className,
  style,
  testID,
}: SettingsAccountProps) {
  const insets = useSafeAreaInsets();
  const messages = { ...SETTINGS_ACCOUNT_MESSAGES, ...overrides };
  const state = useSettingsAccount({ data, adapter, haptics, onSaved, onDeleted });
  const { account, saved } = state;
  const part = (name: string) => (testID ? `${testID}-${name}` : undefined);
  const subscription = showSubscription ? account.subscription : undefined;

  const body = (
    <View className="gap-6 px-4 pt-2">
      <View className="items-center gap-2 py-2">
        <Avatar name={saved.name} source={account.avatar} size="lg" className="size-24" />
        <View className="items-center gap-0.5">
          <Text variant="title-3" className="text-center font-semibold">
            {saved.name}
          </Text>
          <Text variant="subheadline" className="text-center text-muted-foreground">
            {saved.email}
          </Text>
        </View>
      </View>

      <View className="gap-4">
        <InlineEdit
          label={messages.name}
          value={saved.name}
          onSave={(value) => state.saveField('name', value)}
          autoComplete="name"
          textContentType="name"
          messages={{ saveFailed: messages.nameFailed }}
          haptics={haptics}
          testID={part('name')}
        />
        <InlineEdit
          label={messages.email}
          value={saved.email}
          onSave={(value) => state.saveField('email', value)}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          messages={{ saveFailed: messages.emailFailed }}
          haptics={haptics}
          testID={part('email')}
        />
      </View>

      {subscription ? (
        <ListSection title={messages.subscription} testID={part('subscription')}>
          <ListRow
            title={subscription.plan}
            subtitle={subscription.detail}
            leading={<SettingsIconTile icon="card" tint="--color-chart-2" />}
            trailing={
              subscription.status ? (
                <Badge variant="success" soft>
                  {subscription.status}
                </Badge>
              ) : undefined
            }
            accessibilityLabel={[subscription.plan, subscription.status, subscription.detail]
              .filter(Boolean)
              .join(', ')}
            onPress={onManageSubscription}
            haptics={haptics}
            motion={motionOverride}
          />
          {subscription.usage ? (
            <View className="px-4 pb-3">
              <UsageMeter
                label={subscription.usage.label}
                limit={subscription.usage.limit}
                unit={subscription.usage.unit}
                segments={subscription.usage.segments}
                appearance="transparent"
              />
            </View>
          ) : null}
        </ListSection>
      ) : null}

      {allowDelete ? (
        <ListSection title={messages.dangerZone || undefined} testID={part('delete')}>
          <ListRow
            title={messages.deleteAccount}
            titleContent={
              <Text className="font-semibold text-destructive">{messages.deleteAccount}</Text>
            }
            leading={<SettingsIconTile icon="trash" tint="--color-destructive" />}
            chevron={false}
            onPress={() => state.setDeleteOpen(true)}
            haptics={haptics}
            motion={motionOverride}
            testID={part('delete-row')}
          />
        </ListSection>
      ) : null}
    </View>
  );

  // Sized to its content and centred; swipe it away to keep the account: no close or keep button.
  const deleteSheet = allowDelete ? (
    <Sheet
      presentation="detached"
      fitContent
      open={state.deleteOpen}
      onOpenChange={state.setDeleteOpen}
      label={messages.deleteTitle}
      motion={motionOverride}
      testID={part('delete-sheet')}
    >
      <View className="items-center justify-center gap-5 px-6 py-8">
        <View className="items-center gap-2">
          <SettingsIconTile icon="trash" tint="--color-destructive" />
          <Text variant="title-3" accessibilityRole="header" className="text-center font-semibold">
            {messages.deleteTitle}
          </Text>
          <Text className="text-center text-muted-foreground">{messages.deleteIntro}</Text>
        </View>
        <View className="items-center gap-1.5">
          {(account.deletes ?? []).map((line) => (
            <Text key={line} className="text-center">
              {line}
            </Text>
          ))}
        </View>
        <HoldToConfirm
          label={messages.holdToDelete}
          pendingLabel={messages.deleting}
          confirmedLabel={messages.deleted}
          failureLabel={messages.retry}
          tone="destructive"
          holdDuration={deleteHoldDuration}
          onConfirm={state.deleteAccount}
          className="self-stretch"
          testID={part('hold')}
        />
      </View>
    </Sheet>
  ) : null;

  const glass = { material, glassStyle };
  const back = onBack ? (
    <SettingsHeaderButton
      {...glass}
      kind="back"
      accessibilityLabel={messages.back}
      onPress={onBack}
      haptics={haptics}
      motion={motionOverride}
      testID={part('back')}
    />
  ) : undefined;
  const trailing =
    headerTrailing ??
    (themeButton ? (
      <SettingsThemeButton
        {...glass}
        haptics={haptics}
        motion={motionOverride}
        messages={headerMessages}
        testID={part('theme')}
      />
    ) : undefined);

  // Fields stay above the keyboard: FormScrollView needs FormProvider near the app root.
  if (header === 'none')
    return (
      <View className={cn('flex-1 bg-background', className)} style={style} testID={testID}>
        <FormScrollView
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bottomOffset={24}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          testID={part('scroll')}
        >
          {body}
        </FormScrollView>
        {deleteSheet}
      </View>
    );

  return (
    <SettingsScreenFrame
      title={messages.title}
      leading={back}
      trailing={trailing}
      glass={glass}
      haptics={haptics}
      motion={motionOverride}
      className={className}
      style={style}
      overlay={deleteSheet}
      renderScroll={({ onScroll, contentContainerStyle, children }) => (
        <FormScrollView
          contentInsetAdjustmentBehavior="never"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bottomOffset={24}
          scrollEventThrottle={16}
          onScroll={(event) => onScroll(event.nativeEvent.contentOffset.y)}
          contentContainerStyle={contentContainerStyle}
          testID={part('scroll')}
        >
          {children}
        </FormScrollView>
      )}
    >
      {body}
    </SettingsScreenFrame>
  );
}
