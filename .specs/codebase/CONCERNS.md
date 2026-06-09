# Codebase Concerns

**Analysis Date:** 2026-06-09

## Fragile Areas

### Google Meet DOM Selectors

- **Files:** `extension/caption-parser.js`, `extension/content.js`
- **Why fragile:** Meet does not expose a captions API; selectors (`jsname`, `aria-label`, classes) change without notice
- **Common failures:** CC region not detected; speaker/text parsed incorrectly; capture stops after Meet update
- **Safe modification:** Change `caption-parser.js` first; keep cascading fallbacks; test with live DOM
- **Test coverage:** No automated tests

### Caption Stabilization Logic

- **Files:** `extension/content.js` (`processCaptionRows`, `handleSpeakerChange`, `finalizeIfStable`)
- **Why fragile:** Race between POST and PATCH if server is slow; rapid speaker change may lose intermediate line
- **Common failures:** `PATCH /captions/last` returns 404 if previous POST failed; duplication if stabilization and speaker change coincide
- **Safe modification:** Test full flow with server running; do not reduce `STABILITY_MS` without validating transcript quality
- **Test coverage:** None

## Security Considerations

### Local API Without Authentication

- **Risk:** Any local process can read/write to the server and database
- **Files:** `server/index.js`, `server/db.js`
- **Current mitigation:** Bind to `127.0.0.1` only; restricted CORS
- **Recommendations:** Do not expose on `0.0.0.0`; add optional token if public bind is needed in the future

### CORS Permissive for Extension Origins

- **Risk:** Any installed Chrome extension could theoretically call the API if it knows the port
- **Files:** `server/index.js` (cors middleware)
- **Current mitigation:** Non-standard port (3847); localhost only
- **Recommendations:** Add shared `X-Meet-Transcript-Token` header between extension and server

### User Transcript Data on Disk

- **Risk:** Database at `~/.meet-transcript/` contains plaintext transcripts
- **Files:** `server/db.js`
- **Current mitigation:** Path in user home, outside the repo
- **Recommendations:** Document sensitivity; consider at-rest encryption in future versions

## Tech Debt

### No Offline Queue

- **Issue:** If server goes down during a meeting, captions are lost
- **Files:** `extension/content.js`, `extension/background.js`
- **Why:** v1 decision — simplicity over resilience
- **Impact:** Data loss on mid-call server failure
- **Fix approach:** Buffer in `chrome.storage.local` with flush on reconnect

### Hardcoded Server URL

- **Issue:** Fixed `SERVER_URL` in `extension/background.js` and `content.js` (beforeunload)
- **Files:** `extension/background.js:1`, `extension/content.js` (beforeunload fetch)
- **Why:** v1 simplicity
- **Impact:** Port change requires editing multiple files
- **Fix approach:** Centralize in `chrome.storage.sync` or manifest constant

### Storage Permission Unused

- **Issue:** `storage` declared in manifest but not used
- **Files:** `extension/manifest.json`
- **Impact:** Low — extra permission with no current benefit
- **Fix approach:** Use for config or offline queue; or remove permission

### Schema Migrations Inline

- **Issue:** `CREATE TABLE IF NOT EXISTS` in `db.js` — no migration versioning
- **Files:** `server/db.js`
- **Impact:** Future schema changes hard to apply on existing databases
- **Fix approach:** `schema_version` table + numbered migrations

## Known Bugs / Edge Cases

### chrome.alarms Minimum Period

- **Symptoms:** `periodInMinutes: 0.4` may be rounded to 1 minute by Chrome
- **Trigger:** Service worker keepalive
- **Files:** `extension/background.js:92`
- **Workaround:** Acceptable — keepalive is not critical
- **Root cause:** `chrome.alarms` API requires minimum 1 minute in production

### beforeunload End Meeting Race

- **Symptoms:** `ended_at` may not be saved if tab closes abruptly
- **Trigger:** Closing Meet tab quickly
- **Files:** `extension/content.js` (beforeunload fetch)
- **Workaround:** End via popup "Stop capture"
- **Root cause:** `fetch` keepalive does not guarantee delivery; no Native Messaging

### Multiple Meetings Same Tab Navigation

- **Symptoms:** New session may be created without ending previous one if URL changes within Meet
- **Files:** `extension/content.js`
- **Workaround:** Stop capture manually before switching calls

## Performance Bottlenecks

### MutationObserver on document.body

- **Problem:** Initial observer on `document.body` with `subtree: true` until CC region is found
- **Files:** `extension/content.js:startObserver`
- **Cause:** Meet DOM is large; frequent mutations trigger `scanCaptions`
- **Improvement path:** Re-attach observer only to CC region when found; disconnect from `document.body`

### Synchronous SQLite Writes per Caption Update

- **Problem:** Each PATCH/POST blocks Node event loop (acceptable for caption volume)
- **Files:** `server/db.js`
- **Measurement:** Not measured — expected volume < 1 write/second
- **Improvement path:** Keep synchronous until profiling indicates a problem; WAL already enabled

## Dependencies at Risk

### better-sqlite3 (Native Addon)

- **Risk:** Native module — rebuild required on Node/OS changes
- **Impact:** `npm install` may fail without build tools (Python, node-gyp)
- **Migration plan:** Document build prerequisites; future alternative: `sql.js` (WASM, slower)

### Google Meet UI

- **Risk:** Unversioned changes to Meet frontend
- **Impact:** Capture stops completely
- **Migration plan:** Monitor selectors; maintain HTML fixtures for parser tests

## Missing Critical Features

### Automated Tests

- **Problem:** Zero automated coverage
- **Current workaround:** Manual curl + real call testing
- **Blocks:** Safe refactoring of parser and stabilization logic
- **Approach:** See `TESTING.md` — prioritize tests for `caption-parser.js` and `db.js`

### Auto-enable Captions

- **Problem:** User must enable CC manually
- **Current workaround:** Warning in popup
- **Blocks:** Zero-touch capture
- **Approach:** v1.1 — simulate CC button click (fragile)

### Meeting Deduplication

- **Problem:** Each call entry creates a new `meetings` record, even for the same `meet_code`
- **Files:** `server/db.js:createMeeting`, `extension/content.js:ensureMeetingSession`
- **Current workaround:** Filter by `meet_code` in export
- **Approach:** Reuse active meeting if `ended_at IS NULL` and same code

## Test Coverage Gaps

| Critical area | Coverage | Risk |
|---------------|----------|------|
| `caption-parser.js` | 0% | High — main failure point |
| `content.js` stabilization | 0% | High |
| `server/db.js` | 0% | Medium |
| `server/index.js` routes | Manual | Medium |
| Meet E2E flow | Manual | High — only real test possible today |
