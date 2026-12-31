# SwipeUI house style

Based on the SwipeUI design standard 1.4.3.

The defaults the SwipeUI library is built to. Use them when the project has no opinion of its own, or when the user asks for "the SwipeUI look". They are a starting point, not a requirement: anything the user says, the project profile records or the existing app already does takes precedence. See [profile.md](profile.md).

## The look

- **Phone first.** Compositions are clean and balanced on a small phone before anything else. A good component has at least one behaviour that only makes sense under a thumb: a hold, a slide, a haptic.
- **Quiet surfaces.** Fields, triggers and resting controls use a soft tinted fill with no border. Focus adds a thin ring and a soft halo. Outline, underline and ghost looks exist as options, not as the default.
- **Elevation for groups.** Content with several parts, or a short workflow (a product row, a setup checklist, a usage summary), sits on one raised, borderless card. Small indicators (a badge, a spinner, page dots) stay flat and light.
- **One clear primary action,** sized for its job. A checkout button can span the width; a secondary control never does.
- **Compact, not cramped.** Controls and cards are sized to their content. Visible size can be small while the touch area stays at least 44pt on iOS and 48dp on Android.
- **One glass header.** Every screen has the same top bar: a glass circle button at the start, the title centred, a glass circle button at the end, and no other block at the top. Content scrolls under it into a blur ([header.md](header.md)).
- **Minimal chrome.** Menus without a title or Close button, sheets with just a handle, cards without a redundant check mark. If the context already says it, don't repeat it.
- **Alignment follows the control.** A compact control that centres itself gets a centred label and message. A full-width field keeps its label at the leading edge.
- **Concentric corners.** Inner corners follow the outer one; a fill matches its outline exactly. Corners follow semantic theme roles for controls, demo actions, fields, cards and sheets.
- **Steady geometry.** Labels stay on one line, changing values get reserved width and tabular digits. A control doesn't jump when its state changes, unless the size change is the feedback.

## The numbers

What SwipeUI's own screens keep to. [foundations.md](foundations.md) says how to use them.

- Side margin 16; one line for every block. Cards 12 apart, 8 when dense. A heading 16 below cards, 24 in lists, and 8 above its content.
- Inside a card 16, 12 when dense, 20 in a hero. List rows 12 above and below, 16 at the sides.
- Main number 34, title 28 or 22, section heading 20 or 17, row 17, supporting 15, small 13. Four or five on one screen.
- Header buttons 48 with 22 icons, a bottom button 52, other controls 36, 44 or 52.
- Pale ground, cards by a fill or a soft shadow, one bright colour spent once ([type-and-colour.md](type-and-colour.md)).

## Feedback and motion

- **Feedback happens in the component.** A button that pays shows paying and paid on the button. No status text elsewhere reporting what a control did.
- **Motion explains a change.** A label morphs into its next state, a number rolls to its new value, a highlight glides to the new selection.
- **Finished looks finished.** Success and failure agree in icon, word and tint: a green tick with "Paid" on a tinted surface; a red cross with "Try again".
- **Expressive effects are deliberate.** Glow, shimmer, a rainbow sweep or sparkles mark a moment such as completion. One effect per moment, each one switchable, none of them ambient decoration.
- **Reduced motion keeps the meaning.** Travel becomes a cross-fade, loops hold a still frame, feedback stays.

## Content

- **Real icons,** drawn as icons. Never a text character standing in for one.
- **Relevant imagery** where a real product would have it: a product photo in a cart row, a portrait in an avatar. The app supplies images; components take them as props.
- **Distinct demo variants.** Each board demonstrates a distinct capability, interaction contract or meaningful layout. Changed data, imagery or initial shared-control values belong as options on one board; do not add repetitive variants. Buyer-facing appearance/state props remain available.
- **Demo placement and controls.** Center bounded demos vertically and let tall content scroll from the top. Keep screen-edge components anchored. Use the active preset’s demo action radius and keep touch targets of 44pt on iOS and 48dp on Android.
- **Glass material.** Apply it to a component-owned surface that benefits from it. Keep artwork, semantic status treatments and OS chrome intact. Keep the authored label and icon colors in every state. Place Glass over the original fill on paired surfaces and use palette-owned tints for dedicated fills, quiet washes and edges. Keep the same status treatment in the solid accessibility fallback.
- **Real examples.** Demo and placeholder content describes a believable job (an offline notice, a resend-code timer, a pricing choice), not "Lorem ipsum" or "Item 1".
- **Ready-made presets** for the common cases (for example offline, maintenance and load-failed notices), each open to override.
- **No brand names or logos** that aren't the user's own.

## Themes

SwipeUI ships five presets. Each sets colour, corners, type and a motion feel together. Ink is the default: `npx @swipeui/cli init` installs it unless `--theme` names another.

| Preset      | Look                                                             | Default feel |
| ----------- | ---------------------------------------------------------------- | ------------ |
| `ink`       | Pure black and white surfaces, hairline separators, blue actions | `smooth`     |
| `cinema`    | True-black surfaces, rose-red actions, compact corners           | `snappy`     |
| `ride`      | Clear black-and-white hierarchy, blue actions, generous targets  | `smooth`     |
| `tempo`     | Forest-black surfaces, fresh green actions, capsule controls     | `bouncy`     |
| `cupertino` | Grouped neutral surfaces, blue actions, continuous corners       | `springy`    |

Projects made before Ink may still use the older `default` preset (indigo on slate). It keeps working and still installs, but it is no longer listed, so new projects start from Ink.

Pick the preset closest to the project's existing look, or the one the profile names. A project with its own tokens keeps them; a preset is only a base. With no look to match, pick from the app's subject and audience, and say in one line why that preset fits.

To change only the colours, start from a SwipeUI palette: five colours, or a gradient's or a colour set's four, that become the theme's colour lines for light and dark. See [palettes.md](palettes.md).

## Applying it with judgement

- Centring a compact control's label is not a reason to centre every label, paragraph or screen.
- A card is for a group. Don't wrap single values in one.
- Compact never means a smaller primary action or a smaller touch target.
- If two expressive effects share a view, remove one.
- When the project already has a pattern for something (its own card, its own button sizes, its own empty states), use the project's pattern.
