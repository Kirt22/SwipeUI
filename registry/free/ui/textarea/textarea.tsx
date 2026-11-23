// swipeui:textarea@1.0.1
import { forwardRef, useState } from 'react';
import { TextField } from '@/components/swipeui/ui/text-field';
import type { TextFieldProps, TextFieldRef } from '@/components/swipeui/ui/text-field';

export type TextareaProps = Omit<TextFieldProps, 'multiline'> & {
  /** Minimum editable height in points. @default 88 */
  minHeight?: number;
  /** Maximum height before native scrolling takes over. @default 240 */
  maxHeight?: number;
};
/** A multiline field grows with its content, then scrolls without capping Dynamic Type. */
export const Textarea = forwardRef<TextFieldRef, TextareaProps>(function Textarea(
  { minHeight = 88, maxHeight = 240, inputStyle, onContentSizeChange, ...props },
  ref,
) {
  const [height, setHeight] = useState(minHeight);
  const limit = Math.max(minHeight, maxHeight);
  return (
    <TextField
      {...props}
      ref={ref}
      multiline
      textAlignVertical="top"
      submitBehavior={props.submitBehavior ?? 'newline'}
      scrollEnabled={props.scrollEnabled ?? true}
      inputStyle={[{ height: Math.max(minHeight, Math.min(limit, height)), minHeight }, inputStyle]}
      onContentSizeChange={(event) => {
        setHeight(event.nativeEvent.contentSize.height);
        onContentSizeChange?.(event);
      }}
    />
  );
});
