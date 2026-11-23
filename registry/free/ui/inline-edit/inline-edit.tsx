// swipeui:inline-edit@2.1.0
import { forwardRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { TextField } from '@/components/swipeui/ui/text-field';
import type { TextFieldProps, TextFieldRef } from '@/components/swipeui/ui/text-field';
import { Field, FieldGlyph, FieldSurface, useField, useFieldProgress } from '@/components/swipeui/ui/field';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { IconButton } from '@/components/swipeui/ui/icon-button';
import { Text } from '@/components/swipeui/ui/text';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useAsyncAction } from '@/components/swipeui/hooks/use-async-action';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { useMotion } from '@/components/swipeui/lib/motion';
import { cn } from '@/components/swipeui/lib/cn';

/** Two 44pt circles and the gaps around them: the room the actions take while editing. */
const ACTIONS_WIDTH = 44 * 2 + 8 + 8;

/** Built-in strings, so the editor can be translated. */
export type InlineEditMessages = {
  /** The save button's name. */
  save: string;
  /** The cancel button's name. */
  cancel: string;
  /** The read state's name; receives the label and the shown text. */
  edit: (label: string, value: string) => string;
  /** Shown when `onSave` throws or rejects. */
  saveFailed: string;
};

export const INLINE_EDIT_MESSAGES: InlineEditMessages = {
  save: 'Save',
  cancel: 'Cancel',
  edit: (label, value) => `Edit ${label}: ${value}`,
  saveFailed: "Couldn't save. Try again.",
};

export type InlineEditProps = Omit<
  TextFieldProps,
  'value' | 'defaultValue' | 'onValueChange' | 'onChangeText'
> & {
  /** Controlled saved text. */
  value?: string;
  /** Initial saved text. @default '' */
  defaultValue?: string;
  /** Reports only a saved edit; Cancel leaves the saved value alone. */
  onValueChange?: (value: string) => void;
  /** Saves the edit. May return a promise: the check spins until it settles, and a rejection keeps you editing with an error. */
  onSave?: (value: string) => void | Promise<void>;
  /** Called after a save succeeds, even when the value is unchanged. */
  onSaveComplete?: (value: string) => void;
  /** Called after the user discards the current draft. */
  onCancelEdit?: () => void;
  /** The least time the check spins, so a fast save still reads as saving (content timing). @default 450 */
  minSavingTime?: number;
  /** Read-state label when empty. @default 'Add a value' */
  emptyLabel?: string;
  /** Built-in strings. @default INLINE_EDIT_MESSAGES (English) */
  messages?: Partial<InlineEditMessages>;
};

/**
 * Text that edits in place. It sits in a filled field; tapping it focuses the field and slides
 * in a round check and cross. The check spins while saving, then both slide away.
 */
