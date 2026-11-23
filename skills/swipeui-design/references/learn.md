# Learn: update the profile from the user's edits

Run this only when the user asks ("learn from my changes", "update the profile from what I edited"). It never runs on its own, and nothing is learned in the background.

## Steps

1. **Find the deliberate edits.** Compare the files the skill generated (listed in `.swipeui/generated.json`, with the commit they were generated at) with their current versions. If that file doesn't exist, ask the user which changes or commits to look at; don't sweep the whole repository.
2. **Extract structured changes,** not prose impressions:
   - a token swapped for another;
   - a variant or prop changed;
   - spacing or radius moved along the scale;
   - a component replaced with a different one;
   - an element removed or added.
3. **Filter.** Most diffs are not preferences. Leave out:
   - bug fixes, renames, refactors and formatting;
   - content changes (copy, data, images);
   - changes forced by a feature (a new field added to a form);
   - one-off adjustments the surrounding code explains.
     When unsure, list it under "not sure" rather than counting it.
4. **Write each candidate as a scoped preference:**
   - one plain sentence ("Prefers text buttons for secondary actions in footers");
   - `context` (which kind of element) and `scope` (the app, a screen type, or one component). Use the narrowest scope the evidence supports;
   - `evidence`: the files and commits it came from;
   - `confidence`: one occurrence is low (around 0.3 to 0.5); the same change in several independent places is higher; something the user states outright is 1.
5. **Compare with what is recorded.**
   - Supports an existing entry: propose raising its confidence and adding the evidence.
   - Contradicts one: show both, with their evidence, and ask. Never overwrite silently, and never delete the old entry on your own; lowering confidence is a proposal too.
   - Conflicts with a house default: nothing to resolve. The project wins.
6. **Propose, then wait.** Show the exact additions and edits to `.swipeui/profile.json` (and to `DESIGN.md` if a token or rule changed). Apply only what the user approves. They can accept some and reject others.
7. **Record.** After applying, update `generated.json` so the same edits aren't proposed again.

## What to say

```
From your edits since a1b2c3d I'd propose:

1. Prefers tighter list rows (py-2, was py-3). Scope: app. Confidence 0.6.
   Evidence: settings.tsx, inbox.tsx, profile.tsx all changed the same way.
2. Uses the outline button for secondary footer actions. Scope: footers. Confidence 0.4.
   Evidence: checkout.tsx only.

Conflict: the profile says density "comfortable" (set at init). Item 1 points the other way.
Keep both as they are, or change density to "compact"?

Not sure (not proposing): the header change in home.tsx looks like a one-off.

Apply 1, 2, both or neither?
```

## Rules

- A single edit is weak evidence. Say so in the confidence; don't round up.
- Scope narrowly. An edit to one paywall is not an app-wide rule.
- The profile changes only on an explicit yes.
