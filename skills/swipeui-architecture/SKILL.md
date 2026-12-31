---
name: swipeui-architecture
description: Architecture, state and coding conventions for React Native and Expo apps built with SwipeUI. Use when adding a feature or screen, wiring a SwipeUI kit to real data, setting up global state or server data, structuring or refactoring an app, deciding where code belongs, reviewing how code is organised, or finding why a screen or a list is slow. Covers feature folders, MVVM (views, view-model hooks, models), Zustand and TanStack Query, services and repositories, Expo Router, naming, testing and the principles that keep an app easy to change. Puts the project's existing architecture first.
license: MIT
metadata:
  version: '0.1.4'
---

# SwipeUI architecture

An app built from SwipeUI should be as easy to change as it is to look at. This skill is how the code is organised: where each piece goes, how state flows, and the rules that keep screens thin and data honest.

## Three layers, in this order

1. **The project comes first.** If the app already has a folder layout, a state library (Redux, MobX, Jotai, SWR, Apollo), a data layer or naming rules, follow them. Don't migrate an app to these defaults unless the user asks.
2. **The method always applies.** Thin routes, views that only render, view-model hooks that hold screen logic, I/O at the edges, one source of truth for each piece of state, validation at every boundary. It works with any library.
3. **SwipeUI's defaults fill the gaps.** Feature folders, Zustand for app-wide client state, TanStack Query for server data, Expo Router for navigation. Use them when the project has no opinion, and say that you did.

## SwipeUI first, in code too

Views are built from SwipeUI components. Before writing any UI, use an installed SwipeUI component, else find one in the catalogue (the MCP server's `search_components`, or `npx @swipeui/cli list`) and install it with `npx @swipeui/cli add <item>`. Configure it through its props and variants and restyle it with tokens; edit its installed source if props aren't enough. Write new UI only when no item does the job, and say so. For how screens should look, use the `swipeui-design` skill.

## Which job is this?

- **Adding to an app** (most requests): a screen, a feature, a data source. Follow the project's structure; add only the layers the change needs.
- **Setting up an app or a feature from scratch:** use the folder layout and defaults below, and keep it as small as the feature allows.
- **Reviewing or refactoring:** report what is provable apart from what is judgement, and change structure only when asked.

## Workflows

**Build a feature** (the default)

1. Read the project: `package.json` (state and data libraries already installed), the folders under `src/` or `app/`, two existing features, and the root layout's providers.
2. Write the feature in one sentence: its screens, the data it reads and writes, and where that data comes from.
3. Decide where each piece of state lives before writing code. [references/state.md](references/state.md)
4. Lay out the files. [references/structure.md](references/structure.md)
5. Write the model and data first (types, zod schemas, repository, queries), then the view-model hooks, then the views. [references/data.md](references/data.md) · [references/mvvm.md](references/mvvm.md)
6. Add routes, layouts and providers. [references/navigation.md](references/navigation.md)
7. For a whole screen from a SwipeUI kit, wire the kit's adapter to your data instead of rebuilding it. [references/kits.md](references/kits.md)
8. Test the view-models and data, run the typecheck and lint, then audit. [references/testing.md](references/testing.md) · [references/checklist.md](references/checklist.md)
9. Summarise: the files you added, the libraries you assumed, and what you couldn't verify.

**Add a screen to a flow**
Put the route in the flow's existing stack so it inherits the header; give it a view and, if it has logic, a view-model hook. Read the screens around it first and match them.

**Wire a kit to real data**
Start from the kit's mock adapter and replace one method at a time with your repository. [references/kits.md](references/kits.md)

**Review** ("review this", "is this structured right?")
Report two lists: violations a tool or a search can prove (the MCP server's `audit_screen`, the typecheck, lint, the checklist's searches) and observations that are judgement. Give a fix for each. [references/checklist.md](references/checklist.md)

## References (load only what the task needs)

| File                                                       | Load when                                                             |
| ---------------------------------------------------------- | --------------------------------------------------------------------- |
| [references/structure.md](references/structure.md)         | Creating files or folders; deciding where code goes; import rules     |
| [references/mvvm.md](references/mvvm.md)                   | Writing a screen: what the view does, what the view-model hook does   |
| [references/state.md](references/state.md)                 | Any state: local, screen, app-wide, server, persisted, secret         |
| [references/data.md](references/data.md)                   | Talking to an API or storage: repositories, schemas, errors           |
| [references/navigation.md](references/navigation.md)       | Routes, layouts, headers, params, modals and tabs                     |
| [references/kits.md](references/kits.md)                   | Using a SwipeUI kit (Settings, Messaging and the rest) with real data |
| [references/conventions.md](references/conventions.md)     | Naming, TypeScript, exports, comments, styling and motion in code     |
| [references/principles.md](references/principles.md)       | Design decisions in code: what to add, what to leave out              |
| [references/performance.md](references/performance.md)     | Lists, re-renders, animation, images and start-up                     |
| [references/testing.md](references/testing.md)             | What to test and how                                                  |
| [references/checklist.md](references/checklist.md)         | Before calling anything finished; any review                          |
| [examples/profile-feature.md](examples/profile-feature.md) | A complete feature, from route to repository, to copy the shape of    |

**Next:** `swipeui-native-standards` (Pro) for the versions installed; `swipeui-design` for how it looks. Not sure: `swipeui-guide` (Pro).

## Never

- Never fetch, read storage or call a backend SDK inside a view. Views render; view-model hooks and the data layer do I/O.
- Never copy server data into a global store. Server data lives in the query cache; stores hold client state.
- Never load server data in a `useEffect`. Use the data library.
- Never subscribe to a whole store. Select what the component reads.
- Never put a secret in the app bundle, in an `EXPO_PUBLIC_` variable or in plain storage.
- Never add a library, a layer or an abstraction the change doesn't need. Ask before adding a dependency the project doesn't have.
- Never invent an API: a component, prop, hook or library function you haven't read in its source or documentation.
- Never hand-roll UI that a SwipeUI component covers.
- Never call work finished because it compiles. Run the checks and say what you couldn't verify.
