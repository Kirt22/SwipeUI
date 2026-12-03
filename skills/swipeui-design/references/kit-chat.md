# Messaging kit

Use `chat-inbox` for finding and organizing conversations, `chat-conversation` for reading and replying, and `chat-contact` for shared media and contact settings. These three Pro blocks use the Pro Chat Thread and Chat Composer. Install those individually when a project already owns its screens.

Mount one `ChatProvider` around the navigator. Supply a `ChatAdapter` to read conversation summaries, page messages, send, react, mark read, update preferences and subscribe to changes. Return a cleanup function from subscriptions and respect the abort signal. Each screen can also receive the adapter directly. The mock works offline.

```tsx
<ChatInbox onOpenConversation={id => navigation.navigate('Conversation', { id })} />
<ChatConversation conversationId={id} onOpenContact={id => navigation.navigate('Contact', { id })} />
<ChatContact conversationId={id} />
```

Use `header="none"` under an existing header. Provide `voiceRecorder` and `renderVoice` to connect your app’s audio capture and playback (or `renderRecorder` to replace the record control entirely), and `onPickAttachment` for device media. Ask for microphone access when recording starts. The showcase keeps audio on the device. The independent web preview uses a scripted note.

## Standard (the default look)

Use the default variant for a branded messenger in the active preset.

- `ChatInbox` offers counted filters, archived chats, multi-select and swipe actions. Long press a row to peek. The + button opens `ChatNewChat` unless you provide `onNewChat`.
- `ChatConversation` includes presence, optional wallpaper, inline times, reactions, reply gestures and a pinned composer. Long press a message for actions.
- `ChatContact` groups shared photos, voice notes, links and documents. Block, Unblock, Report and Delete chat open `ChatConfirmSheet`. Failures appear in `ChatToast`.
- Custom screens can reuse `ChatPeekThread`, `renderChatMedia`, `ChatMessageActionsSheet` and `ChatForwardSheet`. For solid outgoing bubbles, supply the fill’s foreground token as `ink` and pass `solidMine` to `renderChatMedia`.

## Leaf variant

Use `variant="leaf"` across all three screens for a familiar messenger layout. Leaf uses original artwork and the active preset.

- **Chats** (`ChatInbox variant="leaf"`): glass header controls over a large "Chats" that folds into the bar, a search pill, an Archived row with its count, rows with times, read ticks, `~ Name:` group previews and round badges, swipe for More and Archive (or Read and Pin), a chat actions sheet, and Delete chat and Block confirmations. Pass `archived` for the Archived screen, and `bottomInset` when a floating tab bar covers the list.
- **Conversation** (`ChatConversation variant="leaf"`): a glass header whose subtitle invites a tap for contact info, a call capsule, a drawn doodle wallpaper (`wallpaper={false}` turns it off), tailed bubbles with the time inline, reaction pills, a reply bar and a pill composer.
- **Contact info** (`ChatContact variant="leaf"`): a note above a large photo, the phone number, action tiles and grouped rows reported through `onOpenRow`.
- Every Leaf control appears only when its handler is set: `onMore`, `onCamera`, `onPay`, `onAskAI`, `onOpenArchived` and `onOpenContact` on Chats; `onVideoCall`, `onVoiceCall`, `onMore`, `onCamera`, `onPay` and `onSticker` in the conversation; `onEdit`, `onVoiceCall`, `onVideoCall`, `onPay` and `onSearch` on the contact page. Leave out what the app doesn't support rather than wiring dead buttons.
- The tab bar belongs to the host. Put Chats in native tabs (`native-tabs-preset`) and push the conversation and contact over the tabs.
- Conversations take optional `avatar`, `at`, `lastDelivery`, `lastSender`, `lastKind`, `group`, `note` and `phone`; Leaf shows initials (or a person glyph for an unsaved number) until a photo is supplied. Give the adapter `remove(id)` to enable Delete chat.

