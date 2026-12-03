# Social

Use `social-feed` for the photo and video feed (the Prism look) with story rings, carousel posts, comments and sharing. Set `wordmark` to the app’s masthead. Configure `doubleTapToLike`, `pinchToZoom` and `pullToRefresh` independently. The feed follows the app's light or dark scheme. Unseen-story rings default to Prism's own spectrum, and `storyRingColors` overrides them. Pass `onDestinationChange` to hear when the dock switches between Home, Search and Reels, for example to give Reels a light status bar.

The feed dock supports tapping a tab or sliding along the bar and releasing over a destination. Its Navigation indicator tracks the finger continuously by default. Set `smoothGlide={false}` to step between tab positions instead.

Set `verified` on individual people to show the same badge beside their handle in posts and suggested accounts. Suggestion buttons reflect the account relationship, including pending private requests.

Use `social-reels` for full-screen vertical video: a Reels tab, or one clip opened from a post with the rest below it. Only the reel on screen plays; its neighbours stay loaded and paused. A tap mutes every reel (`tapAction="pause"` pauses instead), a hold pauses and hides the controls, a hold near either edge plays at `holdSpeed`, and a double-tap likes with a heart at the finger. Comments and sharing open under a shrunken reel. Each behaviour has its own prop: `tapAction`, `holdToPause`, `holdSpeed`, `doubleTapToLike`, `heartBurst`, `startMuted`, `loop`, `autoAdvance`, `progressBar`, `scrubPreview`, `audioRow`, `captionLines`, `comments`, `sharing`, `saving`, `reposts` and `follow`. A reel is a post with `reel: true` or a `videoSource`; give it a `poster` media key and an `audio` entry (title, artist, cover) for the rail and the audio row. The screen draws in the preset's dark scheme unless `darkChrome={false}`.

```tsx
// A Reels tab under your own tab bar
<SocialReels active={isFocused} bottomInset={tabBarHeight} onOpenCamera={openCamera} onOpenProfile={openProfile} />
// One reel opened from a post, continuing where the inline clip was
<SocialReels initialId={id} initialTime={time} onBack={goBack} />
```

The feed's dock already hosts `social-reels` in its Reels tab. Pass `onOpenReels` to the feed only when your app owns a separate Reels route, and `reelOptions` to configure the hosted reels.

Use `social-stories` to open a person’s next unseen segment. Pass `personId` and optionally `storyId` for a specific highlight. Connect `onClose` to back navigation and `onReply` to your messaging service. Playback, hold-to-pause, quick reactions and cube transitions have separate switches. The viewer draws in the dark scheme whatever the app's; set `darkChrome={false}` to follow the app instead.

Use `social-profile` for public, private and signed-in accounts. The provider’s `data.me` identifies the owner. Private follow requests remain pending. The server must authorize the media and data it returns.

Install the three screens and mount one `SocialProvider` above the stack. Start with `createMockSocialAdapter(data)`. Supply the eight asynchronous methods of `SocialAdapter` for real accounts. Read through `feed`, `stories` and `comments`; write through `like`, `save`, `postComment`, `markSeen` and `follow`. Pass host images through `data.media`. See the core docs for return types.

```tsx
<SocialProvider data={socialData} adapter={adapter}>
  <SocialFeed
    onOpenStories={(id) => navigation.navigate('Stories', { id })}
    onOpenProfile={(id) => navigation.navigate('Profile', { id })}
  />
</SocialProvider>
```

In a multi-route app put the provider around the navigator so every route observes the same session. Mount the feed without a second provider inside its screen.

The feed dock includes Explore. Supply a local Metro asset number or a playable URL in a post’s `videoSource` for native inline and full-screen playback. Pass `active={isFocused}` to the feed when hosting multiple routes. Set `onOpenReel` and profile `onOpenPost` to push the viewer using your own navigator. The viewer supports timed scrub previews, comment and recipient sheets and double-tap likes.

React Native CLI hosts can use the same kit with Expo Modules configured. Install the SDK-compatible expo-video package and rebuild the native application after linking it. Expo Router is used only in the showcase.

Let the For You feed own its full viewport. It handles status and home-indicator insets internally, with a floating header and dock driven by scroll distance. An outer padded safe-area wrapper would leave a strip underneath the media.

Supply an ISO timestamp in `post.publishedAt` for a publication label. For mutual-like attribution, put the liking account IDs in `post.likedBy` and set `followsYou` on people who follow the viewer. Only accounts the viewer also follows qualify. Unseen stories add a ring to the post avatar. Video bylines overlay playback. Double-tapping media likes once and sends a heart to the toolbar, while pressing the toolbar heart toggles the vote.

Feed photo carousels fill the post width with square corners. The kit-local page markers stay equal for short sets. From five photos on, three full-size markers sit between tapered edges. The strip advances when selection crosses that central group. Set `pageDots={false}` to hide the strip independently of the overlaid page count.

The photo highlight follows the nearest photo during a swipe. Keep scrolling content behind the dock and returning header actions so their clear glass can sample the media. At the top of the feed the header actions use bare glyphs.

Following a public account from a post changes its button to Following. The confirmation stays on that post while scrolling. A successful feed refresh hides the button for followed accounts. Private accounts display Requested while approval is pending.
