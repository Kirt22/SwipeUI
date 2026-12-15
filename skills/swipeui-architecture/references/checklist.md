# Check, then report

Run this before calling work finished, and use the same two lists for a review. Scale it to the change: a new component needs the first list for its file; a new feature needs both lists for the whole folder.

## 1. Provable checks

True or false; find them by running a tool or searching the code. Report each with file, line and fix.

| Check                                            | How to find it                                                                                                                                                                                                            |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Types and lint pass                              | The project's typecheck and lint scripts                                                                                                                                                                                  |
| Tests pass                                       | The project's test script, including the new tests                                                                                                                                                                        |
| SwipeUI first                                    | `audit_screen` (`swipeui-first`): React Native `Switch`, `TextInput`, `Pressable`, `Modal`, `ActivityIndicator`, `Text` or `Alert.alert` where a SwipeUI item exists; bottom-sheet, toast, slider or date-picker packages |
| No I/O in views                                  | `audit_screen` (`view-io`); or search views for `fetch(`, `axios`, and imports from `data/`, `services/` or `repositories/`                                                                                               |
| No server data in effects                        | `audit_screen` (`effect-fetch`); or search for `useEffect` bodies that fetch                                                                                                                                              |
| No UI in view-models                             | `audit_screen` (`view-model-ui`); or search `use-*.ts` files for component imports                                                                                                                                        |
| Stores hold client state only                    | `audit_screen` (`store-io`); search stores for `fetch(` or repository imports                                                                                                                                             |
| Stores are read with selectors                   | `audit_screen` (`store-selector`); search for `use…Store()` with no arguments                                                                                                                                             |
| Boundaries are validated                         | Each repository method parses its response with a schema; route params are parsed before use                                                                                                                              |
| No secrets in the app                            | Search for keys and tokens in source, `EXPO_PUBLIC_` variables and persisted stores                                                                                                                                       |
| Imports follow the direction                     | Views don't import `data/`; `shared/` doesn't import `features/`; features import each other only through `index.ts`                                                                                                      |
| Tokens, labels and touch targets                 | `audit_screen`'s design and accessibility groups; the design skill's checklist                                                                                                                                            |
| Names and files                                  | Kebab-case files, `use-*.ts` hooks, `*-screen.tsx` screens, tests beside their files                                                                                                                                      |
| No `any` or non-null assertions without a reason | Search for `: any`, `as any` and `!.`                                                                                                                                                                                     |

## 2. Observations (judgement)

These need reading, not a tool. Mark them as observations, with why they matter and what you'd change.

- **Placement:** is each piece where a new teammate would look for it?
- **Layers:** does every layer earn its place, or is there a service, wrapper or abstraction with nothing in it?
- **State:** does each fact have one home? Is anything copied and kept in sync?
- **States:** does the screen handle loading, empty, error and partial data, each with its own branch?
- **Races:** can a slow response overwrite a newer one, or a double tap write twice?
- **Names:** do names say what things are and do, in the app's own words?
- **Size:** is any file doing two jobs? Any view-model shared by too many screens?
- **Consistency:** does the new feature look like the features beside it, in code and on screen?

## 3. Report

- what you built, and the files in each layer;
- the libraries and defaults you assumed because the project didn't say;
- the checks that pass, and any you couldn't run;
- observations you chose not to act on, and why;
- what wasn't verified: the rendered screen, native behaviour, performance on a device.

```
Violations (provable)
- src/features/profile/screens/profile-screen.tsx:4  view-io  imports ../data/profile.repository  →  call it from use-profile-screen.ts through a query
- src/shared/stores/session.store.ts:12  store-io  fetches the profile  →  a query; keep only userId in the store

Observations (judgement)
- use-profile-screen.ts copies query.data.name into state to edit it. Keep the draft only while editing, and derive the shown name from the query.

Not checked
- Rendered appearance; behaviour on a device.
```
