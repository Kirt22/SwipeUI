---
name: swipeui-design
description: Design method and SwipeUI house style for React Native and Expo interfaces. Use when building or restyling a mobile screen, choosing and configuring SwipeUI components, adding a tab bar, paywall, form, card or sheet, matching an app's existing design, auditing a screen, setting up or updating a design profile, or polishing a component library. Puts the user's direction and the project's own design system ahead of SwipeUI defaults.
license: MIT
metadata:
  version: '0.1.1'
---

# SwipeUI design

A short request should produce the right components, a good composition and a finished result that looks like it belongs in the user's app. This skill is how.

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
2. State the screen's purpose and its one primary action in a sentence before choosing anything.
3. Choose real catalogue items by the job they do. Read each candidate's actual API before using it. [references/components.md](references/components.md)
4. Compose. [references/composition.md](references/composition.md)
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
| [references/components.md](references/components.md)       | Choosing, installing or configuring components; free and Pro             |
| [references/checklist.md](references/checklist.md)         | Before calling anything finished; any audit                              |
| [references/house-style.md](references/house-style.md)     | The project has no opinion, or the user asks for the SwipeUI look        |
| [references/profile.md](references/profile.md)             | Reading, writing or resolving conflicts with the project's design files  |
| [references/accessibility.md](references/accessibility.md) | Interactive controls, gestures, dynamic content                          |
| [references/motion.md](references/motion.md)               | Anything that animates or gives feedback                                 |
| [references/layout.md](references/layout.md)               | Small phones, tablets, keyboard, right-to-left, large text               |
| [references/init.md](references/init.md)                   | Creating a profile                                                       |
| [references/learn.md](references/learn.md)                 | Updating a profile from edits                                            |
| [references/authoring.md](references/authoring.md)         | Building or polishing reusable components                                |

## Never

- Never invent a component, prop, variant or token. If you haven't read it in the catalogue, the item's page or its installed source, you don't know it. Say what is missing and ask or pick a documented alternative.
- Never overwrite `DESIGN.md`, `.swipeui/profile.json` or the theme file without showing the change and getting a yes.
- Never treat every diff as a preference, and never claim to learn in the background. Learning happens only when asked.
- Never replace the project's existing design system with SwipeUI's look because it is the default.
- Never copy Pro source from anywhere other than an authorised install. Without a licence key you can describe a Pro item and how to get it, not reproduce it.
- Never call a screen finished on the strength of passing checks alone. Look at it, or say that you couldn't.

## What this version includes

Version 0.1.1 is guidance only. It bundles no scripts: extraction, auditing and diffing are done by reading the project's files with the agent's own tools. Catalogue lookups go through the SwipeUI CLI and website, and through the SwipeUI MCP server's tools where the client has them.
