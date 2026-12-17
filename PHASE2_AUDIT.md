# FilmX phase 2
Each row records a flow inspected in the working tree. Static checks do not imply device coverage.

|Screen / service|Problem|Priority|Fix|Status|Evidence|
|---|---|---|---|---|---|
|Library storage|Undo, merge and repeated saves overwrite date|P0|Preserve timestamps and original guest keys|Fixed|Node roundtrip and legacy date tests passed|
|Firestore|Offline calls may hang or return incomplete data|P0|Bound waits, scoped read-only snapshot and retry|Implemented|Rules passed, outage simulation pending|
|Auth|Registration signs in transiently, account changes can leave stale local views|P0|Scope by UID, check write ownership and reset drafts|Implemented|Account emulator suite and Android guest import and logout passed|
|TMDB|Network loss hides saved movie details|P0|Cache public metadata and fall back to saved entries|Implemented|Saved details opened in airplane mode, exact cache source unconfirmed|
|Home / Browse|Generic ranking, history lacks removal and clear|P1|Taste seeds, de-duplicate rows, history actions|Implemented|Ranking test passed|
|Search|Duplicate saves, immediate partial filters, no actor lookup|P1|Single save, draft filters and people search|Implemented|Android Nolan biography, filmography and four active filters|
|Details|Static cast, limited metadata, hidden rating removal|P1|Actor routes, credits, facts, explicit reset|Implemented|Android facts, rating and watched tested|
|Trailer|Only external URL|P1|Embedded player plus fallback and timeout|Implemented|Android in-app playback passed, fallback and fullscreen untested|
|Library|Watched remains in queue, folder creation needs extra tap|P1|Offer removal and save to new folder|Implemented|Android create-and-add and Watchlist prompt tested|
|Comments / RTDB|No replies, reactions, edited timestamps, copy or feedback|P0|Owner rules and live discussion controls|Implemented|Emulator ownership, replies, edits and duplicate-like tests passed|
|Profile|Editing mixed into overview, no persistent photo|P1|Separate editor and sandboxed UID image|Implemented|Android gallery crop and display name passed after import fix|
|Match|Deployment prerequisite blocks demos|P1|Private one-device round with identical deck|Implemented|Unit cases plus Android six-film round, one mutual match saved|
|First visit|No preference setup|P1|Skippable four steps and settings re-entry|Implemented|Pixel 7 reached all four pages and saved|
|Tickets|Watched entries have no souvenir|P2|Date-safe tickets, export and hide|Fixed|Android share preview, PNG save and rating persistence after restart passed|
|Wrapped / DNA|No period recap|P2|Dated statistics and accessible story|Implemented|Month, year and all time tests passed|
|Discover|No group planning|P2|Movie Night invitation and supported filters|Implemented|Android invitation and trailer opened|
|Achievements|No persistent milestones|P2|Derived progress and scoped first unlock|Implemented|Progress test and Android unlock toast passed|
|Theme / i18n / controls|Trailing label keys, sheet keyboard and touch feedback|P1|Localize, refine motion, keyboard and tap areas|Implemented|Static labels passed, Android Mongolian light settings and reduced motion sampled|
|SDK / QA|18 Expo recommendations and limited device tests|P1|Check compatible packages, bundle and run isolated tests|Partial|Doctor 19/20. Six version recommendations remain|
|Root navigation|Logout on root dispatched POP_TO_TOP|P1|Guard dismissAll with canDismiss|Fixed|Typecheck only after fix|
|Profile / Home|Unnamed account appeared as guest|P1|Use signed-in fallback|Fixed|Static review|
|Ticket gallery|Android image save failed|P1|Use compatible media save API|Fixed|Gallery file count increased by one|
|Controls|Long chips could overflow|P1|Allow wrapping|Implemented|Full font scale matrix pending|

## Validation boundaries

Pixel 7 Android emulator with Expo Go and demo-filmx. Confirmed first-launch preferences and restart, Trending grid, movie actions, collection rename with two films, ticket and DNA values, Wrapped opening, one-device match, local profile edit and live comment creation, like and edit. The automated emulator run passed rules, account lifecycle and three-user online Match tests. No remote writes for tests or deployments.

Remaining checks include each pagination path, all filter combinations, zero-match rendering, ticket removal, story gestures, account photo restart, extended Firestore outages, physical devices, iOS runtime and a full theme, language and assistive technology matrix.

Expo Doctor suggested @expo/ui ~58.2.0, expo ~58.1.4, expo-router ~58.1.1, react-native 0.88.2, react-native-screens ~4.31.0 and react-native-worklets 0.13.3. Kept the tested versions together pending coordinated native validation.

