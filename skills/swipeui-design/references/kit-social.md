# Social

Use `social-feed` for the photo and video feed (the Prism look): story rings, carousel posts, comments and sharing. `wordmark` sets the masthead; `doubleTapToLike`, `pinchToZoom` and `pullToRefresh` switch independently. It follows the app's light or dark scheme; `storyRingColors` overrides Prism's unseen-story rings. `onDestinationChange` reports each dock switch, for example to give Reels a light status bar.

The dock takes a tap or a slide along the bar. A tap glides the indicator at once and cross-fades the screens; `smoothGlide={false}` steps between tabs instead. Reels, Search, the profile and messages stay built after their first visit and build in the background once the feed settles; hidden ones pause and skip the feed's re-renders, and `keepTabs={false}` builds each only while it shows. `initialPosts` (default 3) is how many posts render before the feed appears. Pass `onOpenReels` only when your app owns a separate Reels route, and `reelOptions` to configure the hosted reels.

Set `verified` on people for the badge beside their handle. Suggested accounts' buttons follow the relationship, including pending private requests; the row's ••• opens a glass menu with Hide suggestions, and See all opens a sheet of them.

Use `social-reels` for full-screen vertical video: a Reels tab, or one clip opened from a post with the rest below it. Only the reel on screen plays. A tap mutes (`tapAction="pause"` pauses), a hold pauses and hides the controls, a hold near either edge plays at `holdSpeed`, and a double-tap likes with the heart flight (`useHeartFlight` in social-core). Comments and sharing open under the reel, which becomes a card above the sheet. Tapping the caption opens the comments with the caption in full (`CommentsSheet`'s `caption`). Each behaviour has its own prop: `tapAction`, `holdToPause`, `holdSpeed`, `doubleTapToLike`, `heartBurst`, `startMuted`, `loop`, `autoAdvance`, `progressBar`, `scrubPreview`, `audioRow`, `captionLines`, `comments`, `sharing`, `saving`, `reposts` and `follow`. A reel is a post with `reel: true` or a `videoSource`; give it a `poster` and an `audio` entry. It draws dark unless `darkChrome={false}`.

```tsx
// A Reels tab under your own tab bar
<SocialReels active={isFocused} bottomInset={tabBarHeight} onOpenCamera={openCamera} onOpenProfile={openProfile} />
// One reel opened from a post, continuing where the inline clip was
<SocialReels initialId={id} initialTime={time} onBack={goBack} />
```

The audio row and the rail's cover call `onOpenAudio(postId)`; push `ReelAudioPage` (social-reels) for the sound's page: Save audio (`saved`, `onSavedChange`, `saveButton`), the reels using it, and Use audio (`onUseAudio`) and Share (`onShare`) when handled.

The paper plane shows `SocialMessages` (social-feed) in place: an inbox with notes and Requests, and conversations on the Pro `chat-thread` and `chat-composer`, with shared posts and story replies as cards. Seed `data.threads`, keep them with the adapter's `sendMessage` and `readThread`, tune it with `messagesOptions` (`onCall`, `onCompose`, `onEditNote`), or pass `onMessages` for your own route. `SocialPosts` (social-feed) is a person's posts, opened at a grid photo with `initialId`.

Use `social-explore` for discovery: a three-column 3:4 grid with view counts under a search pill, an optional + (`onCreate`), a Saved button and suggested searches (`suggestions`, by default the posts' topics). Search shows recent searches (each with ✕), suggestions as you type, and results in For you, Accounts, Reels, Audio (only with `onOpenAudio`) and Tags. It searches the session's loaded data; seed `data.recentSearches` and keep them with `adapter.saveRecentSearches`. The feed's Search tab hosts it (`exploreOptions`).

```tsx
<SocialExplore
  onOpenPost={(post) => openReel(post.id)}
  onOpenProfile={openProfile}
  onCreate={openCreate}
/>
```

Use `social-stories` to open a person's next unseen segment (`personId`, and `storyId` for a highlight). Present it as a transparent modal and pass the tapped ring as `origin` (the feed's `onOpenStories` supplies it), so it grows out of the ring and closes back into it. Connect `onClose`, `onReply`, `onShare`, `onComment`, `onOpenProfile` and `onMore`. A `video` story plays once and sets its length. Playback, hold-to-pause, quick reactions, captions, likes and the cube turn each have a switch. The reply bar needs `FormProvider` (or `KeyboardProvider`) at the root. The paper plane opens `ShareSheet` unless `onShare` is set; `shareActions` adds the app's own targets (`ShareTarget`), since the kit ships no other app's marks. Your own story's Activity shows viewers, reactions and insights (`activityMotion`). It draws dark unless `darkChrome={false}`.

The feed's and Reels' comments, share and options are `CommentsSheet`, `ShareSheet` and `PostOptionsSheet` (social-core); pass `shareActions` and `sheetMotion` to both (the feed's Reels take them through `reelOptions`). For any other Prism sheet use `SocialSheet` (social-core): drawn inside the screen, with detents or `fit`, a pinned header and a footer that rides the keyboard. Any `SocialSheet` in the feed fades the dock away (`SheetPresence`).

Use `social-profile` for your profile and other people's (the default is `data.me`).

- **Yours:** + opens `CreateSheet` (`onCreate`), the username opens the account switcher (`onSwitchAccount`, `data.accounts`) and ☰ calls `onOpenSettings`. It has Edit and Share profile, the note bubble and New highlight.
- **Others':** pass `personId` and `onBack`. Following ⌄ opens Close Friends, Favourites, Mute, Restrict and Unfollow (kept by `adapter.setPersonFlag`); ••• opens sharing, Copy profile URL (`profileUrl`), Restrict, Block (`onBlock`) and Report.
- **Data:** give people `category`, `links`, `note` and `mutuals`, and the data `highlights`.
- **Tabs** pin and swipe. A handler shows its control; `suggestions`, `highlights`, `notes`, `followedBy`, `stickyTabs`, `swipeTabs` and `animateCounters` hide parts.
- **Account screens:** `EditProfile` (fields saved as you leave them, a Links page, `onChangePhoto`, `onCreateAvatar`), `ShareProfile` (`url`, and a `qr` render prop for the app's QR library) and `FollowList` (`personId`, `initialList`). Mount `FormProvider` for their keyboards.
- **Settings:** build the ☰ screen from the free Settings kit (`settings-grouped` and `settings-detail` with one `SettingsProvider` schema), as the showcase's `social-settings.tsx` does.
- The dock's profile tab shows it in place (`profileOptions`). Private follow requests stay pending, and the server must authorize the media and data it returns.

Install the screens and mount one `SocialProvider` around the navigator, so every route shares the session; don't add a second provider inside a screen. Start with `createMockSocialAdapter(data)`, then supply the eight asynchronous methods of `SocialAdapter`: read through `feed`, `stories` and `comments`, and write through `like`, `save`, `postComment`, `markSeen` and `follow`. Pass host images through `data.media`.

```tsx
<SocialProvider data={socialData} adapter={adapter}>
  <SocialFeed
    onOpenStories={(id) => navigation.navigate('Stories', { id })}
    onOpenProfile={(id) => navigation.navigate('Profile', { id })}
  />
</SocialProvider>
```

A post's `videoSource` (a Metro asset number or a playable URL) plays inline and full screen. Pass `active={isFocused}` to the feed when hosting several routes, and `onOpenReel` and the profile's `onOpenPost` to push the viewer in your own navigator. React Native CLI hosts need Expo Modules and the SDK-compatible expo-video, then a native rebuild.

Let the feed own its whole viewport: it handles the status-bar and home-indicator insets, with a floating header and dock driven by scroll. An outer safe-area wrapper would leave a strip under the media. Keep scrolling content behind the dock and header actions, so their glass samples it.

`post.publishedAt` (ISO) gives the time label. `post.likedBy`, with `followsYou` on people, gives mutual likes; only accounts the viewer also follows count. Unseen stories ring the post avatar. Double-tapping media likes once and sends a heart to the toolbar, whose heart toggles the like. Photo carousels fill the post width; from five photos the page markers taper at the edges, and `pageDots={false}` hides them. Following from a post shows Following (Requested when private); a refresh hides the button for followed accounts.
