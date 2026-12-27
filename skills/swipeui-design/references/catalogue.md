# Catalogue

Every listed SwipeUI item (239), by category, with the job it does. Free items come first in each category. Use it to find the item for a job, then read the item before using it: its page, `get_component` on the MCP server, or its installed source. Install with `npx @swipeui/cli add <item>`; themes with `npx @swipeui/cli theme add <preset>`.

This chapter is generated from the items themselves; it is rebuilt with every release.

## Foundations

- `chart-core` (Free, helper): Measured chart geometry, readonly data, formatting, SVG motion and accessible value selection.
- `cn` (Free, helper): Merge a component default with caller-supplied Tailwind classes.
- `date-utils` (Free, helper): Share local calendar-day arithmetic across date and range pickers.
- `effects-core` (Free, helper): Building your own full-screen effect that should pace, pause and respect Reduce Motion like Confetti and…
- `feedback-core` (Free, helper): Share semantic notices and original glyphs across feedback components.
- `motion` (Free, helper): Set one motion feel for an app or choose a role inside an animated item.
- `overlay-host` (Free, helper): Shared modal compositor with scoped hosts, exit retention, topmost dismissal and focus restoration.
- `responsive-layout` (Free, helper): Measure available container width for adaptive compositions.
- `season` (Free, helper): Dress an app for a season without changing its preset, colours or layout.
- `selection-core` (Free, helper): Building a list, chip, segment, toggle, radio, slider or calendar that should feel like the rest…
- `text-segments` (Free, helper): Share conservative motion segmentation across text effects.
- `theme` (Free, helper): Coordinate app appearance and preset behavior, or render a scoped preview.
- `theme-cinema` (Free, theme): Start an app from the cinema preset and customize its owned CSS file.
- `theme-cupertino` (Free, theme): Start an app from the cupertino preset and customize its owned CSS file.
- `theme-ink` (Free, theme): Start an app from the default SwipeUI look: the website's black and white with one blue…
- `theme-ride` (Free, theme): Start an app from the ride preset and customize its owned CSS file.
- `theme-tempo` (Free, theme): Start an app from the tempo preset and customize its owned CSS file.
- `tokens` (Free, helper): Read token names and default layout constants where classes cannot reach a native prop.
- `use-ambient-motion` (Free, helper): Pause decorative ambient motion when outside the viewport or backgrounded.
- `use-async-action` (Free, helper): Share pending, success and error state across an operation-driven control.
- `use-controllable-state` (Free, helper): Share one value API between controlled and uncontrolled component use.
- `use-haptics` (Free, helper): Add selection, impact or outcome feedback to an explicit interaction.
- `use-reduce-transparency` (Free, helper): Choose a solid surface when the user requests reduced transparency.
- `glass-theme` (Pro, helper): Apply Glass to eligible surfaces in part or all of an app.
- `glass-theme-cards` (Pro, helper): Apply one coordinated Glass look to the background slots of eligible cards.

## Actions

- `button` (Free): The main action on a screen or form, such as Continue, Save or Sign in, as…
- `button-group` (Free): A row of related actions on one item, such as Share, Duplicate and Archive, with the…
- `checkout-button` (Free): Submit an order with its total visible on the same action.
- `confirm-morph` (Free): Delete, remove or archive actions that should ask "Are you sure?" right in place, without a…
- `copy-button` (Free): Copying codes, links, wallet addresses or invite text with one tap.
- `download-button` (Free): Represent a download owned by an application service.
- `expanding-button-group` (Free): Compact icon toolbars where the selected tool shows its name, such as Pen, Highlighter and Eraser.
- `fab` (Free): Keep one frequent creation action within thumb reach.
- `hold-to-confirm` (Free): Require deliberate confirmation when the consequence is already understood.
- `icon-button` (Free): Give a compact action a required accessible name.
- `icon-morph` (Free): Keep a toolbar icon in place as its meaning changes.
- `quantity-button` (Free): Adjust a product quantity inline in a cart or product row.
- `resend-button` (Free): Offer another verification code after a cooldown.
- `split-button` (Free): One action is the usual choice and a short menu offers closely related alternatives.
- `state-button` (Free): One action moves through explicit states with different labels, tones or destinations.
- `theme-switch` (Free): A Settings or Appearance screen where people choose Light, Dark or match the system.
- `like-button` (Pro): Toggle a single like and show its total.
- `shine-button` (Pro): Emphasize one occasional hero action.
- `slide-to-confirm` (Pro): Require a deliberate directional gesture for a clearly explained action.

