# Authoring and polishing library components

For when the job is a reusable component or a component set, not an app screen. Read [composition.md](composition.md) and [checklist.md](checklist.md) as well; this file adds what is specific to components that other people will configure.

If the project is an app, stop here: don't turn a one-off piece of UI into a configurable component unless the user asks for one.

## Design the API from the behaviours

- **List what the component does, then give each behaviour its own prop** with a sensible default. Not one switch that turns several things on together. Someone should be able to keep the highlight and drop the haptic.
- **Defaults make the bare component correct.** With no props it should look right and do the common thing.
- **Variants are for different jobs or looks,** not for every combination of options. If two variants differ by one behaviour, that is a prop.
- **Controlled and uncontrolled.** Anything with state accepts a value and a change handler, or manages itself with a default value.
- **The component takes data; the application owns it.** Don't invent callbacks or keep state that belongs to the app (completion, usage, cart contents).
- **Every string can be replaced** (a `messages` prop or equivalent), so it can be translated. No hard-coded plurals, currency symbols or date order.
- **Icons and images are props.** A component doesn't ship an icon set or pictures.
- **Presets for common cases** (typed, each field overridable) save callers from rebuilding the same configuration.
- **Keep old props working** when you improve something. A changed default look is a breaking version; an added option is not.
- Document every exported prop, with its default.

## States

Enumerate them before building: rest, pressed, focused, selected, loading, success, failure, disabled, empty, long content, right-to-left, large text, reduced motion. Each is shown inside the component. Async work shows pending for long enough to be seen, then a clear result.

## Specimens

A specimen is the demo that shows the component on its own. It is how people judge it, so it is part of the work.

- **One board per idea,** each a believable scenario rather than a grid of every permutation.
- **The specimen stays clean.** Demo-only controls (Reset, Fail next, feature switches) sit outside it: compact, content-width, centred, one line, with full-size touch targets. The component's own primary action keeps its designed size.
- **No result text under the demo.** If the specimen needs a caption to show that something happened, the component's feedback isn't good enough yet.
- A bounded specimen sits centred on its stage. Tall content scrolls. Overlays keep the screen edge they belong to.
- If the component is shown in more than one place (an app gallery and a web preview), they show the same boards, content and behaviour.

## Two passes

1. **Make it work:** the API, the states, tests for each prop and state.
2. **Look at it and fix it,** as a separate pass: hierarchy, spacing, proportions, clipping, alignment, each state transition, motion part-way through, and whether the demo would convince someone. Compare it side by side with an existing component the project considers finished. Fix what you see before showing anyone.

Scale the second pass to the component. Simple ones need a quick look; complex interaction needs every state walked through.

## Polishing a group

When asked to improve a set of related components:

1. For each one, note its job, what is weak, which states are missing and which real-world examples would make it useful. Note overlaps between components.
2. Reuse the set's shared primitives and whatever the project already treats as its best examples.
3. Propose removals, merges or renames; don't make them unasked.
4. Write a short build sheet per component (use, look, variants, behaviours and props, states, demo scenarios, acceptance), get the plan agreed once, then build.
5. If the visual direction is uncertain, finish one representative component and show it before doing the rest.
6. Present the set together: an overview image per component, what changed, where you departed from the house style and why, and exactly what was and wasn't verified.
