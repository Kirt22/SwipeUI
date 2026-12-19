# Effects

The Effects group draws motion over a screen: confetti for a moment worth celebrating, fireworks for the biggest ones, snow for a winter mood. Effects are decoration: they fill their parent, take no touches, are hidden from screen readers and run on the UI thread, so nothing about the screen's meaning depends on them.

## Choosing an effect

- **One effect per moment.** Never put confetti and snow on the same screen, and never stack two effects to make one "bigger".
- **Celebrate what people did, not what the app did.** Confetti is for a goal reached, a streak kept, a first order placed or a flow finished. Saving, sending and syncing get a Toast.
- **A mood that lasts is snow; a moment that ends is confetti or fireworks.** Snow loops until the screen leaves; confetti and fireworks play once and stop.
- **Confetti on light, fireworks on dark.** Fireworks read on a dark surface (a night greeting, a dark hero); on a busy light screen use confetti.
- **Keep it rare.** An effect seen every day stops meaning anything. Seasonal snow belongs on one screen, with a way to turn it off.
- **Say it in words too.** The effect is hidden from screen readers and disappears under Reduce Motion, so the screen must state what happened ("Goal reached") on its own.

## Confetti (`confetti`)

A burst of paper rectangles, dots and strips in the theme's chart colours that tumble, drift and fade over about four seconds.

- Put `<Confetti />` last inside the screen or card it celebrates, so it draws on top. Clip that container if the pieces should stay inside it.
- Fire it with `trigger`: a new truthy value fires a burst, and a truthy value on mount fires once (`trigger={done}`, or a number you count up). Or use a ref: `ConfettiHandle` has `fire()` and `stop()`.
- `variant`: `top` showers across the width (a goal reached), `bottom` fountains up from the bottom centre and rains back (a streak, a reward), `corners` fires two cannons inwards from the top corners (an order placed, a flow finished).
- `count` defaults to 60 and is capped at 120; a full-screen `top` shower reads best at 80 to 100. Bursts join each other, never past 120 pieces in flight.
- `tones` picks theme colours (`chart-1` to `chart-5` by default, or `primary`, `success`, `info`, `warning`, `destructive`, `foreground`); `shapes` picks `rect`, `circle` and `strip`. Never pass raw colours.
- `onDone` runs when a burst lands, and at once under Reduce Motion, which draws nothing. Move on after the burst with `onDone`, not a timer.
- `speed`, `seed`, `active` and `motion` tune playback.

```tsx
<View className="flex-1">
  <GoalSummary />
  <Confetti trigger={goalReached} onDone={showNextStep} />
</View>
```

## Fireworks (`fireworks`, Pro)

Shells in the theme's chart colours that climb on a streak, burst with a soft flash and throw out stars whose tails droop and burn out, a few crackling at the end. A show lasts about five seconds.

- Put `<Fireworks />` first inside a dark, clipped container so the content draws over it, or last to burst in front.
- `variant`: `show` launches `shells` (1 to 5, default 4) one after another across the width, for an occasion; `single` sends up one large shell, for a personal win.
- Start it with `trigger` (as Confetti) or a ref (`fire()`, `stop()`); never more than ten shells are in the air.
- `stars` (12 to 80; 44 in a show, 72 single), `trail`, `flash` and `crackle` tune each shell; `tones` picks one theme colour per shell in turn.
- `onDone` runs when the last star is out, and at once under Reduce Motion, which draws nothing.

```tsx
<View className="flex-1 bg-background overflow-hidden">
  <Fireworks trigger={midnight} onDone={showGreeting} />
  <Greeting />
</View>
```

## Emoji rain (`emoji-rain`, Pro)

Emoji, or any node such as an icon, at three depths: far pieces smaller, slower and fainter, each swaying and rocking. It plays once, for about five seconds. Use it when the pieces should say what the moment is: cakes and balloons for a birthday wish, hearts for thanks.

- `variant`: `rain` falls from above across the width; `burst` throws the pieces up in a fan from `origin` (shares of the field, `{ x: 0.5, y: 1 }` by default) and lets them fall. Put a burst's origin on the button that sent it.
- `items` (three to five), `count` (28, at most 48), `size` (40), `depth`, `sway` and `tumble`; start it as Confetti, with `trigger` or a ref (`fire()`, `stop()`).

```tsx
<EmojiRain variant="burst" items={['❤️', '💖']} origin={{ x: 0.5, y: 0.9 }} trigger={thanks} />
```

## Sparkles (`sparkles`, Pro)

Gold four-point stars that twinkle around one element, on a band round its edge and never over its centre. It wraps its content and takes its place in layout; the stars draw up to `outset` (8) points beyond it, so keep that room unclipped.

- `variant`: `ambient` twinkles for as long as it shows, three or four stars at a time; `once` keeps still until `trigger` or a ref's `fire()` opens every star together in a flourish.
- `count` (6 to 10, default 8), `size` (half the content's shorter side, 14 to 24), `glow`, `spin`, and `tones` or `palette` to change the gold. One element per screen: an upgrade button, a new badge, a level reached.

```tsx
<Sparkles className="self-center">
  <Button onPress={upgrade}>Upgrade to Plus</Button>
</Sparkles>
```

## Snowfall (`snowfall`)

Snow at six depths, small and slow behind, large and swaying in front. It loops until the screen leaves.

- Put `<Snowfall />` inside a container with `overflow-hidden` and the radius of the surface it covers. Last falls in front of the content, first falls behind it.
- `intensity`: `gentle` (about 60 flakes in view), `steady` (110, the default), `heavy` (160), or a flake count from 20 to 160. Keep `heavy` for short, seasonal moments.
- `wind` from -1 (left) to 1 (right) slants the fall.
- Colours come from `snowfall-palette.ts` (blue-grey on light screens, white on dark). Override with `palette`, never with classes.
- `reducedMotion`: `hidden` (default) draws no snow under Reduce Motion; `still` holds the flakes in place.
- It pauses by itself off screen and in the background.
- Snow over dense text, forms or lists makes them harder to read: put it behind a hero, a greeting or a forecast instead.

```tsx
<View className="overflow-hidden rounded-card bg-card p-6">
  <Forecast />
  <Snowfall intensity="gentle" wind={0.2} />
</View>
```

## Building your own effect (`effects-core`)

The free `effects-core` lib is what every effect is built on:

- `useEffectClock({ active, motion, speed, loop, onDone })` runs the ambient motion role, looping or once, pausing off screen, and reports Reduce Motion.
- `createRandom(seed)` and `seededSpecs(count, seed, build)` give the same pieces for the same seed, so nothing jumps between renders. Never call `Math.random` in render.
- `buildDashField` draws many dots as dashes along a few SVG paths, so one animated value moves a whole batch; `dashOffset(phase, travel)` loops it seamlessly.
- `EFFECT_TONE_CLASS` maps a tone to a whole class name (`bg-chart-1`). Never build class names from strings.