```tsx
<ChatInbox
  variant="leaf"
  onMore={openMenu}
  onCamera={openCamera}
  onOpenArchived={() => router.push('/archived')}
  onOpenConversation={(id) => router.push({ pathname: '/chat', params: { id } })}
/>
<ChatConversation variant="leaf" conversationId={id} onOpenContact={openContact} onVoiceCall={call} />
<ChatContact variant="leaf" conversationId={id} onVoiceCall={call} onSearch={searchChat} />
```

Leaf conversations take `kinds` to choose the message kinds a chat handles (text, image, voice, document, link, location) and `voiceRecorder` for audio: the screen owns the hold, slide-to-cancel and lock gestures and the recording bar, so the recorder only starts, stops, cancels, pauses and reports levels. Replies are a swipe toward the middle; actions open on a long press. Leaf's + opens `ChatNewChat` (and `ChatNewContact` from it); present them as page sheets with your router, or let the inbox show them in its own sheet. Adapters are socket-shaped: call `notify` on every server event and resolve `send` on acknowledgement; messages show as sending until then.

Leaf's + opens `ChatAttachSheet` (a tile grid over recent photos; edit `CHAT_ATTACH_OPTIONS` or pass your own). Photos, documents and locations send at once, through `onPickAttachment` when it is set. Photos run to the bubble's edge, documents show a page preview over a file row, and links in text are underlined and open through `onOpenLink`. Put Leaf's conversation where the keyboard can push it: it avoids the keyboard itself, so don't wrap it in another keyboard-avoiding view. On Chats, `moreActions` drops a menu from the More circle, and a long press on a row opens `ChatPeekLeaf`: a rounded card at the top with the chat's name over its newest messages; tapping the card opens the chat, and More still opens the actions sheet.

## Standalone chat parts

When the app owns its screens, build the conversation from the parts the kit is made of. They are the kit's own code, so they look the same:

- **Chat composer** (Pro, `chat-composer` 2.1): the message bar. `variant` `standard` or `leaf`. `onAttach`, `onEmoji`, `onCamera` and `onPay` each add their button. `onSendVoice` turns on hold-to-record (slide to cancel, slide up to lock), and `voiceRecorder` connects real audio. `variant="plain"` is the text-area prompt box. A custom recording view reads the live time, levels and finger position with `useVoiceMeter(voice.meter, pick, fallback)`, so only that view redraws while recording; never copy them into the host's state, which re-renders the whole screen ten times a second.
- **Chat thread** (Pro, `chat-thread` 2.1): the history. `variant` `standard` or `leaf` gives the kit's bubbles, inline times, reaction pills, swipe to reply and the round scroll-down button with its count. Give it `flex: 1` above the composer, so it scrolls inside a bounded screen.
- **Chat message** (Pro, `chat-message`): every message kind. Spread `useChatMessages().thread` onto `ChatThread` and render its `sheets`. For one message on its own (a preview or a gallery), spread the same props onto the `ChatBubble` export from `chat-thread`.
  - Photos and videos take their own shape (pass `width` and `height`).
  - Videos show a play button and their length; `onOpenMedia` opens your player.
  - Documents show their kind: PDFs and slides open on a first page; Word, Excel and archives get a coloured page badge.
  - Voice notes take your player's `position` as often as it reports it; the thumb glides between reports. Hold the waveform to drag the thumb; `onRate` cycles 1×, 1.5× and 2×.
  - Polls offer voting, Add option and View votes (voters with their vote times and a star on the most chosen). Make one with `ChatCreatePollSheet`: typing into Add makes the next answer, repeated answers are flagged, grips drag answers into order, and `maxOptions` caps them (12 by default).
  - With `onForward`, a forward button sits beside media.
- **Reaction bar** (Pro, `EmojiReactionBar` in `emoji-picker`): the quick reactions under a long-pressed message, with a + for any emoji.
- **Peek window** (Pro special, `peek-window`): hold a row (`usePeekTrigger`) to see a floating window or a sheet panel, with optional actions.
