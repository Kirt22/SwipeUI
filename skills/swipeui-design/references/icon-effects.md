# Icon effects

An icon effect is an icon that performs when it is tapped: a heart swallows a drop, a message folds into a plane. For confetti, fireworks and snow, see [effects.md](effects.md). For an icon that turns into another, such as menu to close, use `icon-morph`.

## When an icon should perform

- **One for each screen that matters.** Spend it on what the screen is for: the like on a post, the send button in a chat.
- **The same one every time.** One like for the whole app, never one for each post.
- **Still icons everywhere else.** Back, search, menus, tabs, settings and anything that only informs.
- **Never beside bad news,** and never as the only sign that something worked: say it too.
- **Never on its own.** It answers a tap or real work, and never loops.
- **The icon is the whole show.** Nothing flies off it: no ring of dots, sparkles or strokes.

## Which effect for which job

`gulp` and `ring` are free, in `icon-effect`. The others are Pro, one item to an icon. Start with the first name in each line.

- **A like:** `gulp`, or one heart from `like-effects`.
- **Alerts on or off:** `ring`; from `bell-effects`, `rooster` for good news, `wakeUp` for an alarm.
- **Saving,** `bookmark-effects`: `ribbon`; `storybook` for stories, `bookworm` for reading, `filing` for receipts, `zip` for offline pages, `squirrel` for deals put by.
- **A favourite,** `star-effects`: `comet`; `starfish` for places and people, `mint` for earned ones, `constellation` for nights, `throwingStar` for matches, `cookie` for recipes.
- **A thumbs up,** `thumb-effects`: `highFive`; `thumbkin` for thanks, `stamp` for an approval.
- **An upvote,** `upvote-effects`: `boost`; `geyser` for questions, `sprout` for ideas, `elevator` for rankings and roadmaps, `highStriker` for contests, `weightlifter` for efforts.
- **A repost,** `repost-effects`: `relay`; `cassette` for music, `boomerang` for photos and links, `hamster` for a playful feed, `spinCycle` for neighbours' boards, `linkingRings` for reveals.
- **A comment,** `comment-effects`: `chatter` in a group; `typewriter` for reviews, `fishbowl` for a live chat.
- **Following,** `follow-effects`: `duo` for friends; `nestingDoll` for makers, `spotlight` for artists.
- **A place,** `place-effects`: `touchdown`; `treasure` for a find, `globe` for travel.
- **Sending,** `send-effects`: `foldAndFly`; `carrier` for invitations, `bottle` for slow sends.
- **Downloading,** `download-effects`: `splash`; `parachute` for something awaited, `bricks` for many parts.
- **Adding to a bag,** `bag-effects`: `toss`; `hungry` for food, `grocer` for groceries.
- **Deleting, with an Undo,** `bin-effects`: `crumple`; `shredder` for private papers, `vanish` for clearing a list.
- **Locking,** `lock-effects`: `latch`; `watchdog` for a home, `vault` for money.
- **Hiding text,** `eye-effects`: `blink`; `peekaboo` for a surprise, `blinds` for a whole card.
- **A microphone,** `mic-effects`: `waveform` for recording; `parrot` for speech, `micDrop` for a stage.
- **A camera,** `camera-effects`: `shutter`; `telescope` for a scanner, `instant` for a memory.
- **Ticking off,** `check-effects`: `brush`; `dominoes` for the last one, `gymnast` for a workout.
- **A day of a streak,** `streak-effects`: `strike`; `dragon` for learning, `campfire` for a group, `torchbearer` for training, `marshmallow` for a smile, `flambe` for cooking.
- **Opening a reward,** `gift-effects`: `unwrap`; `carousel` for a present, `stowaway` for a surprise, `jackInTheBox` for mystery prizes, `pinata` for parties, `snowGlobe` for winter.
- **Dark mode,** `dark-mode-effects`: `eclipse`; `nightcap` for bedtime, `pullCord` for a lamp, `sunset` for calm apps.
- **Speaker,** `speaker-effects`: `gramophone` for music; `subwoofer` for games, `bullfrog` for playful clips, `cork` for calls.
- **Play and pause,** `play-effects`: `clapperboard`; `curtainUp` for films, `startLights` for workouts, `windUp` for children.
- **Copying,** `copy-effects`: `photocopier`; `cellSplit` for shared codes, `mirror` for addresses, `paperDolls` for recipes.
- **Saving a date,** `calendar-effects`: `tearOff`; `splitFlap` for departures, `birthday` for birthdays, `advent` for daily treats.
- **The app's own icon:** `gulp` with `icon`.

