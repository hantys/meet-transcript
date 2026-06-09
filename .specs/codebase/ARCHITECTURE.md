# Architecture

**Pattern:** Decoupled local client-server (Chrome extension + REST API + SQLite)

## High-Level Structure

```
┌─────────────────────────────────────────────────────────┐
│                    Google Chrome                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ popup.js     │  │ background.js│  │ content.js   │  │
│  │ (UI status)  │  │ (HTTP relay) │  │ (DOM capture)│  │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  │
│         │    chrome.runtime.sendMessage      │          │
│         └──────────────────┼──────────────────┘          │
└──────────────────────────┼──────────────────────────────┘
                           │ fetch HTTP
                           ▼
              ┌────────────────────────┐
              │  server/index.js       │
              │  Express REST :3847    │
              └───────────┬────────────┘
                          │ better-sqlite3 (sync)
                          ▼
              ┌────────────────────────┐
              │  ~/.meet-transcript/   │
              │  meet-transcript.db    │
              └────────────────────────┘
```

## Identified Patterns

### Message Relay (MV3 Extension)

**Location:** `extension/content.js` → `extension/background.js`  
**Purpose:** Content scripts do not call the API via `fetch` (except on `beforeunload`); the service worker centralizes HTTP  
**Implementation:** `chrome.runtime.sendMessage` with typed message types (`START_MEETING`, `CAPTION_LINE`, etc.)  
**Example:** `content.js:pushCaptionUpdate` sends `CAPTION_LINE` or `CAPTION_UPDATE`; `background.js` maps to `POST /captions` or `PATCH /captions/last`

### DOM Scraping with Stabilization

**Location:** `extension/caption-parser.js`, `extension/content.js`  
**Purpose:** Meet captions change with every syllable — avoid blind INSERTs  
**Implementation:**
- `MutationObserver` + poll every 1s
- Same utterance: `PATCH /captions/last`
- Speaker change: finalize previous line, `POST` new line, increment `sequence`
- After 2000ms with no change: `is_final = true`

**Example:** `content.js:processCaptionRows`, `content.js:finalizeIfStable`

### Prepared Statements (Data Access)

**Location:** `server/db.js`  
**Purpose:** Low-latency synchronous writes  
**Implementation:** `stmts` object with `db.prepare()`; exported functions (`insertCaption`, `updateLastCaption`, etc.)  
**Example:** `db.js:stmts.insertCaption`

### IIFE Module (Isolated Parser)

**Location:** `extension/caption-parser.js`  
**Purpose:** Testable DOM logic without Chrome APIs  
**Implementation:** IIFE that exposes `globalThis.MeetCaptionParser`  
**Example:** `caption-parser.js:findCaptionRegion`, `getCaptionRows`

## Data Flow

### Caption capture (main flow)

```
Meet DOM mutation
  → content.js:scanCaptions()
  → caption-parser.js:getCaptionRows(region)
  → content.js:processCaptionRows()
  → content.js:pushCaptionUpdate()
  → background.js:saveCaptionLine() | updateCaptionLine()
  → server/index.js:POST /captions | PATCH /captions/last
  → db.js:insertCaption() | updateLastCaption()
  → SQLite (WAL mode)
```

### Session start

```
User joins meet.google.com/xxx-xxxx-xxx
  → content.js:isInCall() → startCapture()
  → content.js:ensureMeetingSession()
  → background.js:startMeeting() → POST /meetings
  → db.js:createMeeting()
  → returns meetingId to content script
```

### Session end

```
User closes tab / clicks Stop in popup
  → content.js:endMeetingSession()
  → final PATCH of last caption
  → background.js:endMeeting() → POST /meetings/:id/end
  → beforeunload: fetch keepalive to /meetings/:id/end (fallback)
```

### Transcript export

```
npm run export -- --meeting <id>
  → server/export.js
  → db.js:listCaptions(), getMeeting()
  → .md or .json file in cwd
```

## Code Organization

**Approach:** Separation by deployable component (extension vs server), not by DDD layer

**Structure:**

| Logical layer | Physical location |
|---------------|-------------------|
| DOM capture | `extension/caption-parser.js`, `extension/content.js` |
| Extension orchestration | `extension/background.js` |
| UI | `extension/popup.html`, `extension/popup.js` |
| HTTP API | `server/index.js` |
| Persistence | `server/db.js` |
| Export CLI | `server/export.js` |
| Extension config | `extension/manifest.json` |

**Module boundaries:**

- `extension/` does not import code from `server/` — communication is HTTP only
- `server/export.js` reuses `server/db.js` — the only internal server coupling
- Root `package.json` only orchestrates scripts — no dependencies of its own

## Database Schema

```
meetings (1) ──< captions (N)
```

- `meetings`: one session per Meet call
- `captions`: transcript lines with `sequence` and `is_final`
- Index: `idx_captions_meeting (meeting_id, sequence)`
- WAL mode enabled in `db.js`