export const InlineEdit = forwardRef<TextFieldRef, InlineEditProps>(function InlineEdit(
  {
    value,
    defaultValue = '',
    onValueChange,
    onSave,
    onCancelEdit,
    onSaveComplete,
    minSavingTime = 450,
    emptyLabel = 'Add a value',
    messages: messagesProp,
    className,
    style,
    label,
    helper,
    error,
    required,
    ...props
  },
  ref,
) {
  const messages = { ...INLINE_EDIT_MESSAGES, ...messagesProp };
  const [saved, setSaved] = useControllableState({ value, defaultValue, onChange: onValueChange });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const field = useField();
  const feedback = useHaptics(props.haptics !== false);
  const disabled = Boolean(props.disabled || field?.disabled || props.editable === false);
  const action = useAsyncAction(
    async (next: string) => {
      await onSave?.(next);
      return next;
    },
    {
      minPending: minSavingTime,
      onSuccess: (next) => {
        setSaved(next);
        setEditing(false);
        feedback.notification('success');
        onSaveComplete?.(next);
      },
      onError: () => feedback.notification('error'),
    },
  );
  const saving = action.status === 'pending';
  const failed = action.status === 'error';
  const save = () => {
    if (disabled || saving) return;
    void action.run(draft);
  };
  const cancel = () => {
    if (saving) return;
    action.reset();
    setEditing(false);
    onCancelEdit?.();
  };
  const name = label ?? field?.label ?? 'value';
  const part = (suffix: string) => (props.testID ? `${props.testID}-${suffix}` : undefined);
  const content = (
    <View className="flex-row items-center">
      <View className="min-w-0 flex-1">
        {editing ? (
          <TextField
            {...props}
            ref={ref}
            disabled={disabled}
            editable={!saving && props.editable !== false}
            autoFocus
            value={draft}
            onValueChange={(next) => {
              setDraft(next);
              if (failed) action.reset();
            }}
            onSubmitEditing={(event) => {
              props.onSubmitEditing?.(event);
              if (!event.isDefaultPrevented?.()) save();
            }}
            onKeyPress={(event) => {
              if (event.nativeEvent.key === 'Escape') cancel();
              props.onKeyPress?.(event);
            }}
          />
        ) : (
          <Pressable
            disabled={disabled}
            motion={props.motion}
            haptics={props.haptics !== false}
            testID={props.testID}
            accessibilityLabel={messages.edit(name, saved || emptyLabel)}
            className="min-h-0 rounded-control"
            onPress={() => {
              setDraft(saved);
              action.reset();
              setEditing(true);
            }}
          >
            <FieldSurface
              disabled={disabled}
              motion={props.motion}
              className={props.controlClassName}
            >
              <Text
                numberOfLines={1}
                className={cn(
                  'min-w-0 flex-1 text-body',
                  saved ? 'text-foreground' : 'text-muted-foreground',
                  props.inputClassName,
                )}
              >
                {saved || emptyLabel}
              </Text>
            </FieldSurface>
          </Pressable>
        )}
      </View>
      <EditActions
        shown={editing}
        saving={saving}
        disabled={disabled}
        messages={messages}
        motion={props.motion}
        haptics={props.haptics !== false}
        onSave={save}
        onCancel={cancel}
        saveTestID={part('save')}
        cancelTestID={part('cancel')}
      />
    </View>
  );
  const shownError = error ?? (failed ? messages.saveFailed : undefined);
  return label !== undefined || !field ? (
    <Field
      label={label ?? 'Value'}
      labelPlacement={props.labelPlacement}
      helper={helper}
      error={shownError}
      required={required}
      disabled={disabled}
      className={className}
      style={style}
    >
      {content}
    </Field>
  ) : (
    <View className={className} style={style}>
      {content}
    </View>
  );
});

/**
 * The round check and cross. Their slot grows from nothing beside the field as editing starts,
 * and each circle scales up from the field's edge; leaving editing plays it backwards.
 */
function EditActions({
  shown,
  saving,
  disabled,
  messages,
  motion,
  haptics,
  onSave,
  onCancel,
  saveTestID,
  cancelTestID,
}: {
  shown: boolean;
  saving: boolean;
  disabled: boolean;
  messages: InlineEditMessages;
  motion: InlineEditProps['motion'];
  haptics: boolean;
  onSave: () => void;
  onCancel: () => void;
  saveTestID?: string;
  cancelTestID?: string;
}) {
  const reduced = useMotion('morph', motion).reduced;
  const progress = useFieldProgress(shown ? 1 : 0, 'morph', motion);
  const slot = useAnimatedStyle(() => ({
    width: Math.max(0, progress.get()) * ACTIONS_WIDTH,
    opacity: Math.min(1, Math.max(0, progress.get())),
  }));
  const circle = useAnimatedStyle(() => ({
    transform: [{ scale: reduced ? 1 : 0.5 + 0.5 * Math.min(1, Math.max(0, progress.get())) }],
  }));
  return (
    <Animated.View
      className="flex-row items-center justify-end overflow-hidden"
      style={slot}
      pointerEvents={shown ? 'box-none' : 'none'}
      accessibilityElementsHidden={!shown}
      importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
    >
      <Animated.View className="flex-row items-center gap-2 ps-2" style={circle}>
        <IconButton
          accessibilityLabel={messages.save}
          variant="solid"
          tone="primary"
          loading={saving}
          disabled={disabled}
          motion={motion}
          haptics={haptics}
          icon={({ color, size }) => <FieldGlyph name="check" color={color} size={size} />}
          testID={saveTestID}
          onPress={onSave}
        />
        <IconButton
          accessibilityLabel={messages.cancel}
          variant="tinted"
          tone="neutral"
          disabled={saving}
          motion={motion}
          haptics={haptics}
          icon={({ color, size }) => <CrossGlyph color={color} size={size} />}
          testID={cancelTestID}
          onPress={onCancel}
        />
      </Animated.View>
    </Animated.View>
  );
}

/** A plain cross: two rounded bars, matching the weight of the field glyphs. */
function CrossGlyph({ color, size }: { color: string; size: number }) {
  const bar = Math.round(size * 0.8);
  const line = {
    position: 'absolute' as const,
    width: bar,
    height: 2,
    borderRadius: 1,
    backgroundColor: color,
  };
  return (
    <View
      accessible={false}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <View style={[line, { transform: [{ rotate: '45deg' }] }]} />
      <View style={[line, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}
