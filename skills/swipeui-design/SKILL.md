---
name: swipeui-design
description: Design method and SwipeUI house style for React Native and Expo interfaces. Use when building or restyling a mobile screen, choosing and configuring SwipeUI components, adding a tab bar, paywall, form, card or sheet, matching an app's existing design, auditing a screen, setting up or updating a design profile, or polishing a component library. Puts the user's direction and the project's own design system ahead of SwipeUI defaults.
license: MIT
metadata:
  version: '0.1.36'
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
3. Choose real catalogue items by the job they do. Read each candidate's actual API before using it. [references/components.md](references/components.md) For a whole app screen, check the kits first. [references/blocks.md](references/blocks.md)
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
| [references/blocks.md](references/blocks.md)               | A whole app screen: which kit, and how every kit is wired                |
| [references/kit-music.md](references/kit-music.md)         | Listening sessions, lyric seeking and queue order                        |
| [references/kit-social.md](references/kit-social.md)       | Photo feed, story receipts, profiles and SocialAdapter wiring            |
| [references/kit-assistant.md](references/kit-assistant.md) | Assistant streaming, history and adapter wiring                          |
| [references/kit-chat.md](references/kit-chat.md)           | Messaging screens, adapter and audio hooks                               |
| [references/kit-settings.md](references/kit-settings.md)   | Settings screens: the schema, values, adapter and routes                 |

## Never

- Never invent a component, prop, variant or token. If you haven't read it in the catalogue, the item's page or its installed source, you don't know it. Say what is missing and ask or pick a documented alternative.
- Never overwrite `DESIGN.md`, `.swipeui/profile.json` or the theme file without showing the change and getting a yes.
- Never treat every diff as a preference, and never claim to learn in the background. Learning happens only when asked.
- Never replace the project's existing design system with SwipeUI's look because it is the default.
- Never copy Pro source from anywhere other than an authorised install. Without a licence key you can describe a Pro item and how to get it, not reproduce it.
- Never call a screen finished on the strength of passing checks alone. Look at it, or say that you couldn't.

## What this version includes

Version 0.1.36 adds light and dark to the Social recipe: the feed follows the app's scheme, stories and Reels stay dark (`darkChrome`), and `onDestinationChange` reports dock switches. Version 0.1.35 fixes an image example in the AI Assistant recipe that read as a link. Version 0.1.34 adds the Music home's song taps that open the player, the playing song's highlight and the promo menu to the Music recipe. Version 0.1.33 updates the overlay guide link. Version 0.1.32 adds the attachment picker (Add to chat) to the AI group. Version 0.1.31 adds the AI chat (the thread, thinking and sources over each answer, a new chat's greeting and the send flight) to the AI group. Version 0.1.30 adds the AI message (text, code, tables, charts, images, citations, stopped) to the AI group. Version 0.1.29 adds the AI actions (thinking, searching with sources, steps) to the AI group. Version 0.1.28 moves the AI parts into their own Pro group and makes the model picker Pro. Version 0.1.27 adds the Music kit's standalone parts, starting with the docked mini player. Version 0.1.26 adds the model picker and the sheet's grouped parts to the AI Assistant kit's standalone parts. Version 0.1.25 adds the AI composer to the AI Assistant kit's standalone parts. Version 0.1.24 adds the AI Assistant kit's standalone parts, starting with the drawer (push and overlay, with header, row, section and footer parts). Version 0.1.23 rewrites the Music recipe for Encore (a player layer over the tabs, a queue sheet, a track menu) and the AI Assistant recipe for Ember (a push drawer, model and depth sheets, answers that show their working). Version 0.1.22 adds the Social reels screen to the Social recipe: tap for sound, hold to pause, edge hold to play faster, double-tap hearts and the feed's in-place Reels tab. Version 0.1.21 names the Social look Prism and drops the old codename from the Social recipe. Version 0.1.11 marks Chat composer and Chat thread as Pro and shows how a custom recording view reads the composer's live meter without re-rendering the screen. Version 0.1.10 added the Music recipe for a shared player, timed lyrics and editable Up next. It has the Blocks chapter with Settings, Messaging, AI Assistant Social and Music recipes; the Messaging recipe now covers the Leaf variant, a familiar phone-messenger look with native tabs, swipe actions, a chat actions sheet, tailed bubbles and a contact page; the Settings recipe now covers its glass header, drawn icons, links and Premium locks, the full-screen and iOS modal variants, the upgrade dialog, colour themes, the Download Button export and the inline-edit account. The Assistant recipe covers adapter-supplied follow-up questions. It bundles no scripts: extraction, auditing and diffing are done by reading the project's files with the agent's own tools. Catalogue lookups go through the SwipeUI CLI and website, and through the SwipeUI MCP server's tools where the client has them.
