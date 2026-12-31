# Type and colour

Steps 4 and 5 of the order in [foundations.md](foundations.md#the-order). They come after gaps, corners and edges, and before components.

## Face

- **The system face suits most apps.** It is sharp at every size, covers every language and has good digits.
- **Rounded** fits children, games and habits. **Serif titles** fit reading, journals and food. Use one face, or one for titles and one for the rest. Never three.
- **No font file needed:** iOS has `ui-serif` and `ui-rounded` built in, Android has `serif` and nothing rounded. The theme file names its system face once per platform (`--swipeui-system-sans`); do the same for a serif, `--swipeui-system-serif`, and point `--font-display` at it. Any other face is a file the app has to load: ask first, and check that its digits line up if the app shows money or times.
- Set faces in the theme (`--font-display` for titles and big numbers, `--font-sans` for the rest), never on a component.

## Sizes

| Job                                | Variant                 | Size     | Weight   |
| ---------------------------------- | ----------------------- | -------- | -------- |
| The main number, or a hero's title | `large-title`           | 34       | bold     |
| The screen's title in the content  | `title-1` or `title-2`  | 28 or 22 | bold     |
| A small card's number              | `title-2`               | 22       | semibold |
| A section's heading                | `title-3` or `headline` | 20 or 17 | semibold |
| Row titles, buttons                | `headline` or `body`    | 17       | semibold |
| Supporting text                    | `subheadline`           | 15       | regular  |
| Dates, captions, chart labels      | `footnote`              | 13       | regular  |

- **Four or five sizes and two weights on one screen,** with bold for the first thing only. Count them. A sixth size is usually two jobs that should share one.
- **Levels differ in more than size.** 17 beside 16 reads as a mistake. 17 semibold in near-black beside 15 regular in grey reads as two jobs.
- **The first thing is about twice its own label:** 34 over 15.
- **One number can be the picture.** When people open the screen for it (a charge, a temperature, the minutes left), draw it at 72 to 104 with its unit at under half of that, and let nothing else pass 22.
- **To make something quieter,** lower its colour first (`text-muted-foreground`), then its weight, then its size.
- **Quieten the parts of a number that aren't read:** cents, units and symbols keep the line and lose the ink. `$18,264` strong, `.50` muted.
- Digits that change or stand in a column are tabular. A `slot-text` starts in the mono face, small: a headline number's `textClassName` takes `font-display`, `text-large-title`, `font-bold`. Lines of reading text hold 40 to 60 characters.
- Sentence case everywhere. An all-caps label over a heading is a template tell.

## Colour

**Take it off first.** Draw the screen in the theme's neutrals: pale ground, white cards, near-black text and icons, one grey for supporting text. If you can't tell what comes first without colour, fix the sizes, not the colour.

**Then give it back, in one of two ways:**

1. **One large pale card.** The first thing on the screen gets the colour as its fill, with dark text on it. Nothing else is bright. It suits a screen with one clear subject: today, the next trip, the lesson you're on.
2. **Two to four small spots,** each with a meaning you can say: it went up, start here, add. It suits a screen of equal blocks.

A second, softer colour of another hue may mark the one block that needs attention, such as what is overdue.

- **Say why.** Finish "it is lime because…" for each coloured thing.
- **Not on** row icons, headings, borders, every button, or labels that are plainly tappable already.
- Charts use the `chart-` tokens and don't count as spots. Status colours mean their status and nothing else.
- **Icons from a library** take a `color` prop, so a class does nothing on a phone. Wrap one once, `withUniwind(Bell)`, and pass `colorClassName="accent-foreground"`: Uniwind's prefix, then the token's name.
- **A bright fill carries dark text** of its own hue. White on lime, yellow or a pale blue can't be read.
- **On a coloured card** the button is filled with the card's text colour and labelled in the ground's. Supporting text is the card's own text colour, softened, never grey.

| Part                    | Class                                       | Light                              | Dark                               |
| ----------------------- | ------------------------------------------- | ---------------------------------- | ---------------------------------- |
| Ground                  | `bg-background`                             | Pale, with a hint of the app's hue | Near-black, with the same hint     |
| Cards                   | `bg-card`                                   | White                              | One step lighter than the ground   |
| Titles, icons           | `text-foreground`                           | Near-black                         | Near-white                         |
| Supporting text         | `text-muted-foreground`                     | A grey that still passes           | A grey that still passes           |
| The one action          | `bg-primary` with `text-primary-foreground` | The brand's colour, or near-black  | The brand's colour, or near-white  |
| The bright card or spot | `bg-accent` with `text-accent-foreground`   | Light and clear                    | A card deep, a small spot the same |

Grounds that work: `#F2F3F6` for cool subjects, `#F5F3EF` for warm ones, `#F0F2EC` for green ones.

## Dark mode

Compose it; don't invert. The ground is near-black with the same hint of hue. Each surface that sits higher is a little lighter: ground, card, sheet. Shadows do nothing here, so the fill does the separating. Bright colours come down slightly.

A whole card in a bright colour glares at night. Give `accent` a deep tone of its hue there, and light text. Small spots may stay bright.

## Contrast

Text needs 4.5:1 against what is really behind it. Text of 24 and up, bold text of 19 and up, and icons that carry meaning need 3:1. Check supporting text on the coloured card and in dark mode: those are the pairs that fail.

## Where the colours come from

1. The user's brand or the project's theme, as it is. A lone blue or purple typed into one screen is neither: it is what the tool that made the screen puts everywhere.
2. A SwipeUI palette that suits the subject ([palettes.md](palettes.md)).
3. The preset nearest to the subject ([house-style.md](house-style.md#themes)), with `accent` and its foreground changed in both schemes if its wash is too faint to lead a screen.

**In an app with no design yet, choose the look yourself.** That is one whose theme file still holds the preset's values and which has no screens, or only the one you are refining. Waiting for a yes there leaves a default nobody chose. Set corners, ground, cards, shadow and the bright colour in the theme file, in light and in dark, and show every line. In any other app, show the change first and write it after a yes.

## What looks generated

Purple-to-blue gradients. Glows. Emoji for icons. The brand colour on every icon, link and edge. A grey outline and a grey shadow on the same card. Coloured text for something that is only information.
