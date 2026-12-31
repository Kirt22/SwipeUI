# Music

The kit draws one look, Encore: a listening home, a mini player docked over the tabs that opens into the full player, a queue sheet below the player, a long-press track menu, and album and playlist pages. Install any Music screen to receive the unlisted core.

Mount one `PlayerProvider` above the listening routes and one `MusicPlayerLayer` after the navigator, so playback and the player survive route changes and the player opens over every screen. Pass your tab bar to the layer's `tabBar`; it slides away as the player opens. Screens pad their scroll content with `useMiniPlayerInset()` and open the player with `usePlayerLayer()?.expand()`. Without a layer, `music-home` and `music-album` draw `MiniPlayerBar` and `MusicTabBar` themselves.

```tsx
<PlayerProvider data={catalogue} adapter={player}>
  <Stack />
  <MusicPlayerLayer tabBar={<MusicTabBar activeTab={tab} onTabPress={setTab} />} />
</PlayerProvider>
```

Use `music-home` for listening: mood chips (`moods`, `onMoodChange`), a pinned grid paged in nines with page dots that follow the swipe (`pinnedPageSize`, `onPinnedPress`), track columns that peek at the next column with Play all, square, round-artist and video shelves, and an optional Ask shelf (`onAskPress`, `showAsk`). The header slides away as the list scrolls down and returns as it scrolls up (`hideBarOnScroll`). Connect `onAlbumPress`, `onPlaylistPress` and `onArtistPress` to your navigator (without them, tiles play), and `onTrackAction` for the track-menu actions your app owns; a long press opens the built-in track menu unless you pass `onTrackMenu`. A tapped song opens the full player as it starts (`openPlayerOnSongPress`, on by default), and the playing song is marked wherever it shows: a highlighted row with bars over its art. A promo's ⋮ calls `onPromoMenu` for your own menu.

Use `music-player` through `MusicPlayerLayer`: tap or drag the mini player up to open, drag or flick down to dock, swipe the artwork or the mini player to skip. Connect the layer's `onOpenAlbum`, `onCommentsPress`, `onSaveToPlaylist`, `onShareLyrics` and `onCastPress`. On its own route use `MusicPlayer` with `onBack`. The player has Song and Video modes (`showModeSwitch`, `withoutVideo`), action chips (`chips`), a scrubber (`seekable`), and a queue sheet under the controls that drags to half and full, refines with chips, reorders by its handles (`reorderQueue`), follows timed lyrics (`followLyrics`) and opens Related. Each behaviour has its own prop.

Use `music-album` with an `albumId`, or a `playlistId` plus `owner`, and connect `onBack`: the play button, round actions that show only with their handlers (`onDownload`, `onSave`, `onCommentsPress`), numbered or cover rows with track menus, and More releases.

Start with `createMockPlayerAdapter(catalogue)`. For audible playback, connect `PlayerAdapter` to a host audio player. Store the `context` that `load({ tracks, start, context })` receives: it is where the music is playing from. Optional methods light up features, and their controls hide without them: `rate` for like and dislike, `setMode` for Song and Video and `refine` for the queue chips. `skipTo` jumps to a tapped queue row; without it the queue loads again from there. Publish stable snapshots from `subscribe`, and keep the current queue entry's ID, position and playing state across queue edits. The core's catalogue helpers (`queueFor`, `itemCard`, `shelfQueue`) turn data into queues and cards. See the Music core documentation for the Expo Audio integration.

The default motion follows the app's motion feel. For the measured reference feel, pass `expandMotion={{ spring: { duration: 600, dampingRatio: 1 } }}` to the layer and `queueMotion={{ spring: { duration: 390, dampingRatio: 1 } }}` to the player.

## Standalone parts

When the app owns its screens, build them from the parts the kit is made of. They are the kit's own code, so they look the same:

- **Mini player** (Pro, `bottom-accessory` 1.4): the docked bar on top of the tab bar. `MiniPlayer` takes `title`, `subtitle`, `artwork`, `playing` with `onPlayPause`, glyph `actions` (such as Cast), and `onPress` and `onExpand` to open the player. `onNext` and `onPrevious` drive the sideways swipe, within `canNext` and `canPrevious`: return a promise that settles once the next song is current, and pass the song's id as `itemKey` so the new title fades in. Drive `progress` with a shared value from playback. For other content in the same docked bar, use `BottomAccessory surface="bar"`.
