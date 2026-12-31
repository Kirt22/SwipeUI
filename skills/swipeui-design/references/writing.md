# Interface words

The words on a screen are part of its design. Each one helps someone understand what they're looking at or do the next thing; anything else goes. This is method: when the project has a voice (its `DESIGN.md`, its profile or its existing screens), write in that voice.

## Name things the way people know them

- Use the names people already know from the apps they use: Notifications, Account, Privacy, Chats. Not the system's words: no "push config", "entity" or "sync job".
- Say it once. A page's title matches the row or button that opened it, and no heading repeats the title above it.
- Say plainly what a setting or feature does. A screen someone has already opened doesn't need to sell itself: "Hide previews" with "Message text stays off the lock screen" beats "Supercharge your privacy".

## Actions say what happens

- A button names its result with a verb, plus an object when the verb alone is vague: "Send code", "Save changes", "Delete chat", "Pay $24.00". Never a bare "Submit", "Yes" or "Confirm"; "OK" only acknowledges a message that asks for nothing.
- One name for one action through the whole flow. "Book table" becomes "Booking…" and then "Booked"; "Delete chat" ends in "Chat deleted", never "Item removed".
- A confirmation asks the real question and answers with the same verb: "Delete this chat?", then what happens ("It's removed from all your devices"), then "Delete" beside the safer choice. Not "Are you sure?" with Yes and No.
- An icon-only control's accessibility label is the action ("Share", "Close player"), not the picture ("arrow icon"), and never repeats its role ("Share button").

## When something fails or is empty

- An error says what happened and what to do next, in plain words: "Couldn't send. Check your connection and try again", with Try again beside it. No apologies, no blame, no bare error codes, no "Oops".
- A field's error says how to fix the value: "Use at least 8 characters", not "Invalid password".
- An empty state says what will appear and how to add the first one, in one short line, with the action when there is one: "No saved places yet" and "Add a place". No jokes or shrugs such as "Nothing to see here!".
- Ask for a permission when it's needed, and say what the person gets before the system prompt appears: "Turn on notifications to hear when your order ships."

## Style

- Sentence case for titles, buttons, tabs and labels, unless the app already capitalises another way: then match the app. No all-caps labels unless a component's own style sets them.
- Short, everyday words. Drop "please", "simply", "just" and "easily", and keep exclamation marks out of system messages.
- Digits for numbers, and the device's locale for dates, times, currency and units (`Intl`).
- If a subtitle, footer or helper line only repeats what the title already says, cut it.
- Write for the longest translation: a label that only fits in English breaks in German. Try the longest realistic string ([layout.md](layout.md)).

## Placeholder content

Demo and sample content describes a believable job for this app's subject: real-looking names, prices, dates and messages, varied in length. Never "Lorem ipsum", "Item 1", "John Doe" or the same price on every row. Content that fits the subject is what makes a design read as the real product.
