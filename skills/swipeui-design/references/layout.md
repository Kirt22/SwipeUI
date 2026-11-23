# Layout across sizes

## Sizes to design for

- **Small phone first.** Everything fits at 360pt wide (check 320pt for dense controls) before anything else.
- **Width decides, not the device.** Lay out from the width a container actually has: under 600pt is compact, 600 to 899pt medium, 900pt and up expanded. A component in a narrow column on a tablet is still compact.
- **Tablets cap, they don't stretch.** Reading and form content stays in a centred column; a dial or a card doesn't grow to fill an iPad. Grids go to two or three columns only when each column keeps a comfortable minimum width.

## Rules that keep layouts honest

- Use flexible layout before measuring anything. Measure only when the design depends on the available width.
- Minimum heights, never fixed heights, on anything that holds text.
- Images and media keep an explicit aspect ratio.
- When a row gets crowded, wrap or stack it. Never shrink touch targets or turn off text scaling to make it fit.
- Horizontal scrolling is for things that are horizontal by nature (a carousel, a date strip), not a fix for overflow.

## Safe areas and the keyboard

- The screen root handles safe areas once. Components inside don't add their own.
- Pinned actions sit above the home indicator and above the keyboard.
- With the keyboard open, the focused field, its message and the submit action stay reachable. Long forms scroll.
- Sheets and overlays stay inside the screen and above the keyboard.

## Text that varies

Test with the longest realistic content: a long name, a big number, a translated label, the largest text size. Decide on purpose whether each wraps, truncates or scrolls.

## Right-to-left

Use start and end so layouts mirror. Directional icons and drag directions flip. Digits, clocks, maps and anatomy don't.

## Resizing

Rotation, split view and window resizing keep the user's place: selection, typed values, open sheets and scroll position survive. Recompute positions from the new size; don't remount.

## What you can verify

Fit at a given width can be checked wherever the screen renders. Real safe areas, keyboard behaviour, rotation and split view need a device or simulator. Say which you checked.
