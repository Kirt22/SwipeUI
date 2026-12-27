# Composition

How to arrange a screen or a component so it reads at a glance. This is method, not style; apply it inside whatever design system the project uses.

## Start from the purpose

Write one sentence: who is here, what they came to do, and the one action that completes it. Everything on the screen either serves that sentence or goes.

Where the project leaves the look open, the subject decides its character: what the app is about, who uses it and the job they do. A children's drawing app and a trading app shouldn't look alike. Design with the app's real content, not stand-ins ([writing.md](writing.md#placeholder-content)).

## Hierarchy

- **One primary action.** Give it the strongest treatment on the screen and a size that fits its job (a checkout button can be full width; a filter chip can't). Everything else is visibly secondary: quieter fill, smaller, or text only.
- **Three levels of text are enough** for most screens: a title, body, and supporting text. If you need a fourth, the screen is probably two screens.
- **Order by importance, then by sequence.** What the user needs first goes at the top or within thumb reach at the bottom, depending on whether it is read or tapped.
- If two things compete for attention, decide which one wins and demote the other. Don't make both bold.

## Grouping

- Things that belong together sit closer to each other than to anything else. Spacing does most of the grouping; reach for a surface only when spacing isn't enough.
- **A card is for a group.** Content with several parts, or a short workflow, reads well on one shared surface. A single value, a status dot or a lone field doesn't need a container.
- One level of nesting. A card inside a card inside a sheet is a sign the structure is wrong.
- Align to a small number of edges. Labels, controls and messages that belong together share an axis: if a control is centred, its label and message are centred with it; if it fills the width, they start at its leading edge.

## Density and proportion

- Size things to their content. Avoid tall minimum heights "for balance"; empty space inside a control reads as unfinished.
- Compact visuals, generous targets: a 32pt pill can still have a 44pt (iOS) or 48dp (Android) touch area.
- Remove chrome that repeats what is already obvious: a title that restates the trigger, a Close button on something that dismisses by swipe or tap-outside, a check mark on a card that is already highlighted.
- Keep geometry steady. Reserve width for values that change and keep labels on one line, so nothing jumps when state changes.

## Every mark means something

A divider, number, badge, coloured edge or label tells people something about the content. If it doesn't, leave it out.

- Number things only when order matters, such as onboarding steps or a delivery's progress. A list of features isn't a sequence.
- A badge shows a real count or status. A coloured edge marks one meaning, such as unread or overdue, and nothing else.
- One accent colour carries the actions, as the preset or palette sets it. Status colours (success, warning, destructive) mean only their status; don't add a second accent for variety.
- One icon family across the app: the project's, or the one its SwipeUI components use. Where an icon's meaning would have to be guessed, use a word.

## One standout moment

Pick one thing people will remember the screen by, such as the cover art on a player, the total that rolls in at checkout or the confirm that fills under a thumb, and keep the rest calm. Before you finish, take away one element the purpose sentence doesn't need.

## Template tells

Generated screens drift to the same defaults, whatever the app. Each is fine when the project or the subject asks for it; none belongs on a screen only because it's the default:

- the same card for every kind of content, or a card around every section;
- big numbers with tiny labels at the top of every screen;
- a gradient wash or glowing blob behind content as decoration;
- every section or row sliding or fading in as the screen opens;
- a pulsing dot or "Live" badge on something that isn't live;
- one word of every title picked out in another colour or weight;
- an all-caps label above every heading, or an arrow on every button;
- one corner radius and one soft shadow on everything, whatever its role.

If a region would come out the same for any other app, rework that region.

## States are part of the design

Decide these before building, not after:

| State        | The question                                                                                              |
| ------------ | --------------------------------------------------------------------------------------------------------- |
| Loading      | What holds the layout while data arrives? A skeleton that matches the final shape beats a centred spinner |
| Empty        | What does the user do next? Say it and offer the action                                                   |
| Error        | What failed, and how do they retry? Show it where the failure happened                                    |
| Disabled     | Why, and what enables it?                                                                                 |
| Long content | Longest name, biggest number, a translated label. Does it wrap, truncate or scroll, on purpose?           |
| Success      | How does the user know it worked without reading a message elsewhere?                                     |

**Feedback belongs in the component that caused it.** A button that saves shows saving and saved on the button. Don't add a status line somewhere else to report what a control did.

## Screen structure

- **One glass header for every app screen.** Header search (`header-search`): a glass circle button at the start (back, or close on a flow's first screen), the title centred, a glass circle button at the end (the screen's one top action). Never give a screen its own top block, such as a date over a large title; that goes in the header's centre. It keeps the top of the app minimal ([header.md](header.md)).
- The screen root owns safe-area padding; components inside don't add it again.
- Scroll the content, pin the primary action when the task needs it reachable.
- Lists: one row style per list, consistent leading and trailing slots, separators or spacing but not both.
- **Row subtitles only when needed.** Give a row a subtitle only when its title alone can't say what the row does. "Notifications", "Appearance" and "Privacy policy" need none; "Hide previews" may need "Message text stays off the lock screen".
- Sheets: for choosing or editing in context. Keep their chrome minimal.
- **Confirm with the right weight.** A risky choice that has a safer alternative ("Delete chat", where Archive would also do) asks in a minimal bottom sheet: the question, what happens, and both choices. A simple yes or no, such as Sign out, uses a compact dialog.

## Then check it

Composition isn't done until you have looked at it. Go to [checklist.md](checklist.md).
