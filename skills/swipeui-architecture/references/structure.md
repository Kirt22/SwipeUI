# Structure: where code goes

Group by feature first, then by layer. Code for one feature lives together; only truly shared code goes in shared folders. If the project already has a layout, follow it and skip this file.

## The layout

```
src/
├─ app/                        Expo Router routes only: thin files that render a feature screen
│  ├─ _layout.tsx              root providers and the root Stack
│  └─ (tabs)/profile/
│     ├─ _layout.tsx           this stack's header, set once for every screen in it
│     ├─ index.tsx             <ProfileScreen onEdit={() => router.push('/profile/edit')} />
│     └─ edit.tsx
├─ features/
│  └─ profile/
│     ├─ screens/              views: profile-screen.tsx, edit-profile-screen.tsx
│     ├─ components/           views only this feature uses
│     ├─ hooks/                view-models: use-profile-screen.ts, use-edit-profile-screen.ts
│     ├─ data/                 I/O: profile.repository.ts, profile.queries.ts
│     ├─ model/                types, zod schemas and pure rules: profile.ts
│     └─ index.ts              what other features and routes may import
├─ shared/
│  ├─ api/                     the HTTP client: base URL, auth header, error mapping
│  ├─ stores/                  app-wide Zustand stores: session.store.ts, preferences.store.ts
│  ├─ components/              the app's own shared UI, built from SwipeUI components
│  ├─ hooks/                   cross-feature hooks
│  └─ lib/                     pure helpers: formatting, dates
└─ components/swipeui/         installed by the SwipeUI CLI; yours to edit
```

- `components/swipeui/` sits wherever the CLI put it (`components/swipeui/` or `src/components/swipeui/`, following the project's path alias). Never move it: the CLI and `outdated` look for it there. Keep the `// swipeui:<item>@<version>` line at the top of each file.
- A feature with one screen and no data can be one folder with two files. Add `data/`, `model/` or `hooks/` when the feature has something to put in them.
- `src/` is optional. Without it, the same folders sit at the root.

## Who may import whom

| From                                         | May import                                                                               | Never imports                                     |
| -------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `app/` (routes and layouts)                  | a feature's `index.ts`, `shared/`, `components/swipeui/`                                 | a feature's internals, repositories               |
| `features/<f>/screens`, `components` (views) | its own view-model hooks, its own components, `shared/components`, `components/swipeui/` | `data/`, `shared/api`, stores' internals, `fetch` |
| `features/<f>/hooks` (view-models)           | `data/`, `model/`, `shared/stores`, `shared/hooks`, `shared/lib`                         | components, `react-native` views                  |
| `features/<f>/data`                          | `model/`, `shared/api`, storage                                                          | React components, stores                          |
| `features/<f>/model`                         | nothing but other pure modules and zod                                                   | React, I/O, storage                               |
| `shared/`                                    | other `shared/` folders, `components/swipeui/`                                           | `features/`                                       |
| one feature                                  | another feature's `index.ts` only                                                        | another feature's internals                       |

The direction is always inward: views depend on view-models, view-models on data and model, and the model on nothing. Breaking it is how a screen ends up impossible to test or change. The SwipeUI MCP server's `audit_screen` flags the two most common breaks: a view doing I/O (`view-io`) and a view-model importing UI (`view-model-ui`).

## Names

| Kind            | File                                           | Export                                         |
| --------------- | ---------------------------------------------- | ---------------------------------------------- |
| Screen view     | `profile-screen.tsx`                           | `ProfileScreen`                                |
| Component       | `avatar-row.tsx`                               | `AvatarRow`                                    |
| View-model hook | `use-profile-screen.ts`                        | `useProfileScreen`                             |
| Store           | `session.store.ts`                             | `useSessionStore`                              |
| Repository      | `profile.repository.ts`                        | `createProfileRepository`, `ProfileRepository` |
| Queries         | `profile.queries.ts`                           | `profileQueries`, `useUpdateName`              |
| Model           | `profile.ts`                                   | `Profile`, `profileSchema`, pure functions     |
| Test            | next to its file: `use-profile-screen.test.ts` |                                                |

Files are kebab-case; components are PascalCase; hooks start with `use`. One main component per file. Named exports, except where Expo Router needs a default export (routes and layouts).

## Barrels

A feature's `index.ts` exports only what routes and other features need: its screens and, rarely, a hook. Don't add barrels inside a feature or in `shared/`; import files directly, so dependencies stay visible and bundles stay small.

## When the project already differs

- **Layer-first apps** (`screens/`, `hooks/`, `services/` at the root): keep that layout and apply the same import rules between layers.
- **React Navigation instead of Expo Router:** the `app/` role moves to `navigation/`, one file per navigator, and screens still come from features. See [navigation.md](navigation.md).
- **Monorepos:** shared code may already live in packages. Put app code in the app; don't create a package for one feature.
