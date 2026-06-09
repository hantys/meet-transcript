# External Integrations

## Google Meet (DOM Scraping)

**Service:** Google Meet (`https://meet.google.com/*`)  
**Purpose:** Source of closed captions displayed in the UI  
**Implementation:** `extension/content.js` + `extension/caption-parser.js`  
**Configuration:** `extension/manifest.json` → `host_permissions: ["https://meet.google.com/*"]`  
**Authentication:** User's Google session in Chrome (managed by Meet, not by this project)

**How it works:**
- Content script injected on all `meet.google.com` pages
- `MutationObserver` watches the caption region
- Selectors: `[jsname="tgaKEf"]`, `[role="region"][aria-label="Captions"]`, `[aria-live="polite"]`
- **No Meet REST API** — fragile integration subject to DOM changes

**User requirement:** Manually enable captions (CC) in Meet

## Local HTTP API (Extension ↔ Server)

**Service:** Local Node.js server  
**Purpose:** Bridge between Chrome extension and SQLite  
**Implementation:**
- Client: `extension/background.js` (`SERVER_URL = 'http://127.0.0.1:3847'`)
- Server: `server/index.js`
**Configuration:**
- Port: `3847` (env `PORT`)
- Host: `127.0.0.1` (env `HOST`)
- Permission: `extension/manifest.json` → `host_permissions: ["http://127.0.0.1:3847/*"]`
**Authentication:** None

### Endpoints consumed by the extension

| Method | Endpoint | Called by |
|--------|----------|-----------|
| GET | `/health` | `background.js:checkServer` |
| POST | `/meetings` | `background.js:startMeeting` |
| POST | `/meetings/:id/end` | `background.js:endMeeting`, `content.js:beforeunload` |
| POST | `/captions` | `background.js:saveCaptionLine` |
| PATCH | `/captions/last` | `background.js:updateCaptionLine` |

## SQLite (Local File)

**Service:** SQLite 3 via better-sqlite3  
**Purpose:** Persistence of meetings and captions  
**Implementation:** `server/db.js`  
**Configuration:**
- Path: `~/.meet-transcript/meet-transcript.db` (env `MEET_TRANSCRIPT_DB`)
- WAL mode: `db.pragma('journal_mode = WAL')`
- Foreign keys: ON
**Authentication:** N/A (local file)

## Chrome Extension Platform

**Service:** Chrome Extensions API (Manifest V3)  
**Purpose:** Script injection, service worker, popup, messaging  
**Implementation:** `extension/manifest.json` + scripts  
**Configuration:**

| Permission | Usage |
|------------|-------|
| `storage` | Declared (reserved for future use) |
| `tabs` | `popup.js` queries active Meet tab |
| `alarms` | Service worker keepalive (`background.js`) |
| `host_permissions` | Meet + localhost |

**Messaging flow:**
```
popup.js ──tabs.sendMessage──► content.js
content.js ──runtime.sendMessage──► background.js
popup.js ──runtime.sendMessage──► background.js
```

## CLI Export

**Service:** None external — reads local SQLite  
**Purpose:** Export transcripts in Markdown or JSON  
**Implementation:** `server/export.js`  
**Configuration:** Reuses `db.js` and database environment variables  
**Invocation:** `npm run export -- --meeting <id> [--format markdown|json]`

## API Integrations

No third-party API integrations (OpenAI, Google Cloud Speech, etc.).

## Webhooks

None.

## Background Jobs

| Job | System | Location | Purpose |
|-----|--------|----------|---------|
| Caption poll | `setInterval` 1s | `content.js` | Fallback if MutationObserver misses events |
| Stability check | `setTimeout` 2s | `content.js` | Mark caption as final |
| Service worker keepalive | `chrome.alarms` | `background.js` | Prevent SW from sleeping during capture |
| Popup refresh | `setInterval` 3s | `popup.js` | Refresh status in UI |

No queue system (Redis, Bull, etc.).

## Explicitly Absent Integrations (v1)

| Integration | Status | Reason |
|-------------|--------|--------|
| Native Messaging | Not used | Installation complexity |
| Google Meet API | Not publicly available | DOM scraping only |
| Cloud sync | Not implemented | Local-first scope |
| Audio capture / ASR | Not implemented | Out of scope for v1 |