The hearts are `hatch`, `balloon`, `fuse`, `magnet`, `bloom`, `origami`, `arcade`, `pulse`, `needle`, `equaliser` and `charge`. Choose by the app: `equaliser` for music, `arcade` for games, `needle` for fashion, `pulse` for health, `hatch` for an app with a mascot (`hatchWith` takes the app's own).

Deleting for good needs `hold-to-confirm`, under words that say what goes. A full-width download with a label is `download-button`.

## Wiring

**In a button.** `IconButton`, `LikeButton` and `DoubleTapLike` take `effect`. Start there:

```tsx
<IconButton
  accessibilityLabel={`Save ${recipe.name}`}
  effect={ribbon}
  selected={saved}
  onSelectedChange={setSaved}
/>
```

`LikeButton` plays Gulp by default; `effect={false}` leaves a plain heart. On `IconButton` the effect replaces `icon`, `selectedIcon` and `morph`, and its colour is `effectColor`.

**In your own pressable,** only for `onLand`, your own icon or another shape. `IconEffect` takes no touches. Change `on`, and it plays. Name and state go on the button:

```tsx
<Pressable
  accessibilityRole="button"
  accessibilityLabel={`Upvote ${idea.title}`}
  accessibilityState={{ selected: voted }}
  onPress={() => setVoted(!voted)}
  className="size-11 items-center justify-center"
>
  <IconEffect effect={boost} on={voted} onLand={raiseCount} />
</Pressable>
```

- `onLand`, on `IconEffect` only, is the moment to roll a count or change a label. An undo never lands, so take it back with the tap.
- `primed` gets the show ready while the finger is down; `charge` also needs `held`.
- `value` is the number `toss` and every streak effect print, and the day of the month (1 to 31) in a calendar. `IconButton` and `DoubleTapLike` call it `effectValue`. Change it in the same render as `on`.

**In a list.** `effectCut="quick"` plays only the landing. Name the row in the label. Put `key={post.id}` on the button, or a reused row plays another post's like.

**On real work.** Only `send-effects` and `download-effects` follow it. Give `IconButton` the work's own state in `effectStatus` (`idle`, `busy`, `done` or `error`) and `effectProgress`, never a timer. On `IconEffect` they are `status` and `progress`. Say a failure in words.

**The app's own icon.** A universal effect plays on one closed path in a 24 by 24 box, passed as `icon` to `IconEffect` or `LikeButton`: Gulp, Balloon, Fuse, Arcade, Magnet, Equaliser, Needle and Charge. The others move their own drawing: match `color`, `offColor` and `strokeWidth` to the set.

## Mistakes to look for

- **A parent that clips.** `overflow: 'hidden'` on the button, the row or the card cuts the show off.
- **Haptics twice.** The effect plays its own.
- **An effect made during a render.** `tossWith`, `hatchWith` and `defineIconEffect` belong in a module, or the show never plays.
- **An effect that says the wrong thing.** `hungry` eats what it is given and `shredder` looks final.
- **A number that only shows in the icon.** It goes when the show ends, and no screen reader says it.
- **A class for a colour.** `color` and `effectColor` take a colour value, such as a token read with `useCSSVariable`.
- **Counting on the show.** Under Reduce Motion it is a short cross-fade. `onLand` still runs.

## An effect of your own

Use `defineIconEffect`, and start from `gulp.tsx`: a clip turns a moment (0 to 1) into a pose, which `Part`s and `Ink`s draw.

- Start and end every clip on the resting icon, or it jumps when the show is over.
- Return the same keys from every clip, or a tap halfway has nothing to blend.
- Put `'worklet'` first in every function a frame calls, at the top level of the file.
- Set `reach` to the edges of all it draws; the rest is cut off.

Judge speed and haptics on a phone.
