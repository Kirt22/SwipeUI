# Social media components

The Social media group holds the Pro pieces of a photo-sharing app, each one also a part of the Social kit. Use the kit for whole screens (see [blocks.md](blocks.md)) and these items when a screen needs one piece. Every behaviour is a prop of its own, and colours come from the theme: pass a brand's heart or ring colours through `tint` or `ringColors` instead of restyling.

**Contents:** double-tap like, post carousel, story tray, feed post, media grid, profile grid, profile header, follow button and person row, suggested accounts, recent searches, comments sheet, share sheet, story viewer, reel player, post options.

## Double-tap like (`double-tap-like`)

The liking motion for a photo post.

- Wrap the whole post in `DoubleTapLike`, controlled with `liked` and `onLikedChange` (save the like there).
- Put the photo in `DoubleTapArea`, with the photo's description as its `accessibilityLabel`: that gives screen readers a Like action, the double-tap's twin.
- Put `LikeHeart` in the action row; a count goes in as its children and as `accessibilityValue`.
- A double-tap pops a heart under the finger that flies onto `LikeHeart` and fills it. A press likes with a hop (`hopHeight`, a quarter more than `size`) or unlikes. A double-tap never unlikes.
- Turn single behaviours off with `heartBurst`, `landOnButton` and `hop`; match the app's heart with `tint` and `renderHeart`.
- `useDoubleTapLike()` lets another part, such as a carousel with its own double-tap, like the post.
- Pass `effect`, such as `gulp`, for a heart that performs; `hop` and `renderHeart` are then unused. See [icon-effects.md](icon-effects.md).
- For a like button with a rolling count, use `like-button`.

## Post carousel (`post-carousel`)

A post's photos: swipe between pages at 4:5, with a "1/9" counter and dots that taper past five.

- Pass `pages` as `{ id, source, alt }`, or `content` for a video; ids must be unique in the post.
- Wrap the screen or the list once in `PinchZoomHost`: two fingers lift a photo above everything at once, then zoom and carry it.
- Pages are rounded by default; pass `rounded={false}` for posts that run edge to edge.
- `counter`, `dots` and `pinchToZoom` switch their parts; `page` and `onPageChange` control the page.
- For the double-tap like, put the carousel inside `DoubleTapLike` and pass `useDoubleTapLike()`'s `like` as `onDoubleTap`.
- For cards, promotions or autoplay, use the free `carousel`.

## Story tray (`story-tray`)

The row of story circles above a feed.

- Pass `items` as `{ id, label, name, avatar, seen, own }`, your own first; `label` is the handle or "Your story".
- `onOpen` gets the id and the ring's window rectangle: open a story viewer that grows out of the ring.
- Pass a brand's gradient as `ringColors`; the default is the theme's primary colour.
- `StoryRing` puts the same ring around any round photo, such as a post's author (`state`: `unseen`, `seen`, `none`).

## Feed post (`feed-post`)

One post in a photo feed, built from the three items above.

- Map each post to `FeedPostData` (`author`, `pages` or `video`, `caption`, counts and states, `likedBy`, `date`, `follow`) and save results in `onLikedChange`, `onSavedChange` and `onFollow`.
- Open screens from `onComments`, `onShare`, `onOptions`, `onOpenProfile` and `onOpenStory`.
- Turn parts off with `likeAction`, `comments`, `reposts`, `sharing`, `saving`, `likedBy`, `menu` and `followButton`.
- A video post sets `video` and draws its clip in `renderVideo`, passing the double-tap through.
- Wrap the list once in `PinchZoomHost`.

## Media grid (`media-grid`)

The feed grid of an Explore screen: photos and reels three across at 3:4.

- Pass your posts as `items` with `tile` mapping each to `{ id, source, alt, count, kind, pinned }`, and `onPressItem` to open one.
- `counts={false}` for plain photos; `aspect={1}` for squares, `aspect={9 / 16}` for reels.
- It's a FlatList: put the search field and chips in `ListHeaderComponent`.

