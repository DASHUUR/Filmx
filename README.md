# FilmX

A bilingual movie discovery app for Expo SDK 58, React Native 0.88.1 and React 19.3. Movie metadata and artwork come from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.

## Local start

Use Node 22.18+ with npm for the app tests and Node 22 for the Cloud Functions runtime. On this workstation the app was also tested with Node 26. Run these commands from the repository root. Dependencies are already installed locally. For a fresh checkout run `npm ci` first.

```powershell
npx expo start --go --clear
```

Press a for an Android emulator or scan the QR code with a compatible client. For an existing Expo development build use `npx expo start --dev-client`. iOS simulator requires macOS. Native launcher artwork and the FilmX display name appear after the next native build. The existing generated Android folder and signing identifiers were left alone. The project slug and URL scheme are unchanged.

Keep the existing .env. On a fresh checkout use .env.example as a reference to supply your own values in an ignored .env.local file. Set EXPO_PUBLIC_TMDB_TOKEN to a TMDB API read token and EXPO_PUBLIC_FIREBASE_API_KEY to the matching Firebase client API key. The other Firebase client identifiers in src/config/firebase.ts must belong to the same project. The OMDb key is optional. Never place server credentials in Expo variables. EXPO_PUBLIC values ship in the client. Treat a previously committed key as visible in Git history and review API restrictions. No service-account key is required on the phone.

## Structure

- src/app contains the only route tree. The five tabs are Home, Search, Discover, Library and Profile. MovieDetails takes a numeric TMDB id. Browse supports paged catalog feeds and local history.
- src/ui.tsx and src/i18n.ts hold shared UI, motion, preferences and labels. src/components contains the filter controls, feed, account forms and comments.
- src/catalog.ts handles TMDB cancellation, concurrent request sharing, pagination and localization. Title searches use TMDB search with year. Runtime requires additional detail requests. Genre, rating and sorting for text searches apply to the loaded results. Empty queries use discover filters. Popular suggestions use daily trending titles, not private search logs.
- src/model.ts ranks candidates using TMDB score and genre frequencies. Favorites and watched films count once per unique film. Ratings of four or five add a genre vote. Watched and rated titles are excluded from suggestions. Mood uses mapped genres and a rating floor. DNA counts explicit watched entries only. Unknown runtimes contribute no minutes.
- src/store/favoriteStore.ts retains the original AsyncStorage favorites and watchlist keys. Signed-in lists use users/{uid}/{favorites,watchlist,watched,ratings,history}/{movieId}. Collection metadata lives under users/{uid}/collections/{id} and members under movies/{movieId}. An explicit import in Profile copies missing guest titles and ratings using transactions, leaves guest data intact and excludes custom folders. Recent search strings remain local per user.
- Comments use comments/{movieId}/{commentId}. Reads require sign-in. Only the owner may change text or remove a comment. The author UID, name snapshot and timestamp are immutable. Profile avatars use Firebase Auth profile metadata. Storage uploads are disabled and no Storage permissions are added.

## Firebase setup and release boundary

Enable Email/Password Authentication, Firestore and Realtime Database for the existing project. Review existing rules and back them up before any manual release. Merge unrelated access policies into these rule files first. Deploying these files directly replaces the corresponding remote rules. Existing data is not migrated automatically. The local rules deny unspecified paths. New lists and comments may fail until the corresponding rules are released.

Movie Match is disabled by default. Only enable EXPO_PUBLIC_MATCH_ENABLED=true after the backend and rules are ready. Both accounts must have verified email addresses. The host supplies a small list of TMDB IDs. A callable function in us-central1 allocates a random six-digit code and atomically checks membership and votes. Participants read only the shared view and presence. Raw votes and participant UIDs stay server-side. Each participant can close the room for both. Resume uses the last local code and room nonce. Access expires after two hours. Scheduled cleanup processes up to 500 expired rooms and 500 expired quota records per half hour. Function calls are rate limited per UID. Before a public release add App Check enforcement with a supported client and review abuse limits, budget alerts and the database region.

