# Accessibility

The floor every screen meets, in any design system. If the user asks for something below it, do it and say once what it costs.

## Every control

- **A role, a name and a state.** Buttons are buttons; a switch reports checked; a selected option reports selected; busy things report busy. An icon-only control always has a label that says what it does ("Close", "Show password"), not what it looks like.
- **Touch targets of at least 44pt on iOS and 48dp on Android** (48 satisfies both). The visible shape can be smaller; the pressable area can't. Use hit slop or padding.
- **The label is the name.** A placeholder is not a label. Hints are descriptions; errors are announced.

## Text and contrast

- Text grows with the user's text-size setting, up to the text limit (1.2 by default); never turn scaling off. Use minimum heights on anything that holds text and let it wrap; where a box can't grow, give the text a line limit ([layout.md](layout.md)).
- Body text meets 4.5:1 against its background, large text and essential icons 3:1. Check both light and dark.
- Never rely on colour alone. A state has a mark, a word or a shape as well.

## Gestures

Every gesture has another way to do the same thing: a swipe action also has a button or an accessibility action; a slider can be incremented and decremented; a drag-to-reorder has move up and move down.

## Dynamic content

- Announce outcomes once: saved, failed, a new selection. Not every tick of a countdown or every keystroke of a counter.
- When something opens, focus moves into it; when it closes, focus returns to what opened it.
- Hidden content (a collapsed panel, cards behind the front of a stack) is hidden from screen readers too.
- Group related elements so a row reads as one item, unless it contains its own controls.

## Direction

Use start and end, not left and right, so layouts mirror in right-to-left languages. Numbers, and things with a real left and right (a map, a body, a clock), don't mirror.

## What you can and can't verify

Roles, labels, target sizes and contrast can be checked in code. Reading order, focus behaviour and how a screen reader actually announces things need a device with VoiceOver or TalkBack. Say which of these you checked.
