# Init: create a project profile

Goal: a short, accurate record of how this app looks, approved by the user, with as few questions as possible.

## Existing app: infer first

1. **Read before asking.** Collect evidence from the code:
   - the theme file (`swipeui-theme.css`, or `@theme` in `global.css`), a Tailwind, Uniwind or NativeWind config, any `theme.ts`;
   - fonts in use and where they are loaded;
   - spacing and radius values that recur in class names and `StyleSheet` objects (group near-duplicates: 14 and 16 are probably one step);
   - the icon library;
   - navigation: tab bar, header style, how sheets are presented;
   - which SwipeUI items are installed, and which variants the screens use;
   - an existing `DESIGN.md` or `.swipeui/profile.json`. If either exists, this is an update, not a creation: propose changes to it and keep everything else.
2. **Draw conclusions with their evidence.** For each profile field, note the value and what it rests on ("radius 12 on 23 of 27 cards"). Where the code disagrees with itself, report the split instead of picking silently.
3. **Propose a concise profile.** Show, in the conversation:
   - the proposed `.swipeui/profile.json`;
   - a short `DESIGN.md` (tokens, type, spacing, a few lines of rationale);
   - the closest preset and feel, and why;
   - a short list of what you could not determine.
4. **Ask only about the gaps.** One question per real gap, each with a recommended answer taken from the evidence. If nothing is missing, ask nothing.
5. **Write after approval.** Only when the user says yes. Don't change the theme file or run any install as part of init unless the user asks for that too.

## New app: a short brief is enough

When there is no design to read, don't run a long questionnaire. From the user's brief, propose a complete starting profile and let them correct it.

Ask at most these, and skip any the brief already answers:

1. What kind of app is it, and who is it for?
2. Calm, bold or playful?
3. Light, dark or both?
4. Dense or comfortable?
5. How lively should motion be: none, smooth, snappy, springy or bouncy?
6. Is there a brand colour or font to keep?

Map the answers to a preset and a feel (see [house-style.md](house-style.md)), show the proposed profile, and on approval set it up with `npx @swipeui/cli init --theme <preset>`.

If the user just wants a screen and no ceremony, build with stated defaults and offer init afterwards.

## Rules

- Evidence before questions. Every question you ask should be one the code couldn't answer.
- Nothing is written before approval, and nothing existing is replaced.
- The proposal is short enough to read in a minute.
- Say what is inferred and how sure you are; a profile that hides its guesses will be wrong later.
