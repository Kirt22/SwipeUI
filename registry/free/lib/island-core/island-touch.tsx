// swipeui:island-core@1.0.0
import { useRef } from 'react';
import type { ComponentRef, Ref } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import type { GestureResponderEvent, ViewProps } from 'react-native';
import { BaseButton } from 'react-native-gesture-handler';

export type IslandTouchProps = Omit<
  ViewProps,
  | 'children'
  | 'onAccessibilityTap'
  | 'onTouchStart'
  | 'onTouchMove'
  | 'onTouchEnd'
  | 'onTouchCancel'
> & {
  ref?: Ref<ComponentRef<typeof View>>;
  /** A finger came down here. */
  onPressIn?: (event?: GestureResponderEvent) => void;
  /** It has left again, or something else has taken it. */
  onPressOut?: () => void;
  /** It was lifted here. The event says where. A screen reader's press comes without one. */
  onPress: (event?: GestureResponderEvent) => void;
};

/**
 * A place to press on the island, or round it. On iOS it is a control of the system's own, by way of
 * Gesture Handler: iOS 27 takes a tap this near to the top edge for one on the status bar, and scrolls
 * the page to its top, unless a control lies under the finger. React Native's `Pressable` isn't one.
 */
export function IslandTouch(props: IslandTouchProps) {
  return Platform.OS === 'ios' ? <Control {...props} /> : <Pressable {...props} />;
}

/**
 * The control only tells whether a finger was lifted inside, and where that was comes from React Native.
 * What a screen reader finds is the view round it, because a control has no actions of its own.
 */
function Control({ onPressIn, onPressOut, onPress, ...view }: IslandTouchProps) {
  const last = useRef<GestureResponderEvent>(undefined);
  const { testID } = view;
  return (
    <View
      {...view}
      // VoiceOver would press in the middle, and iOS keeps the touches there to itself.
      onAccessibilityTap={() => onPress()}
      onTouchStart={(event) => {
        last.current = event;
        onPressIn?.(event);
      }}
      onTouchMove={(event) => {
        last.current = event;
      }}
      onTouchEnd={(event) => {
        last.current = event;
        onPressOut?.();
      }}
      onTouchCancel={() => onPressOut?.()}
    >
      <BaseButton
        accessible={false}
        exclusive={false}
        onActiveStateChange={(on) => {
          if (!on) onPressOut?.();
        }}
        onPress={(inside) => {
          if (inside) onPress(last.current);
        }}
        style={StyleSheet.absoluteFill}
        testID={testID && `${testID}-touch`}
      />
    </View>
  );
}

/**
 * Takes every touch that falls between the controls of an open panel, and does nothing with it. It lies
 * behind the panel's content, and is there for the reason above. Android has no such rule.
 */
export function IslandCatch() {
  if (Platform.OS !== 'ios') return null;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      <BaseButton accessible={false} exclusive={false} style={StyleSheet.absoluteFill} />
    </View>
  );
}
