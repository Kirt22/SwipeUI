# Conventions: how the code is written

Follow the project's existing conventions where they differ; these are the defaults SwipeUI's own code uses.

## TypeScript

- **Strict mode,** with `noUncheckedIndexedAccess`, `noImplicitReturns`, `noFallthroughCasesInSwitch` and `noImplicitOverride` where the project allows.
- **No `any`.** When a value is truly unknown, type it `unknown` and narrow it (a zod schema does this at boundaries). If `any` is unavoidable, add a comment saying why.
- **No non-null assertions** (`value!`). Handle the missing case, or narrow first.
- **`import type`** for types, so imports that are only types disappear from the bundle.
- **Types from schemas:** `type Profile = z.infer<typeof profileSchema>`, so the type and the validation can't disagree.
- **Discriminated unions for states:** `{ status: 'loading' } | { status: 'error'; retry(): void } | { status: 'ready'; … }`, not a bag of booleans.
- **`as const`** for fixed lists and query keys.

## Files and names

- Files are kebab-case: `edit-profile-screen.tsx`, `use-edit-profile-screen.ts`, `session.store.ts`.
- Components are PascalCase, hooks start with `use`, constants that never change are `UPPER_CASE`.
- Name handlers for what the user did (`onRename`, `onPressRetry`) and booleans as questions (`isSaving`, `canSubmit`).
- One main component per file; small private helpers may sit below it.
- Named exports everywhere except the default exports Expo Router needs.

## Components

- Props types are named `<Component>Props` and exported with the component.
- Every exported prop has a doc comment, with `@default` where it has one.
- Accept `className` and `testID` on reusable components, and pass them to the root.
- Controlled and uncontrolled together: `value`, `defaultValue` and `onValueChange` when a component holds a value.
- No business logic in components. A rule with a test belongs in `model/`.

## Styling

- **Tokens only:** colour, radius, font and spacing classes from the project's theme (`bg-primary`, `rounded-card`, `text-foreground`). No raw colours, and no spacing or radii off the scale. The design skill's checklist and the MCP's `audit_screen` check this.
- Merge classes with `cn()`; build variants with class-variance-authority, as SwipeUI's components do.
- Never choose colours by reading the colour scheme; tokens switch with it.
- Restyle SwipeUI components through their props, variants and `className` before editing them.

## Motion and gestures

- Animations run on the UI thread with Reanimated. Ask SwipeUI's `useMotion(role)` for every spring and duration when the project has the motion library; never write literal values.
- Gesture logic lives in a `use-*.ts` hook, not inside the component.
- Respect Reduce Motion and Reduce Transparency.

## Comments

- Explain why, not what: a constraint, a workaround with its reason, a decision a reader would question.
- No commented-out code; it lives in version control.
- TSDoc on everything exported from a feature's `index.ts` or `shared/`.

## Lint and format

- Use the project's ESLint and Prettier setup. Fix warnings rather than disabling rules; when a disable is right, put the reason on the same line.
- Keep React's rules of hooks and, where the project has it, the React Compiler's checks.
- Run the typecheck and lint before calling anything finished.

## Dependencies

- Prefer what the project already has. Ask before adding a dependency, and name it with its purpose and size.
- In Expo apps, install native packages with `npx expo install`, so versions match the SDK.
- SwipeUI items come through `npx @swipeui/cli add`, never by copying their code.
