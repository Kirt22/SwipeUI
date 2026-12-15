# Palettes: starting an app's colours from a SwipeUI palette

A SwipeUI palette is five colours, listed as its collection's slides print them: a dark collection darkest first (base, surface, muted, accent, highlight), a light collection lightest first (pale, soft, mid, strong, vivid). A gradient collection's palettes are four colours instead, the gradient its slides show: from, via, via and to. A colour set is four colours in its slide's own order, one of them its main colour. It is not a preset. It changes a theme's colours and nothing else: corners, type and motion stay as they are. Palettes are free, and new collections arrive often, so their colours live on the website, not in this skill.

## Where the colours are

- **Every palette**, with its colours and its collection's mood: <https://swipeui.app/palettes.md>.
- **One palette's exact theme code**, for light and dark: add `.md` to its page, for example <https://swipeui.app/palettes/minimal-spectrum/void.md>. It has the lines for `swipeui-theme.css` and the same values as `ThemeProvider` overrides.
- **A prompt from a palette page** names the palette as `<collection>/<palette>` and links its `.md` page.

Read the palette's `.md` page before you write anything. If you can't open it, ask the user to copy the palette's theme code from its page and paste it. Never work the values out from the printed colours: the schemes are computed (tinted surfaces, contrast adjustments, a gradient's extra step) and you won't match them.

## What the colours do

| Dark collection | In the dark scheme                  | Light collection | In the light scheme                  |
| --------------- | ----------------------------------- | ---------------- | ------------------------------------ |
| Base            | Screens and bars                    | Pale             | Screens                              |
| Surface         | Cards, sheets and secondary buttons | Soft             | Secondary buttons and the glass tint |
| Muted           | Borders, fields and quiet text      | Mid              | Borders and charts                   |
| Accent          | Buttons, focus and the active tab   | Strong           | Fields                               |
| Highlight       | Text tint and chart highlights      | Vivid            | Buttons, links and the active tab    |

The other scheme comes from the same colours. A dark palette's light scheme has near-white surfaces tinted with the palette, the base colour for text, and a primary colour that keeps WCAG AA contrast. A light palette's dark scheme has a deep shade of its vivid colour for screens and its palest colour for text.

A gradient palette's colours keep their places' names (from, via, to), and its `.md` page gives the role each one takes. Sorted dark to light, a dark gradient's darkest colour is the screen and its brightest the accent; a pale one's palest is the screen and its deepest the buttons; one in between gets a deep shade of its darkest colour as the screen. Its page also has the gradient as CSS (`linear-gradient(180deg, …)`), for a background or a hero.

A colour set's colours are named by what its theme does with each, and its `.md` page lists them in the slide's order:

| Role      | In an app                                   |
| --------- | ------------------------------------------- |
| Primary   | Its main colour: buttons, links, active tab |
| Secondary | Secondary buttons in light mode, and charts |
| Tertiary  | Charts                                      |
| Dark      | Text in light mode, screens in dark mode    |
| Light     | Screens in light mode, text in dark mode    |

Both schemes come from the set. One without a very dark or a pale colour gets a shade of its main colour in that colour's place. A set named after a well-known app gives its colours only: never put that app's name or logo in the user's app.

## Adding a palette

1. Find the project's `swipeui-theme.css` (imported once from `global.css`). Its base preset's colours are inside `@variant light` and `@variant dark`; each other installed preset has its own pair, such as `@variant cinema-light` and `@variant cinema-dark`. Change the pair the app uses.
2. Replace only the matching `--color-*` lines, and the `--swipeui-material` line for a glass palette. Keep every other line, the `swipeui:theme` markers and the non-colour tokens. The CLI's `theme set` keeps edited values.
3. Keep success, warning, info, destructive and the scrim. A palette never sets them.
4. Show the diff and write only after the user says yes: the theme file is theirs.
5. To switch palettes at runtime (a theme the user picks, say), pass the same values as `ThemeProvider` overrides, from the same page.
6. Components keep reading tokens. Never hard-code a palette's hex values in a component.
7. Look at text on the background, a card and a primary button in both schemes. Every palette passes WCAG AA on its own surfaces; the project's own surfaces may not.

## Glass palettes

A glass collection's `.md` page says so, and its theme code sets `--swipeui-material: glass;` in both variants.

- With the Pro `glass-theme` item installed, wrap the app in `GlassThemeProvider`, as the page's ThemeProvider code shows: every SwipeUI surface becomes glass tinted by the palette, with the item's fallbacks.
- Without it, the line changes nothing and surfaces stay solid. Say so, and offer the free `glass-surface` item for the user's own glass surfaces.
- Glass needs something behind it, such as a photo, artwork or a colour. Over a flat screen it reads as a plain tint.

## When the user asks for a palette

Read <https://swipeui.app/palettes.md> and suggest two or three, each with its name, its collection and its colours, chosen for the app's mood. Say that it changes colour only. If the project already has a brand colour, a palette is a starting point: keep the brand colour as the accent unless the user chooses otherwise, and check its contrast against the palette's surfaces.