## Inputs

- `expanding-search` (Free): Toolbars and headers where search should stay a small icon until needed.
- `field` (Free): Giving any custom control, such as a date picker, slider or rating, a proper label, helper…
- `form` (Free): Any screen with text fields, so the focused field always scrolls into view above the keyboard.
- `inline-edit` (Free): Renaming things in place, such as a playlist, a project or a profile name.
- `money-input` (Free): Entering prices, transfers, tips or budgets in any currency.
- `number-field` (Free): Quantities, guests, servings or repetitions with minus and plus buttons.
- `otp-input` (Free): Verifying a phone number or email with a 4- or 6-digit code.
- `password-field` (Free): Sign-in screens where people enter their existing password.
- `password-strength` (Free): Sign-up and change-password screens, to guide people toward a stronger password.
- `phone-input` (Free): Collecting phone numbers for sign-up, delivery or two-factor setup.
- `search-field` (Free): A search box at the top of a list, such as contacts, products or settings.
- `tag-input` (Free): Adding labels, skills, interests or keywords to an item.
- `text-field` (Free): Names, emails, usernames, addresses and any single line of text in a form.
- `textarea` (Free): Notes, comments, reviews, bios and messages that may run several lines.
- `chat-composer` (Pro): The message bar at the foot of a chat screen: attachments, a growing field, emoji and…
- `chat-message` (Pro): Rich messages in Chat thread, or one message on its own with Chat bubble: photos, videos…
- `chat-thread` (Pro): The conversation in a chat screen, with Chat Composer pinned under it.

## AI

- `ai-actions` (Pro): Show what an assistant is doing while it answers, and what it did once it has.
- `ai-chat` (Pro): The conversation screen of an AI assistant: questions and streamed answers, scrolling beneath a floating header…
- `ai-composer` (Pro): The prompt box of an AI assistant or agent, pinned at the foot of the chat.
- `ai-message` (Pro): Show an assistant's answer as it streams: markdown text, code blocks, tables, charts and images, with…
- `attachment-picker` (Pro): The + of an AI composer: add photos, a camera shot or files to the next…
- `model-picker` (Pro): Let people choose an assistant's model and its effort level (Depth).

## Social media

- `comments-sheet` (Pro): Comments under a post, reel or video, in a sheet over the media.
- `double-tap-like` (Pro): Liking a photo, video or post with a double-tap, with the heart flying onto its like…
- `feed-post` (Pro): Each post in a photo or video feed, from a list of your own data.
- `follow-button` (Pro): Following or unfollowing an account from a row, a card or a search result.
- `media-grid` (Pro): An Explore or search screen's grid of photos and reels, with how many people watched each.
- `person-row` (Pro): Accounts in search results, follower and following lists, and suggestions.
- `post-carousel` (Pro): A post's photos in a feed: swipe between them, see which one you're on, pinch one…
- `profile-grid` (Pro): The grid under a profile's header, with tabs for posts, reels, reposts and tagged posts.
- `profile-header` (Pro): The top of a profile in a social app, your own or someone else's.
- `recent-searches` (Pro): The body of a search screen before the user types: what they searched lately.
- `reel-player` (Pro): A vertical feed of short videos, one a screen, with likes, comments and sharing.
- `share-sheet` (Pro): Sharing a post, reel or story with people in your app, or handing it to other…
- `social-media-core` (Pro, helper): A sheet that must stay inside the screen: over a reel or photo that shrinks as…
- `story-tray` (Pro): The row of stories at the top of a feed or a messages screen.
- `story-viewer` (Pro): Watching people's stories after a ring is pressed, one person after another.
- `suggested-accounts` (Pro): Suggesting accounts to follow between posts in a feed.

