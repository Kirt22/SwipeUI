// swipeui:modal-presets@1.2.1
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OverlayScope } from '@/components/swipeui/lib/overlay-host';
import { Text } from '@/components/swipeui/ui/text';

export type NativeModalContentProps = {
  /** Visible and spoken name of the route. */
  title?: string;
  /** Optional leading action, such as Cancel. */
  leadingAction?: ReactNode;
  /** Optional trailing action, such as Done. */
  trailingAction?: ReactNode;
  /** Form or other screen content. */
  children: ReactNode;
  /** Root test identifier. */
  testID?: string;
};

/** A safe-area-aware body for a native-stack modal with a local overlay scope. */
export function NativeModalContent({
  title,
  leadingAction,
  trailingAction,
  children,
  testID,
}: NativeModalContentProps) {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-background" testID={testID}>
      <OverlayScope>
        {leadingAction || trailingAction ? (
          <View
            className="min-h-14 shrink-0 flex-row items-center justify-between gap-2 px-4"
            style={{ paddingTop: insets.top }}
          >
            <View>{leadingAction}</View>
            <View>{trailingAction}</View>
          </View>
        ) : null}
        <ScrollView showsVerticalScrollIndicator={false}
          className="flex-1"
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={{
            paddingTop: leadingAction || trailingAction ? 12 : insets.top + 16,
            paddingHorizontal: Math.max(insets.left, insets.right) + 20,
            paddingBottom: insets.bottom + 24,
            gap: 16,
          }}
        >
          {title ? (
            <Text accessibilityRole="header" variant="large-title" className="font-semibold">
              {title}
            </Text>
          ) : null}
          {children}
        </ScrollView>
      </OverlayScope>
    </View>
  );
}