## Profile grid (`profile-grid`)

An account's grid: posts, reels, reposts and tagged tabs over the tiles.

- Pass `items` by tab id with `tile`, `own` on the signed-in person's profile, and `onCreate` for their empty posts tab.
- For tabs that stick while the profile scrolls, use `ProfileGridTabs` as a sticky header and `ProfileGridTiles` under it, with `onSwipe` stepping the tab and `profileGridEmpty(tab)` as its `empty`.

## Profile header (`profile-header`)

The top of a profile: photo with story ring, counts, bio, Follow or Edit, highlights.

- Map the account to `ProfileHeaderData`; set `own` on the signed-in person's profile and `locked` on a private one you don't follow.
- Save follows in `onFollow`, open the lists from `onOpenFollows`, and draw suggested people in `renderSuggestions`.
- Put `profile-grid` under it in the same scroll view for a whole profile.

## Follow button (`follow-button`) and person row (`person-row`)

- `FollowButton`: `state` (`none`, `requested`, `following`), `followsYou`, `handle`, and `onFollow`; `onFollowingPress` opens a menu from Following.
- `PersonRow`: `title`, `detail`, `verified`, a `PersonRowAvatar` as `leading` (`story="unseen"` rings it) and a `FollowButton` as `trailing`.
- `FollowButton` `size="large"` (36 points) suits cards.

## Suggested accounts (`suggested-accounts`)

- A sideways row of cards: photo (`onOpenProfile`), ✕ (`onDismiss`; the others slide over) and a follow button (`onFollow`).
- `look="large"` for a feed, with `onSeeAll` and `onOptions` (••• passes its rectangle); `look="compact"` under a profile, in `profile-header`'s `renderSuggestions` with `className="mt-4 -mx-4"`.
- `hidden` folds the row away; start it at `false`. See all opens a sheet of `PersonRow`s.

## Recent searches (`recent-searches`)

- `RecentSearches` before the user types: `account` and `text` items, `onPressItem`, `onRemove` (✕), `limit` with See all, and `onClearAll`.
- `SearchSuggestions` as they type: `text`, `name` and `account` rows; pass your own items with `row`.

## Comments sheet (`comments-sheet`)

- `comments` (`CommentData`: author, text, age, likes, liked, replies), `me`, `onSend(text, replyTo)`, `onLike`; `own` adds sort, Hide (`onHide`) and reply prompts; `caption` with `post` opens on the caption.
- Built on `social-media-core`'s `SocialSheet`, drawn inside the screen: render it last, and put `FormProvider` at the root. To cover the tab bar, host it (or the share sheet) in a modal and hide the modal in `onClosed`.

## Share sheet (`share-sheet`)

- `subject` (your own object: `id`, `kind`, `link`), `people`, `onSend(ids, message)`, `onAddToStory`, `onSave`, `onNotice`; `actions` adds your apps as `ShareTarget`s with your own marks.

## Story viewer (`story-viewer`)

- `groups` (`person`, `stories`, `own`), `personId` and `origin` from `story-tray`'s `onOpen`, `onSeen`, `onReply`, `onClose`; videos through `renderVideo`.
- Sheets of your own go in `children` (the viewer's `notify`, `close`, `jump`), with `paused` while they're open.

## Reel player (`reel-player`)

- `items` with `reel` (your posts as `Reel`s), your player as `useVideoPlayer` and `renderVideo` (expo-video's fit), `onLike`, `onRepost`, `onFollow`.
- Sheets go in `children` at `controls.panel`, with `controls.sheetTop` and `backdrop="clear"` so the reel shrinks into a card.
- `tapAction="pause"` shows one badge whose glyph morphs between pause and play.

## Post options (a recipe, no item)

- `FeedPost`'s `onOptions` opens the free `sheet`'s `GroupedSheet`: Save and Copy link; then Edit, Turn off commenting and Delete on your own post, or Unfollow, Not interested and Report on others'. Close first with `useSheetCloseThen`; let Delete ask first in that same sheet.