## Selection and pickers

- `billing-toggle` (Free): The bottom of a paywall: two or three subscription periods, the button that buys and the…
- `calendar` (Free): Showing a month on a screen and letting people pick a day, such as a booking…
- `checkbox` (Free): Agreeing to terms, opting into emails or confirming you've read something.
- `chip` (Free): A single filter toggle, such as Open now or Free delivery.
- `chip-group` (Free): Filter rows above a list, such as cuisines, sizes or categories.
- `combobox` (Free): Picking one item from hundreds, such as a country, a city or a time zone, where…
- `date-picker` (Free): Date fields in forms, such as birthday, start date or due date.
- `date-range-picker` (Free): Booking stays, rentals or trips with a first and last day, counted in nights.
- `dropdown` (Free): Choosing one option from a list too long for radio buttons, such as a country, language…
- `elastic-slider` (Free): Sliders that should feel physical, stretching a little when pushed past the end.
- `morph-select` (Free): A compact choice in a toolbar or header, such as Sort by or a view filter…
- `multi-select` (Free): Choosing several options from a long list, such as languages, skills or notification types.
- `radio-cards` (Free): Picking a plan, shipping option or payment method where each choice deserves a card with a…
- `radio-group` (Free): Choosing exactly one option where every option should be visible, such as delivery speed or plan…
- `range-histogram-slider` (Free): Price filters in shopping apps that show how many items fall in each price band.
- `rating` (Free): Asking people to rate a product, a ride or an experience from one to five stars.
- `segmented-control` (Free): Switching between two to five views of the same content, such as Day, Week and Month.
- `slider` (Free): Adjusting a value along a range where position matters, such as volume, brightness or distance.
- `switch` (Free): Settings that apply immediately, such as Notifications, Dark mode or Location access.
- `time-picker` (Free): Setting alarms, reminders, appointments or opening hours.
- `toggle-group` (Free): Representing persistent formatting, layout or filter state.
- `week-strip` (Free): Habit, fitness or diary apps that focus on this week.
- `emoji-picker` (Pro): Choosing emoji for messages and reactions.

## Feedback

- `alert` (Free): Messages that belong to a screen or section, such as "Your trial ends in 3 days"…
- `avatar` (Free): Showing a person in comments, chats, contact lists and profile headers.
- `badge` (Free): Status labels such as New, Beta, Paid or Overdue.
- `countdown` (Free): Launches, live events, auctions or sales that start at a set time.
- `empty-state` (Free): Empty lists, such as no messages yet or no saved items, with a way forward.
- `onboarding-checklist` (Free): Getting-started cards with setup tasks, such as Add a photo, Invite a friend and Turn on…
- `page-dots` (Free): Showing which page you're on in an onboarding carousel or photo gallery.
- `progress` (Free): Uploads, downloads and installs where you know how far along it is.
- `skeleton` (Free): Placeholders while a feed, profile or card loads, shaped like the content to come.
- `snackbar` (Free): A reversible result with one named application action, such as Undo or Retry.
- `spinner` (Free): Short waits with no known progress, such as loading a screen or refreshing.
- `stepper` (Free): Checkout, sign-up or setup flows with named steps, such as Cart, Shipping and Payment.
- `toast` (Free): Brief non-blocking status feedback; use Snackbar for one application action and Dialog for decisions.
- `morph-loader` (Pro): Branded or expressive waits with no known completion amount.

## Text and motion