Cloud Functions deployment requires a billing-enabled Blaze project. Cloud Scheduler, database traffic and invocations can incur charges. Review [Functions setup](https://firebase.google.com/docs/functions/get-started) and [scheduled functions](https://firebase.google.com/docs/functions/schedule-functions) first. Built-in avatars do not require a storage bucket.

The following commands are for a future authorized release only. They were not executed. Confirm the project ID and default RTDB instance before deploying.

```powershell
npm ci --prefix functions
npx firebase-tools login
npx firebase-tools deploy --project YOUR_PROJECT_ID --only "firestore:rules,database"
npx firebase-tools deploy --project YOUR_PROJECT_ID --only "functions:movieMatch,functions:expireRooms"
```

## Validation

```powershell
npm test
npx tsc --noEmit
npm run lint
npm ls --depth=0
npx expo-doctor
npx expo install --check
npx expo export --platform android --platform ios --output-dir .expo/filmx-verified
```

Use a Java 21+ JDK for emulators. The following tests use a local demo project. No remote credentials are needed. If functions discovery is slow, set `$env:FUNCTIONS_DISCOVERY_TIMEOUT='60'` in PowerShell.

```powershell
npm ci --prefix functions
npx firebase-tools emulators:exec --project demo-filmx --only "database,firestore" "node tests/rules.mjs"
npx firebase-tools emulators:exec --project demo-filmx --only "auth,database,functions" "node tests/match.mjs"
```

## Classroom demo

Use Expo Go for SDK 58 or rebuild an older custom client for the added native modules. Guest mode needs TMDB connectivity for fresh movies. Open Discover and choose Movie Match on this device. Two players review the same deck with a private handoff. No Functions deployment is needed. Online rooms are opt-in.

Mark a film watched to reveal its ticket in Profile. Removing a ticket hides it locally and retains the watched record. The gallery photo, hidden ticket list, preference seeds and achievement unlocks stay on this device per account. Ticket exports to the system photo library are visible outside FilmX. Wrapped uses local calendar periods and keeps undated entries in all-time counts only. Saved metadata can be available offline. Reload after reconnecting to refresh signed-in lists.

Comment replies reference their parent in replyTo. Likes use commentLikes/{movieId}/{commentId}/{uid}. Test the updated database rules locally before using these features with a remote project.

For a local Android test start the following in a separate terminal.

```powershell
npx firebase-tools emulators:start --project demo-filmx --only "auth,firestore,database"
```

With the Android emulator running, use a second terminal.

```powershell
adb reverse tcp:9099 tcp:9099
adb reverse tcp:8080 tcp:8080
adb reverse tcp:9000 tcp:9000
$env:EXPO_PUBLIC_FILMX_EMULATORS="1"
npx expo start --go --android --clear
```

The switch is development-only. Close this terminal before returning to the configured Firebase project. For automated tests stop the interactive emulators first and install functions dependencies as above.

```powershell
$env:FUNCTIONS_DISCOVERY_TIMEOUT="60"
npx firebase-tools emulators:exec --project demo-filmx --only "auth,database,functions,firestore" "node tests/library.mjs --cloud && node tests/rules.mjs && node tests/accounts.mjs && node tests/match.mjs"
```

See PHASE2_AUDIT.md for coverage and limitations.

## Android library diagnostics

In development, check the Metro terminal for `[FilmX library]` and the action, Firebase code and sanitized diagnostic. A denied read of watched or ratings followed by a denied write points to missing path permissions or a mismatched account. A write-only denial can also indicate document validation. Check the project and signed-in account first. Guest saves use AsyncStorage.

The complete tested FilmX Firestore policy is in [firestore.rules](./firestore.rules). For manual review use `Get-Content -Raw -Encoding UTF8 .\firestore.rules | Set-Clipboard` in PowerShell. Compare with the active Cloud Firestore Rules tab, retain any unrelated required secure permissions and check for broader overlapping grants. Publishing replaces the active rules for that database. Updating a local file or restarting Expo does not publish it. Return to Library and retry after any manual change.
