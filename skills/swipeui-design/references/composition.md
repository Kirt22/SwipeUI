# Composition

How to arrange a screen or a component so it reads at a glance. This is method, not style; apply it inside whatever design system the project uses.

## Start from the purpose

Write one sentence: who is here, what they came to do, and the one action that completes it. Everything on the screen either serves that sentence or goes.

## Hierarchy

- **One primary action.** Give it the strongest treatment on the screen and a size that fits its job (a checkout button can be full width; a filter chip can't). Everything else is visibly secondary: quieter fill, smaller, or text only.
- **Three levels of text are enough** for most screens: a title, body, and supporting text. If you need a fourth, the screen is probably two screens.
- **Order by importance, then by sequence.** What the user needs first goes at the top or within thumb reach at the bottom, depending on whether it is read or tapped.
- If two things compete for attention, decide which one wins and demote the other. Don't make both bold.

## Grouping

- Things that belong together sit closer to each other than to anything else. Spacing does most of the grouping; reach for a surface only when spacing isn't enough.
- **A card is for a group.** Content with several parts, or a short workflow, reads well on one shared surface. A single value, a status dot or a lone field doesn't need a container.
- One level of nesting. A card inside a card inside a sheet is a sign the structure is wrong.
- Align to a small number of edges. Labels, controls and messages that belong together share an axis: if a control is centred, its label and message are centred with it; if it fills the width, they start at its leading edge.

## Density and proportion

- Size things to their content. Avoid tall minimum heights "for balance"; empty space inside a control reads as unfinished.
- Compact visuals, generous targets: a 32pt pill can still have a 44pt touch area.
- Remove chrome that repeats what is already obvious: a title that restates the trigger, a Close button on something that dismisses by swipe or tap-outside, a check mark on a card that is already highlighted.
- Keep geometry steady. Reserve width for values that change and keep labels on one line, so nothing jumps when state changes.

## States are part of the design

Decide these before building, not after:

| State        | The question                                                                                              |
| ------------ | --------------------------------------------------------------------------------------------------------- |
| Loading      | What holds the layout while data arrives? A skeleton that matches the final shape beats a centred spinner |
| Empty        | What does the user do next? Say it and offer the action                                                   |
| Error        | What failed, and how do they retry? Show it where the failure happened                                    |
| Disabled     | Why, and what enables it?                                                                                 |
| Long content | Longest name, biggest number, a translated label. Does it wrap, truncate or scroll, on purpose?           |
| Success      | How does the user know it worked without reading a message elsewhere?                                     |

**Feedback belongs in the component that caused it.** A button that saves shows saving and saved on the button. Don't add a status line somewhere else to report what a control did.

## Screen structure

- The screen root owns safe-area padding; components inside don't add it again.
- Scroll the content, pin the primary action when the task needs it reachable.
- Lists: one row style per list, consistent leading and trailing slots, separators or spacing but not both.
- Sheets and dialogs: a sheet for choosing or editing in context, a dialog for a decision that blocks. Keep their chrome minimal.

## Then check it

Composition isn't done until you have looked at it. Go to [checklist.md](checklist.md).