- `animated-counter` (Free): Dashboards where a number counts up when it appears or changes, such as revenue or followers.
- `expandable-text` (Free): Long descriptions, reviews or bios that should start short with a Read more link.
- `fade-in-view` (Free): Content that gently fades and rises into place as people scroll to it, like features on…
- `slot-text` (Free): Prices, balances or scores that should roll digit by digit when they change, like a slot…
- `text` (Free): Every piece of text in your app, so sizes come from one type scale and follow…
- `text-morph` (Free): Button or status labels that change, like Follow → Following or Send → Sent.
- `text-reveal` (Free): Onboarding headlines or welcome messages that appear word by word.
- `text-shimmer` (Free): Status text while something works, such as "Thinking…" in an AI chat or "Generating preview".
- `gradient-text` (Pro): Give one word weight: a plan name, a hero word or an upgrade prompt.

## Effects

- `confetti` (Free): A moment worth celebrating: a goal reached, a streak kept, a first order placed.
- `snowfall` (Free): A winter or holiday mood over a hero, a greeting or a seasonal screen.
- `emoji-rain` (Pro): A message or moment with a feeling of its own: a birthday wish, a thank-you, a…
- `fireworks` (Pro): The biggest moments: a new year, a level or milestone reached, a launch.
- `season-transition` (Pro): Turning a seasonal look on or off: the screen goes under snow and comes back wearing…
- `sparkles` (Pro): One thing on a screen that is special: an upgrade button, a premium plan, a new…

## Cards

- `card-stack` (Free): Swipe-to-decide flows: matching, triaging a reading list or reviewing flashcards one at a time.
- `expandable-card` (Free): A dashboard of short summaries, such as health, budget or device stats, where each tile opens…
- `flip-card` (Free): Flashcards for learning: a question on the front and the answer on the back.
- `food-card` (Free): A horizontal row of food categories at the top of a delivery or restaurant screen, such…
- `info-card` (Free): A list of topics people open for more, such as plans, guides, settings groups or catalogue…
- `listing-card` (Free): Stays, homes or rooms people browse and compare by photo, price and rating.
- `metric-card` (Free): Dashboard tiles for one key number, such as active users, revenue or steps today, with how…
- `table-card` (Free): A short summary of settings or plan limits.
- `time-of-day-card` (Free): A daily focus summary with a greeting and progress.
- `boarding-pass-card` (Pro): The next flight on a travel or trips screen, with the route, gate, seat and boarding…
- `cover-card` (Pro): A campaign or collection hero where the photo carries the message, such as a new season's…
- `credit-card` (Pro): A wallet or banking screen that shows the customer's card the way it looks in their…
- `gradient-card` (Pro): A home screen with a few big destinations, such as Components, Themes and Motion, each with…
- `product-spotlight-card` (Pro): A featured product at the top of a shop or category screen, such as this week's…

## Lists and data display

- `accordion` (Free): FAQ and help screens where each question opens to show its answer.
- `carousel` (Free): Onboarding slides, feature tours or photo galleries that people swipe through.
- `filter-bar` (Free): Search results and lists with quick filters like Open now, Under $20 and Free delivery.
- `list-row` (Free): Settings screens with rows like Notifications, Privacy and Account.
- `list-section` (Free): Grouping related rows in settings, such as Account, Notifications and Privacy.
- `reorderable-list` (Free): Letting people reorder a short list, such as playlist tracks, priorities or home screen sections.
- `timeline` (Free): Order tracking: placed, packed, shipped, delivered.
- `usage-meter` (Free): Storage, data or credit allowances, such as 12 of 15 GB used.
- `avatar-group` (Pro): Showing who's in a team, a chat or an event with overlapping avatars.
- `swipeable-list` (Pro): Inboxes, chat lists and task lists whose rows keep quick actions (Read, Mute, Archive, Delete) behind…

## Overlays and iOS modals

- `dialog` (Free): Confirming important actions, such as Delete project? or Sign out?
- `menu` (Free): An overflow button (⋯) with options like Edit, Share and Delete.
- `modal-presets` (Free): Opening screens as native modals, page sheets, form sheets with detents, or full-screen modals.
- `popover` (Free): Small panels attached to a button, such as a share target picker or a quick setting.
- `sheet` (Free): Give a short task or list room at the bottom of the current screen.

## Navigation

