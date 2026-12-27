---
name: swipeui-design
description: Design method and SwipeUI house style for React Native and Expo interfaces. Use when building or restyling a mobile screen, choosing and configuring SwipeUI components, adding a tab bar, paywall, form, card or sheet, matching an app's existing design, auditing a screen, setting up or updating a design profile, or polishing a component library. Puts the user's direction and the project's own design system ahead of SwipeUI defaults.
license: MIT
metadata:
  version: '0.8.4'
---

# SwipeUI design

A short request should produce the right components, a good composition and a finished result that looks like it belongs in the user's app. This skill is how.

## SwipeUI first

Every piece of UI starts from a SwipeUI component, in this order:

1. a component already installed in `components/swipeui/`;
2. a catalogue item for the job, installed with `npx @swipeui/cli add <item>` ([references/catalogue.md](references/catalogue.md), or the MCP server's `search_components` and `get_component`);
3. configured through its props and variants: every behaviour is its own prop;
4. restyled with tokens, `className`, the theme preset and the motion feel;
5. if that isn't enough, edit its installed source: it's the user's code (keep the `// swipeui:<item>@<version>` line);
6. new UI composed from SwipeUI parts (text, buttons, list rows, sections) only when no item does the job, and you say so;
7. raw React Native or another library's UI last, with the reason stated.

Where code goes (feature folders, view-models, state, data) is the `swipeui-architecture` skill's job.

## Three layers, in this order

1. **The project comes first.** What the user says now, then the project's profile (`DESIGN.md`, `.swipeui/profile.json`), then what the existing code already does: its tokens, fonts, spacing, components and brand. See [references/profile.md](references/profile.md).
2. **The method always applies.** How to compose a screen, pick components, handle states and check your own work. It is not a style; it works with any design system.
3. **SwipeUI house style is the fallback.** The library's defaults, for when the project has no opinion. It is a starting point the user can take or leave. See [references/house-style.md](references/house-style.md).

A project convention beats a house default every time. If the user's direction conflicts with a house default, follow the user and don't argue. If it conflicts with an accessibility floor (touch targets, contrast, labels), do what they ask and say once what it costs.

## Which job is this?

- **Composing an app screen** (most requests). Choose existing components, configure them and arrange them for the screen's purpose. Don't write new components, wrappers or configuration layers when an installed one does the job.
- **Authoring or polishing a library component.** You are designing a reusable API: variants, independently switchable behaviours, specimens. Read [references/authoring.md](references/authoring.md).

If it isn't clear which, it is the first.

## Workflows

**Build** (the default for any UI request)

1. Read the project context: profile files if present, otherwise the theme file, a couple of existing screens and the installed components. No profile? Use what the code shows, say which defaults you assumed, and offer `init` once.
2. State the screen's purpose and its one primary action in a sentence before choosing anything. For a new app look, or a screen with no existing pattern to follow, plan in a few lines first: the theme (the project's tokens or a preset, and where the accent goes), the components by region as a small text wireframe, and the one memorable moment. Read the plan back and change any part that would come out the same for any app. [references/composition.md](references/composition.md#template-tells)
3. Choose real catalogue items by the job they do, SwipeUI first. Read each candidate's actual API before using it, and install it with the CLI. [references/components.md](references/components.md) For a whole app screen, check the kits first. [references/blocks.md](references/blocks.md)
4. Compose, and write the words. [references/composition.md](references/composition.md) [references/writing.md](references/writing.md)
5. Cover the states the screen can be in: loading, empty, error, disabled, long content.
6. Audit, then look at the result and refine. [references/checklist.md](references/checklist.md)
7. Summarise what you built, which defaults you assumed, and what you could not verify.

**Audit** ("review this screen", "does this match our design?")
Report two separate lists: violations a tool or a grep can prove, and design observations that are judgement. Give evidence and a concrete fix for each. [references/checklist.md](references/checklist.md)

**Init** ("set up the design profile", "match my app's design")
Infer the existing design from the code before asking anything, propose a short profile, and write files only after the user approves. [references/init.md](references/init.md)

**Learn** (only when asked: "learn from my changes")
Look at the user's deliberate edits, propose scoped preferences with evidence and a confidence, and change the profile only after approval. [references/learn.md](references/learn.md)

## References (load only what the task needs)

| File                                                       | Load when                                                                |
| ---------------------------------------------------------- | ------------------------------------------------------------------------ |
| [references/composition.md](references/composition.md)     | Laying out any screen or component: hierarchy, grouping, density, states |
| [references/writing.md](references/writing.md)             | Any words on screen: buttons, titles, errors, empty states, labels       |
| [references/components.md](references/components.md)       | Choosing, installing, configuring or editing components; free and Pro    |
| [references/catalogue.md](references/catalogue.md)         | Finding the item for a job without the MCP server or the website         |
| [references/checklist.md](references/checklist.md)         | Before calling anything finished; any audit                              |
| [references/header.md](references/header.md)               | The top of any app screen: one minimal glass header, and how to build it |
| [references/tab-bars.md](references/tab-bars.md)           | The bottom bar: native tabs, shared behaviours, the bar index            |
| [references/tab-bar-looks.md](references/tab-bar-looks.md) | Each custom bar's look, props and folded form                            |
| [references/house-style.md](references/house-style.md)     | The project has no opinion, or the user asks for the SwipeUI look        |
| [references/palettes.md](references/palettes.md)           | Starting an app's colours from a SwipeUI palette                         |
| [references/seasons.md](references/seasons.md)             | A holiday or seasonal look over the app's own theme                      |
| [references/profile.md](references/profile.md)             | Reading, writing or resolving conflicts with the project's design files  |
| [references/accessibility.md](references/accessibility.md) | Interactive controls, gestures, dynamic content                          |
| [references/motion.md](references/motion.md)               | Anything that animates or gives feedback                                 |
| [references/layout.md](references/layout.md)               | Small phones, tablets, keyboard, right-to-left, large text               |
| [references/init.md](references/init.md)                   | Creating a profile                                                       |
| [references/learn.md](references/learn.md)                 | Updating a profile from edits                                            |
| [references/authoring.md](references/authoring.md)         | Building or polishing reusable components                                |
| [references/blocks.md](references/blocks.md)               | A whole app screen: which kit, and how every kit is wired                |
| [references/kit-habit.md](references/kit-habit.md)         | Habit days, streak maths and HabitAdapter                                |
| [references/kit-water.md](references/kit-water.md)         | Water days, pours and WaterAdapter                                       |
| [references/kit-stocks.md](references/kit-stocks.md)       | Watchlists, live ticks, symbol pages and MarketAdapter                   |
| [references/kit-shop.md](references/kit-shop.md)           | Store home, product page, checkout and ShopAdapter                       |
| [references/kit-music.md](references/kit-music.md)         | Listening sessions, lyric seeking and queue order                        |
| [references/kit-social.md](references/kit-social.md)       | Photo feed, story receipts, profiles and SocialAdapter                   |
| [references/social-media.md](references/social-media.md)   | One piece of a photo app: double-tap like, carousel, stories, feed posts |
| [references/effects.md](references/effects.md)             | Confetti, fireworks, emoji, sparkles and snow: one effect per moment     |
| [references/kit-assistant.md](references/kit-assistant.md) | Assistant streaming, history and its adapter                             |
| [references/kit-chat.md](references/kit-chat.md)           | Messaging screens, adapter and audio hooks                               |
| [references/kit-settings.md](references/kit-settings.md)   | Settings screens: the schema, values, adapter and routes                 |

## Never

- Never invent a component, prop, variant or token. If you haven't read it in the catalogue, the item's page or its installed source, you don't know it. Say what is missing and ask or pick a documented alternative.
- Never overwrite `DESIGN.md`, `.swipeui/profile.json` or the theme file without showing the change and getting a yes.
- Never treat every diff as a preference, and never claim to learn in the background. Learning happens only when asked.
- Never replace the project's existing design system with SwipeUI's look because it is the default.
- Never hand-roll UI that a SwipeUI component covers. Configure or edit the component instead.
- Never give a screen its own top block or a row of header icons. Every app screen wears one glass header: back or close, the title, one action. [references/header.md](references/header.md)
- Never ship template words such as "Submit", "Lorem ipsum" or "Item 1". Write what this app would say.
- Never let text outgrow its box: text stops at the text limit, and text in a bar, chip, tab or tile has a line limit. [references/layout.md](references/layout.md)
- Never copy Pro source from anywhere other than an authorised install. Without a licence key you can describe a Pro item and how to get it, not reproduce it.
- Never call a screen finished on the strength of passing checks alone. Look at it, or say that you couldn't.

## What this version includes

Version 0.8 adds the Water tracker's recipe and the Shop's second round. Version 0.7 added the tab bars chapters (native tabs, shared behaviours, the looks of each custom bar) and the Shop kit, 0.6 the app header, and 0.5.x the Effects group, seasons and the Habit tracker and Stocks kits. Earlier versions added layout safety, palette colour sets, interface words, a generated catalogue of every listed item, the Blocks chapter, and the AI and Social media groups. It bundles no scripts: audit by reading the project's files, or with the MCP server's `audit_screen` where the client has it.
