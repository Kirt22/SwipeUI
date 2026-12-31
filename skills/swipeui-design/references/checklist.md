# Build, inspect, refine

The loop that turns a working screen into a finished one. Run it before you report anything as done, and use the same two lists for an audit.

Scale it to the work. A single badge needs a quick look in light and dark. A multi-step flow needs every state walked through. Repeat a check when a change touches what it covers. For a whole screen, measure it against its sheet too: the twelve checks in [refine.md](refine.md#twelve-checks).

## 1. Deterministic checks (can be proven)

These are either true or false. Find them by reading the code or searching it; report each with file, line and fix.

| Check                                          | How to find it                                                                                                |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Raw colours instead of tokens                  | Search the changed files for `#` hex values, `rgb(`, `hsl(` and named colours in styles and class names       |
| Spacing or radii off the project's scale       | Arbitrary values such as `p-[13px]`, `rounded-[10px]`, numeric `StyleSheet` literals that aren't on the scale |
| Corners that should use a radius role          | A fixed radius on a control, card or sheet where the project has roles for them                               |
| Gaps that never repeat                         | List the vertical gaps from top to bottom: more than three values, or one off the 4-point scale               |
| Blocks on different lines                      | More than one left edge, or one right edge, among the screen's blocks                                         |
| A heading nearer to what it doesn't name       | The gap above a heading is not bigger than the gap below it                                                   |
| Too many text sizes                            | More than five sizes, or more than two weights besides the bold first thing                                   |
| A card drawn twice                             | A border and a shadow on the same card                                                                        |
| Fonts outside the theme                        | A `fontFamily` that the theme file doesn't define                                                             |
| Touch targets under 44pt (iOS), 48dp (Android) | Pressables with a fixed height or width under that size and no hit slop                                       |
| Unlabelled controls                            | Icon-only pressables with no accessibility label                                                              |
| Missing safe-area handling                     | A screen root with no safe-area padding or inset handling                                                     |
| Text without the text limit                    | A raw `Text`, `Animated.Text` or `TextInput` with no `maxFontSizeMultiplier`; `allowFontScaling={false}`      |
| Layout sized from the raw font scale           | `fontScale` or `getFontScale()` used in a size without `textScale()`                                          |
| Text that can outgrow its box                  | Text with no `numberOfLines` inside a fixed height (`h-11`, `size-8`, a numeric `height`)                     |
| Literal animation values                       | Hard-coded durations or spring configs where the project's motion roles should be used                        |
| Invented API                                   | A prop, variant or import that doesn't exist in the installed source or the item's documentation              |
| Props or tokens the project profile rules out  | Compare against `DESIGN.md` and `.swipeui/profile.json`                                                       |

Type errors and lint failures belong here too: run the project's own typecheck and lint if they exist.

## 2. Design observations (judgement)

These need eyes. Say what you see, why it matters and what you would change; mark them as observations, not violations.

- **Purpose:** can someone tell what the screen is for and what to do, in one glance?
- **Hierarchy:** is there exactly one primary action, and does the eye land first on what the sheet says comes first? Shrink the picture to a quarter and look again.
- **Colour:** can you say why each coloured thing has its colour? Is there one bright card or a few spots, and nothing else ([type-and-colour.md](type-and-colour.md#colour))?
- **Spacing:** are related things closer than unrelated things? Does the screen feel calm, or packed ([foundations.md](foundations.md#gaps))?
- **Proportion:** is anything taller, wider or heavier than its content needs?
- **Alignment:** do labels, controls and messages share an axis?
- **Fit:** longest label, largest number, smallest phone (320pt), largest text size. Does anything clip, break a word in the middle, turn into a pill or jump?
- **States:** step through loading, empty, error, disabled and success. Is each one designed, and shown where it happens?
- **Motion:** does each animation explain a change? Is anything moving just to move?
- **Header:** does the screen wear the app's one header (back or close at the start, the title centred, one action at the end), with nothing else at the top? ([header.md](header.md))
- **Belonging:** next to an existing screen in this app, does the new one look like the same product?
- **Template:** would this screen come out the same for any other app? Rework any region that is a default rather than a choice ([composition.md](composition.md#template-tells)).
- **Words:** does every button say what it does, every error what to do next and every empty state how to fill it? ([writing.md](writing.md))
- **Restraint:** is there one memorable thing, and could one more element go? ([composition.md](composition.md#one-standout-moment))

## 3. Look at it

A passing test shows that the tested behaviour works. It says nothing about whether the screen looks right.

- If you can render the screen (a simulator, a device, a web preview, a screenshot tool), do it at phone width, in light and dark, and go through list 2 against what you actually see. For motion, look mid-transition, not only at the end frame.
- If you can't render it, read the layout as the user will see it, top to bottom, and say clearly in your summary that the result was not visually inspected.
- A browser or web preview approximates a native screen. It doesn't prove native behaviour: gestures, haptics, screen readers, keyboard handling and performance need a device.

## 4. Refine, then report

Fix what lists 1 and 2 turned up. Then report:

- what you built and which components you used;
- which defaults you assumed because the project didn't say;
- the deterministic checks that pass, and any you could not run;
- remaining design observations you chose not to act on, and why;
- what was not verified (visual inspection, native behaviour, accessibility on a device).

## Reporting an audit

```
Violations (provable)
- app/settings.tsx:42  raw colour #1A1A1A  →  use text-foreground
- app/settings.tsx:88  icon button has no label  →  add accessibilityLabel="Close"

Observations (judgement)
- Two filled buttons compete in the footer. Make "Skip" a text button so "Continue" leads.

Not checked
- Rendered appearance; screen-reader order on a device.
```