- `header-collapsing` (Free): Inbox, library or settings screens with a big bold title that shrinks into a compact bar…
- `header-large-title-preset` (Free, helper): Using the native stack's large title on iOS but in your own theme colours.
- `header-search` (Free): Feeds and libraries where search is one tap away from anywhere, as in social and media…
- `native-tabs-preset` (Free, helper): Using Expo Router's native tabs, the system tab bar with Liquid Glass on iOS 26, styled…
- `quick-actions` (Free): Listing a few quick actions in a menu or a sheet, with progress and a retry…
- `tab-bar-basic` (Free): Apps with three to five top-level sections, such as Home, Search, Library and Profile, that need…
- `tab-bar-core` (Free, helper): Build a custom tab-bar view over the shared router model and scroll state.
- `tab-bar-icon` (Free): Render an icon and badge consistently inside a tab bar.
- `top-tabs` (Free): Switching between sibling views inside one screen, such as For you, Following and Trending.
- `action-morph-menu` (Pro): Giving any button, bar or toolbar the action-morph quick-action menu.
- `bottom-accessory` (Pro): A mini player, active timer or ongoing call bar that stays above the tab bar on…
- `drawer` (Pro): An app's main destinations and recent items one swipe away: chats, notes, folders or accounts.
- `header-collapsing-hero` (Pro): Profile, recipe, album or place screens that open with a big photo and a title over…
- `native-tabs-action` (Pro): Native tabs with a create, compose or scan button beside the bar, drawn by the system…
- `tab-bar-action-morph` (Pro): A centre button that opens a small set of quick actions, such as New note, Photo…
- `tab-bar-glass-action` (Pro): iOS 26-style navigation: a glass pill of tabs with a separate round button beside it for…
- `tab-bar-notch` (Pro): A bar whose one main action sits in a notch cut to its shape, like a…

## Tab bars

- `tab-bar-aurora` (Pro): Music, wellness, travel, creative and lifestyle apps that want colour to be the bar's whole character.
- `tab-bar-bag` (Pro): Shopping apps where the bag is a tab and adding an item should land in it.
- `tab-bar-flap` (Pro): Travel, transit, ticketing and timetable apps, or anything with a retro, mechanical feel.
- `tab-bar-neon` (Pro): Nightlife, music, gaming and evening apps that want a bar with a night-time sign's character.
- `tab-bar-orbit` (Pro): Apps whose one main action takes a moment and is worth watching: publishing a post, uploading…
- `tab-bar-pendant` (Pro): Calm home, living and lifestyle apps where the selected tab should feel lit rather than highlighted.
- `tab-bar-pixel` (Pro): Games, game hubs and playful apps that want an 8-bit look all the way down to…
- `tab-bar-slab` (Pro): Bold, print-like or brutalist apps: shops, zines, music and portfolio apps with flat colour and hard…
- `tab-bar-slingshot` (Pro): Messaging, posting and sharing apps whose main job is sending something, with a Send or Post…
- `tab-bar-slosh` (Pro): Calm, tactile apps: wellness, hydration, weather, journaling, music and anything about water or flow.
- `tab-bar-spotlight` (Pro): Calm media and reading apps, where the selected tab should feel lit rather than highlighted.

## Charts

- `activity-heatmap` (Pro): Daily calendar activity without timezone shifts or invented missing values.
- `bar-chart` (Pro): Compare categories with signed grouped or stacked bars.
- `donut-chart` (Pro): A ring of shares with an optional central readout.
- `funnel-chart` (Pro): Read ordered conversions, segmented counts and optional flow.
- `gauge` (Pro): A measurement against a known range and labelled thresholds.
- `line-chart` (Pro): Compare measured time series with scrubbing, keyed transitions and optional areas.
- `pie-chart` (Pro): Read exact values and shares in a full circular plot.
- `radar-chart` (Pro): Compare profile shapes across shared, independently bounded measures.
- `sankey-flow` (Pro): Follow nonnegative weighted flows through an acyclic graph.
- `sparkline` (Pro): A compact trend that can be decorative or explored.
- `streamgraph` (Pro): Explore the composition of positive measures over time.
- `sunburst` (Pro): Explore hierarchical parts through a window of concentric rings.
- `waffle-chart` (Pro): One hundred cells showing exact fractional shares with stable rounding.

