# Layout across sizes

## Sizes to design for

- **Small phone first.** Everything fits at 360pt wide (check 320pt for dense controls) before anything else.
- **Width decides, not the device.** Lay out from the width a container actually has: under 600pt is compact, 600 to 899pt medium, 900pt and up expanded. A component in a narrow column on a tablet is still compact.
- **Tablets cap, they don't stretch.** Reading and form content stays in a centred column; a dial or a card doesn't grow to fill an iPad. Grids go to two or three columns only when each column keeps a comfortable minimum width.

## Rules that keep layouts honest

- Use flexible layout before measuring anything. Measure only when the design depends on the available width.
- **One text limit.** Text follows the phone's text size up to the text limit (`MAX_FONT_SIZE_MULTIPLIER.text` in the tokens file, 1.2 by default), then stops. SwipeUI's `Text` applies it; pass it as `maxFontSizeMultiplier` to a raw `Text`, `Animated.Text` or `TextInput`, and size layout with `textScale()`. Never turn text scaling off; pass `1` to hold a glyph.
- **A box that can't grow limits its text.** A bar, chip, tab, square tile or anything with a fixed height: the text inside has `numberOfLines` and fits at the limit. Everything else uses minimum heights and grows.
- **Rows share width on purpose.** The text that gives way gets `shrink min-w-0` and a line limit; icons, buttons and counters get `shrink-0`.
- **A word never breaks in the middle.** A short label in a narrow cell is one line that shrinks to fit (`adjustsFontSizeToFit`), or the grid drops a column.
- **Corners by role.** `rounded-control` is for single-line controls. A group of rows, a card or a multi-line row uses `rounded-card`; a fully round control radius would draw it as a pill.
- Images and media keep an explicit aspect ratio.
- When a row gets crowded, wrap or stack it. Never shrink touch targets to make it fit.
- Horizontal scrolling is for things that are horizontal by nature (a carousel, a date strip), not a fix for overflow.

## Safe areas and the keyboard

- The screen root handles safe areas once. Components inside don't add their own.
- Pinned actions sit above the home indicator and above the keyboard.
- With the keyboard open, the focused field, its message and the submit action stay reachable. Long forms scroll.
- Sheets and overlays stay inside the screen and above the keyboard.

## Text that varies

Test with the longest realistic content: a long name, a big number, a translated label, and the phone set to its largest text size (text stops at the limit, and nothing may clip or break mid-word). Decide on purpose whether each wraps, truncates or scrolls.

## Right-to-left

Use start and end so layouts mirror. Directional icons and drag directions flip. Digits, clocks, maps and anatomy don't.

## Resizing

Rotation, split view and window resizing keep the user's place: selection, typed values, open sheets and scroll position survive. Recompute positions from the new size; don't remount.

## What you can verify

Fit at a given width can be checked wherever the screen renders. Real safe areas, keyboard behaviour, rotation and split view need a device or simulator. Say which you checked.
