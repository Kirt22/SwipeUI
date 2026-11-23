# Motion

## What motion is for

Motion explains a change: where something came from, what it became, that an action registered. If an animation doesn't explain anything, remove it.

- **State changes get motion:** a label morphing to its next state, a value rolling, a highlight gliding to the new selection, a sheet rising from the control that opened it.
- **Feedback gets motion, briefly:** a press, a success, a failure. Under about 300ms for anything the user is waiting on.
- **Decoration doesn't.** Looping or ambient effects are for loading and for the rare moment worth celebrating, and they stop when off screen.

## Feels and roles (SwipeUI)

SwipeUI components don't hard-code timing. The app chooses a **feel** (`smooth`, `snappy`, `springy`, `bouncy` or `none`) on its theme provider, and each component asks for a **role** by the job the animation does:

| Role      | Job                                                    |
| --------- | ------------------------------------------------------ |
| `press`   | Scale on touch down and release                        |
| `toggle`  | A control's on and off state                           |
| `select`  | An indicator gliding between options                   |
| `morph`   | Shape, width and label changes                         |
| `layout`  | Size and position changes in the flow                  |
| `overlay` | Sheets, dialogs, menus and toasts entering and leaving |
| `drag`    | Following the finger, then settling                    |
| `list`    | Items entering, leaving and reordering                 |
| `number`  | Counters and rolling digits                            |
| `ambient` | Loops                                                  |

In an app:

- Set the feel once, on the theme provider, from the project profile's `style.motion`. Don't sprinkle per-component overrides.
- A component accepts a `motion` prop when one place really needs a different feel.
- When writing your own animation beside SwipeUI components, take its spring or duration from the same role (`useMotion(role)`) rather than a literal number, so it follows the app's feel.
- How long content stays (a toast's visible time, a countdown tick, a hold delay) is not motion. Those are ordinary props in milliseconds.

## Reduced motion

When the user has Reduce Motion on, keep the meaning and drop the travel: positions change at once, morphs become cross-fades, overlays fade, drags still follow the finger, loops show a still frame. SwipeUI components do this themselves; your own animations must too.

## Restraint

One expressive effect per moment. A success tick doesn't also need confetti, a glow and a bounce. If two effects are visible at once, remove one.

## Checking motion

Look at an animation part-way through, not just at its end frame: that is where overlaps, clipping and jumps show. Rendered in a browser, motion is an approximation; device feel (springs, haptics, gesture hand-off) can only be judged on a device.