## Special

- `signature-pad` (Free): Collecting a signature for a delivery, a consent form, a contract or a receipt.
- `height-picker` (Pro): Asking for a height in onboarding, a health profile or a fitness goal.
- `muscle-map` (Pro): Select trained muscle groups or heads and show a buyer-defined level scale.
- `peek-window` (Pro): A quick look at a chat, article, order or photo from a list, without leaving it.
- `receipt-printer` (Pro): A run, order or payment summary people enjoy watching print and want to share.
- `seat-map` (Pro): Assign places to several travellers from a supplied layout.
- `special-core` (Pro, helper): Building a ruler, tape, dial, wheel or zoomable canvas that should feel like the rest of…
- `weight-picker` (Pro): Asking for a body weight in onboarding, a health profile or a daily weigh-in.

## Screen blocks

- `settings-account` (Free, screen): An account page reached from settings: photo, name, email, plan and deletion.
- `settings-detail` (Free, screen): Notification, privacy, appearance or any other settings sub-page.
- `settings-grouped` (Free, screen): The main settings screen of a consumer app: account, personalisation, privacy and data, legal, community, support…
- `assistant-chat` (Pro, screen): A streaming AI conversation: serif markdown answers with a working status row, steps and sources, an…
- `assistant-history` (Pro, screen): The chat list of an assistant kept in a push drawer: search, navigation rows, Pinned and…
- `assistant-home` (Pro, screen): The first screen of an AI assistant: a greeting, your latest chat and a composer with…
- `chat-contact` (Pro, screen): A contact profile with shared media, links, documents and conversation preferences.
- `chat-conversation` (Pro, screen): A message thread with replies, attachments, reactions, delivery receipts and voice-note controls.
- `chat-inbox` (Pro, screen): A searchable conversation list with pinned and archived chats, unread counts and reversible actions.
- `habit-detail` (Pro, screen): The page a habit opens to from Today: how it is going (streaks and the last…
- `habit-today` (Pro, screen): The home of a habit tracker: the day's habits with a ring that fills as they…
- `music-album` (Pro, screen): Show an album, single, EP or playlist the listener opened from the home, a menu or…
- `music-home` (Pro, screen): The home tab of a music app: mood chips that filter the feed, the listener's pinned…
- `music-player` (Pro, screen): Give a music app one player for every screen: MusicPlayerLayer docks a mini player above the…
- `shop-checkout` (Pro, screen): The last screen of a shopping flow: the bag reviewed, the address, delivery and way to…
- `shop-home` (Pro, screen): The home of a store app: a few covers that turn by themselves, the categories as…
- `shop-product` (Pro, screen): The page a product tile, a search result or a related product opens in a shop…
- `social-explore` (Pro, screen): A discovery tab in a photo or video app: a grid of posts to browse, with…
- `social-feed` (Pro, screen): A photo and video feed with stories, native video, discovery, photo carousels and a gesture-driven reel…
- `social-profile` (Pro, screen): Your own profile as a tab: + to create, the account switcher on your username, ☰…
- `social-reels` (Pro, screen): A full-screen feed of short vertical videos that people swipe through, with likes, comments and sharing.
- `social-stories` (Pro, screen): Full-screen stories from a story rail: timed photo and video segments, a reply bar and a…
- `stocks-detail` (Pro, screen): The page a watchlist row or a search result opens: one symbol's price, chart, stats and…
- `stocks-watchlist` (Pro, screen): The home of an investing or trading app: the account's value, its chart and the symbols…
- `water-history` (Pro, screen): The page a water tracker's history button opens: which days of a month reached their goal…
- `water-today` (Pro, screen): The home of a water tracker: how much has been drunk today, seen at a glance…
