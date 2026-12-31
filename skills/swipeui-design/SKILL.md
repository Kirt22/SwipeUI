---
name: swipeui-design
description: Design method and SwipeUI house style for React Native and Expo interfaces. Settles spacing, corners, margins, type and colour first, then chooses SwipeUI components. Use when building or restyling a mobile screen, making a plain screen look better, fixing spacing, choosing and configuring SwipeUI components, adding a tab bar, paywall, form, card or sheet, matching an app's existing design, auditing a screen, setting up or updating a design profile, or polishing a component library. Puts the user's direction and the project's own design system ahead of SwipeUI defaults. With SwipeUI's Pro skills installed, start with swipeui-app-builder for a new screen, swipeui-polish for a plain one, swipeui-select to choose a component.
license: MIT
metadata:
  version: '0.11.1'
---

# SwipeUI design

A short request should produce a screen that looks designed and at home in the user's app: settle spacing, corners, margins, type and colour first, then choose components.

## SwipeUI first

Every piece of UI starts from a SwipeUI component, in this order:

1. a component already installed in `components/swipeui/`;
2. a catalogue item for the job, installed with `npx @swipeui/cli add <item>` ([references/catalogue.md](references/catalogue.md), or the MCP server's `search_components` and `get_component`);
3. configured through its props and variants: every behaviour is its own prop;
4. restyled with tokens, `className`, the theme preset and the motion feel;
5. if that isn't enough, edit its installed source: it's the user's code (keep the `// swipeui:<item>@<version>` line);
6. new UI composed from SwipeUI parts (text, buttons, list rows, sections) only when no item does the job, and you say so;
7. raw React Native or another library's UI last, with the reason stated.

## Three layers, in this order

1. **The project comes first.** What the user says now, then the project's profile (`DESIGN.md`, `.swipeui/profile.json`), then what the existing code already does: its tokens, fonts, spacing, components and brand. See [references/profile.md](references/profile.md).
2. **The method always applies.** How to compose a screen, pick components, handle states and check your own work, in any design system.
3. **SwipeUI house style is the fallback.** The library's defaults, for when the project has no opinion. See [references/house-style.md](references/house-style.md).

A project convention beats a house default. If the user's direction conflicts with a default, follow the user and don't argue. If it conflicts with an accessibility floor (touch targets, contrast, labels), do it and say once what it costs.

## Which job is this?

- **Composing an app screen** (most requests). Choose existing components, configure them and arrange them for the screen's purpose. Don't write new components, wrappers or configuration layers when an installed one does the job.
- **Authoring or polishing a library component.** You are designing a reusable API: variants, independently switchable behaviours, specimens. Read [references/authoring.md](references/authoring.md).

If it isn't clear which, it is the first.

## Workflows

With the Pro skills installed, the deeper one leads and these chapters are its reference: `swipeui-app-builder` for Build, `swipeui-polish` for Refine, `swipeui-select` for choosing, `swipeui-layout-audit` and `swipeui-accessibility-audit` for an Audit.

**Build** (the default for any UI request)

1. Read the project: profile files if present, otherwise the theme file, a couple of existing screens and the installed components. No profile? Use what the code shows, say which defaults you assumed, and offer `init` once.
2. State the screen's purpose and its one primary action in a sentence. For a new look, or a screen with no pattern to follow, plan the regions as a small text wireframe with one memorable moment, and change any part that would come out the same for any app. [references/composition.md](references/composition.md#template-tells)
3. **Set the foundations.** Write the sheet (a page of numbers, not the component): what comes first, gaps, edges, corners, sizes, face, colour and where the bright one goes. No component yet. [references/foundations.md](references/foundations.md) [references/type-and-colour.md](references/type-and-colour.md)
4. Choose real catalogue items by the job they do, SwipeUI first. Read each one's actual API, then install it with the CLI. [references/components.md](references/components.md) For a whole app screen, check the kits. [references/blocks.md](references/blocks.md)
5. Compose on the sheet's numbers, and write the words. [references/writing.md](references/writing.md)
6. Cover the states: loading, empty, error, disabled, long content.
7. Look at it, measure it against the sheet, and fix it. [references/checklist.md](references/checklist.md)
8. Summarise what you built, which defaults you assumed, and what you could not verify.

**Refine** ("make this look better", "make it premium", "fix the spacing")
Keep the words, numbers and order. Measure the screen, write the sheet, then one pass per step: gaps, corners, edges, type, colour, and only then parts. Report before and after as numbers. [references/refine.md](references/refine.md)

**Audit** ("review this screen", "does this match our design?")
Report two separate lists: violations a tool or a grep can prove, and design observations that are judgement. Give evidence and a concrete fix for each. Use the MCP server's `audit_screen` where there is one; else read the files. [references/checklist.md](references/checklist.md)

**Init** ("set up the design profile", "match my app's design")
Infer the existing design from the code before asking anything, propose a short profile, and write files only after the user approves. [references/init.md](references/init.md)

**Learn** (only when asked: "learn from my changes")
Look at the user's deliberate edits, propose scoped preferences with evidence and a confidence, and change the profile only after approval. [references/learn.md](references/learn.md)

## References (load only what the task needs)

| File                                                           | Load when                                                                |
| -------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [references/foundations.md](references/foundations.md)         | Any new or restyled screen: the order, the sheet, gaps, edges, corners   |
| [references/type-and-colour.md](references/type-and-colour.md) | Choosing faces, sizes and colours, light and dark                        |
| [references/refine.md](references/refine.md)                   | A plain screen that should look finished; the twelve checks              |
| [references/composition.md](references/composition.md)         | Laying out any screen or component: hierarchy, grouping, density, states |
| [references/writing.md](references/writing.md)                 | Any words on screen: buttons, titles, errors, empty states, labels       |
| [references/components.md](references/components.md)           | Choosing, installing, configuring or editing components; free and Pro    |
| [references/catalogue.md](references/catalogue.md)             | Finding the item for a job without the MCP server or the website         |
| [references/checklist.md](references/checklist.md)             | Before calling anything finished; any audit                              |
| [references/header.md](references/header.md)                   | The top of any app screen: one minimal glass header, and how to build it |
| [references/tab-bars.md](references/tab-bars.md)               | The bottom bar: native tabs, shared behaviours, the bar index            |
| [references/tab-bar-looks.md](references/tab-bar-looks.md)     | Each custom bar's look, props and folded form                            |
| [references/house-style.md](references/house-style.md)         | The project has no opinion, or the user asks for the SwipeUI look        |
| [references/palettes.md](references/palettes.md)               | Starting an app's colours from a SwipeUI palette                         |
| [references/seasons.md](references/seasons.md)                 | A holiday or seasonal look over the app's own theme                      |
| [references/profile.md](references/profile.md)                 | Reading, writing or resolving conflicts with the project's design files  |
| [references/accessibility.md](references/accessibility.md)     | Interactive controls, gestures, dynamic content                          |
| [references/motion.md](references/motion.md)                   | Anything that animates or gives feedback                                 |
| [references/layout.md](references/layout.md)                   | Small phones, tablets, keyboard, right-to-left, large text               |
| [references/init.md](references/init.md)                       | Creating a profile                                                       |
| [references/learn.md](references/learn.md)                     | Updating a profile from edits                                            |
| [references/authoring.md](references/authoring.md)             | Building or polishing reusable components                                |
| [references/blocks.md](references/blocks.md)                   | A whole app screen: which kit, and how every kit is wired                |
| [references/effects.md](references/effects.md)                 | Confetti, fireworks, emoji, sparkles and snow: one effect per moment     |
| [references/icon-effects.md](references/icon-effects.md)       | An icon that performs in a like, save, send or download button           |
| [references/island.md](references/island.md)                   | The iPhone's Dynamic Island: progress, messages, pulls, what runs on     |

One kit's recipe: [habit](references/kit-habit.md), [water](references/kit-water.md), [stocks](references/kit-stocks.md), [shop](references/kit-shop.md), [music](references/kit-music.md), [social](references/kit-social.md) and [its single parts](references/social-media.md), [assistant](references/kit-assistant.md), [chat](references/kit-chat.md), [settings](references/kit-settings.md).

**Next:** `swipeui-polish` (Pro) if the whole screen looks plain; `swipeui-architecture` for the code behind it. Not sure: `swipeui-guide` (Pro).

## Never

- Never invent a component, prop, variant or token. If you haven't read it in the catalogue, the item's page or its installed source, you don't know it. Say what is missing and ask or pick a documented alternative.
- Never choose components before the sheet is written.
- Never overwrite `DESIGN.md`, `.swipeui/profile.json` or the theme file without showing the change and getting a yes. The one exception is a brand-new app's untouched theme: set its look, and show the lines. [references/type-and-colour.md](references/type-and-colour.md#where-the-colours-come-from)
- Never treat every diff as a preference, and never claim to learn in the background. Learning happens only when asked.
- Never replace the project's existing design system with SwipeUI's look because it is the default.
- Never give a screen its own top block or a row of header icons. Every app screen wears one glass header: back or close, the title, one action. [references/header.md](references/header.md)
- Never ship template words such as "Submit", "Lorem ipsum" or "Item 1". Write what this app would say.
- Never let text outgrow its box: text stops at the text limit, and text in a bar, chip, tab or tile has a line limit. [references/layout.md](references/layout.md)
- Never copy Pro source from anywhere other than an authorised install. Without a licence key you can describe a Pro item and how to get it, not reproduce it.
- Never call a screen finished on the strength of passing checks alone. Look at it, or say that you couldn't.
