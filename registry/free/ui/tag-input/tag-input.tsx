// swipeui:tag-input@2.1.0
import { forwardRef, useState } from 'react';
import Svg, { Path } from 'react-native-svg';
import { View } from 'react-native';
import { TextField } from '@/components/swipeui/ui/text-field';
import type { TextFieldProps, TextFieldRef } from '@/components/swipeui/ui/text-field';
import { FieldAction, useField } from '@/components/swipeui/ui/field';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LayoutAnimationConfig,
} from 'react-native-reanimated';
import { useMotion } from '@/components/swipeui/lib/motion';
import { cn } from '@/components/swipeui/lib/cn';
import { Text } from '@/components/swipeui/ui/text';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';

export type TagInputProps = Omit<
  TextFieldProps,
  'value' | 'defaultValue' | 'onValueChange' | 'onChangeText'
> & {
  /** Controlled unique tag values. */
  value?: readonly string[];
  /** Initial tag values. @default [] */
  defaultValue?: readonly string[];
  /** Reports accepted insertions/removals. */
  onValueChange?: (value: readonly string[]) => void;
  /** Animate pill insertion and removal; Reduce Motion uses a fade. @default true */
  animateTags?: boolean;
  /** Translate each pill removal action. @default tag => `Remove ${tag}` */
  removeLabel?: (tag: string) => string;
  /** Maximum number of tags. @default Infinity */
  maxTags?: number;
};
/** Return or comma commits a trimmed unique tag; every chip has a named remove action. */
export const TagInput = forwardRef<TextFieldRef, TagInputProps>(function TagInput(
  {
    value,
    defaultValue = [],
    onValueChange,
    maxTags = Infinity,
    animateTags = true,
    removeLabel = (tag) => `Remove ${tag}`,
    className,
    style,
    ...props
  },
  ref,
) {
  const [tags, setTags] = useControllableState<readonly string[]>({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const [draft, setDraft] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | undefined>(undefined);
  const field = useField();
  const animation = useMotion('list', props.motion);
  const disabled = Boolean(props.disabled || field?.disabled || props.editable === false);
  function add(raw: string) {
    if (disabled) return;
    const additions = raw
      .split(/[,\n]/)
      .map((tag) => tag.trim())
      .filter(Boolean);
    const next = [...new Set([...tags, ...additions])].slice(0, Math.max(0, maxTags));
    if (next.length !== tags.length || next.some((tag, index) => tag !== tags[index]))
      setTags(next);
    setDraft('');
    setSelectedTag(undefined);
  }
  return (
    <View className={className} style={style}>
      <TextField
        {...props}
        ref={ref}
        controlClassName={cn('flex-wrap gap-1 py-1', props.controlClassName)}
        prefix={
          <>
            <LayoutAnimationConfig skipEntering skipExiting>
              {tags.map((tag) => (
                <Animated.View
                  key={tag}
                  entering={
                    animateTags
                      ? (animation.reduced ? FadeIn : FadeInDown).duration(animation.fade.duration)
                      : undefined
                  }
                  exiting={animateTags ? FadeOut.duration(animation.exit.duration) : undefined}
                  className={cn(
                    'min-h-8 max-w-full flex-row items-center gap-1 rounded-full ps-2 pe-1',
                    selectedTag === tag ? 'bg-primary/20' : 'bg-primary/10',
                  )}
                  accessibilityState={{ selected: selectedTag === tag }}
                  testID={props.testID ? `${props.testID}-tag` : undefined}
                >
                  <Text className="shrink text-footnote text-primary">{tag}</Text>
                  <FieldAction
                    accessibilityLabel={removeLabel(tag)}
                    disabled={disabled}
                    motion={props.motion}
                    haptics={props.haptics !== false}
                    className="me-0 min-w-6"
                    hitSlop={{ top: 6, bottom: 6, left: 10, right: 10 }}
                    icon={({ color, size }) => (
                      <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
                        <Path
                          d="M7 7L17 17M17 7L7 17"
                          stroke={color}
                          strokeWidth={2}
                          strokeLinecap="round"
                        />
                      </Svg>
                    )}
                    onPress={() => setTags(tags.filter((item) => item !== tag))}
                  />
                </Animated.View>
              ))}
            </LayoutAnimationConfig>
            {props.prefix}
          </>
        }
        disabled={disabled}
        value={draft}
        submitBehavior="submit"
        onValueChange={(text) => {
          setSelectedTag(undefined);
          if (/[,\n]/.test(text)) add(text);
          else setDraft(text);
        }}
        onSubmitEditing={(event) => {
          add(draft);
          props.onSubmitEditing?.(event);
        }}
        onKeyPress={(event) => {
          if (event.nativeEvent.key === 'Backspace' && !draft && !disabled) {
            const last = tags.at(-1);
            if (last && selectedTag === last) {
              setTags(tags.slice(0, -1));
              setSelectedTag(undefined);
            } else setSelectedTag(last);
          }
          props.onKeyPress?.(event);
        }}
      />
    </View>
  );
});