Final checks passed for npm ls --depth=0, TypeScript, Expo lint, 12 Node tests and both Hermes exports in .expo/phase2-final. Exports validate bundling only.

## Android duplicate key follow-up

|Screen / service|Problem|Priority|Fix|Status|Evidence|
|---|---|---|---|---|---|
|Home|Hero and animated sections both keyed by refresh counter|P0|Separate hero and sections prefixes while preserving refresh remounts|Fixed|React Children.toArray test covers initial render and two refreshes|
|Actor search and cast|Overlapping pages could repeat people, failed pagination replaced results|P1|Merge by person ID, reset on locale changes, retain results during retry|Fixed|Namesakes and page overlap unit test, retry UI awaits device check|
|Library and history|Legacy numeric and text IDs can stringify to the same FlatList key|P1|Normalize saved rows on load and snapshot restore, retain newest by timestamp, deduplicate folders and search terms|Fixed|Mixed ID and input preservation test|
|Match and roulette|Winner may also appear in reel, matches can repeat across response entries|P2|Separate winner, voting and result identities, deduplicate matches|Implemented|Static review|
|Filters, mood and company|Translated text used as identity|P2|Key fixed options by their selection slots|Implemented|Static review|

Reviewed both FlatList extractors, mapped children, carousel slides, indicators, comments, routes and animated remounts. Movie IDs stay stable across reordering. Slides and pagination dots have separate parents. TypeScript, lint and 15 Node tests passed. The original physical device was not connected for a retest.

## Expo Go runtime compatibility

|Screen / service|Problem|Priority|Fix|Status|Evidence|
|---|---|---|---|---|---|
|Comments|Unavailable RelativeTimeFormat caused a render crash|P0|Guard Intl and provide English and Mongolian fallback with safe timestamp handling|Fixed|Both languages, absent Intl, missing methods, nonconstructible and throwing implementations tested|
|Details and Tickets|Locale calendar support varies across runtimes|P1|Guard DateTimeFormat, validate dates and provide numeric fallback|Fixed|TSX render with mocked native controls and no Intl|
|Comments / RTDB|Malformed snapshots could send objects into text nodes|P1|Validate author and text, use unknown time for invalid values|Implemented|Typecheck and missing timestamp render|
|Catalog and Actor|Partial pages, missing videos, credits, ratings or corrupt cache|P1|Validate movie and person results and use safe detail defaults|Implemented|Movie row tests, partial detail render and typecheck|
|Tickets, Discover and Profile|Unsafe star repetition, array.at and optional photo API|P1|Validate score, index reel directly, load file module only on demand and check asset|Implemented|Negative rating render and static checks|

Inspected application Intl calls, constructors, native dependencies against the installed Expo module list and imports via TypeScript. 18 Node tests and lint passed. Render tests use React server rendering with in-memory data and native controls replaced. They do not exercise a device, Firebase or gallery permissions.

## Watched and personal rating follow-up

|Screen / service|Problem|Priority|Fix|Status|Evidence|
|---|---|---|---|---|---|
|Details and Zustand|Automatic history save rejected simultaneous user actions through busy guard|P0|Serialize writes per library generation and reject stale sessions|Fixed|Before fix 1 of 4 writes completed. After fix all four persisted on reload for guest adapter and signed-in emulator|
|Firestore and saved records|Inconsistent legacy serialization and optional movie fields|P0|Shared document formatter, millisecond timestamps, validated scores and supported genres|Fixed|19 unit/render tests, library write and reload checks, negative emulator rules cases|
|Permissions|Generic retry toast hid write rejection|P0|Dev-only sanitized Firebase diagnostics, explicit permission state and retry|Implemented|Wrong owner produced permission-denied and restored prior rating and watched state. Active remote policy unverified|
|Profile features|Failed saves could affect derived state|P1|Preserve rollback before queued actions and test reloaded models|Verified locally|DNA minutes and average, ticket ID, milestone count, history, collections, favorites and queue checked|
|Details layout|Header overlaid title and uneven action spacing|P1|Dedicated header above scroll area, measured title transition, full-width 2x2 grid and five equal star targets|Implemented|React render smoke test, physical layout review pending|

Guest tests recreate Zustand with the same in-memory AsyncStorage adapter. Authenticated tests use demo-filmx emulators, fresh stores and an auth sign-out/sign-in cycle. No physical process restart, live project access or rules deployment in this pass.
