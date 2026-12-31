# The project profile

The project's own design is the top layer. This file covers where it lives, how to read it and how to resolve conflicts.

## Order of precedence

1. **What the user says in this request.** Including "ignore the profile for this one".
2. **Recorded exceptions and preferences** in `.swipeui/profile.json` (`learned` entries, preferred variants) and the rationale in `DESIGN.md`.
3. **The project's design system as the code shows it:** the theme file's tokens, the fonts, the spacing and radius scale, existing components and screens, the brand.
4. **SwipeUI house style,** only for whatever the first three leave open.

When two layers disagree, the higher one wins, quietly. Don't lecture the user about a house default they chose not to follow. Mention a conflict only when it has a cost they may not have seen (a contrast failure, a touch target under 44pt on iOS or 48dp on Android, a pattern that breaks on a small phone), and mention it once.

If a request contradicts the recorded profile ("make this one screen dense" in an app whose profile says comfortable), do it for this request and leave the profile alone. Offer to record it only if the user says it should apply from now on.

## The files

All three are plain files committed to the user's repository, so changes show up in review.

| File                      | What it holds                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DESIGN.md`               | Tokens, type, spacing, the finished screens' [sheet](foundations.md#the-sheet) and the reasons, in prose and tables, in the open DESIGN.md format |
| `.swipeui/profile.json`   | The machine-readable profile (below)                                                                                                              |
| `.swipeui/generated.json` | Which files the skill generated, from which items and variants, at which commit. Used only by `learn`                                             |

`.swipeui/profile.json`:

```json
{
  "version": 1,
  "theme": { "preset": "cupertino", "extraPresets": [] },
  "style": {
    "density": "comfortable",
    "motion": "springy",
    "haptics": true,
    "glass": "navigation-only"
  },
  "navigation": {
    "tabBar": "native-tabs-preset",
    "header": "header-search",
    "sheet": "sheet"
  },
  "preferredVariants": { "paywall": "paywall-plan-picker" },
  "learned": [
    {
      "statement": "Prefers tighter list rows: py-2 rather than py-3.",
      "context": "list-row",
      "scope": "app",
      "confidence": 0.6,
      "evidence": ["a1b2c3d"],
      "createdAt": "2027-02-03"
    }
  ]
}
```

- `theme.preset` names the base preset in the project's theme file. `style.motion` is a feel: `smooth`, `snappy`, `springy`, `bouncy` or `none`.
- `learned` holds preferences and approved exceptions. Each has a plain statement, where it applies (`context`), how far (`scope`: the app, a screen type or one component), a `confidence` from 0 to 1 and its `evidence`. Something the user stated outright has confidence 1 and their words as evidence.
- Item and variant names in the profile must exist in the catalogue. If one doesn't, say so instead of guessing what was meant.

## Reading a project that has no profile

Most projects won't have these files. Read the design from the code instead, and build with it:

- the theme file (`swipeui-theme.css`, or the `@theme` block in `global.css`) for colours, radii and fonts;
- a Tailwind, Uniwind or NativeWind config, or a `theme.ts`, if styles live there;
- two or three existing screens for spacing rhythm, density, header and navigation patterns;
- `components/` for the project's own buttons, cards and inputs. These outrank SwipeUI equivalents the user hasn't asked for.

Say which values you inferred and which house defaults you fell back on. Offer the `init` workflow once; don't insist.

## Writing rules

- **Never write or change any of the three files without showing the exact change and getting approval.** This includes "small" fixes.
- **Never replace an existing `DESIGN.md` or profile.** Propose edits to it. If it is malformed, say what is wrong and ask.
- **Preserve what you don't understand.** Unknown fields, hand-written sections and comments stay.
- **Keep contradictions visible.** If new evidence disagrees with a recorded preference, show both and let the user choose; don't silently replace the old one.
- Nothing leaves the machine. The profile is local; the skill sends it nowhere.
