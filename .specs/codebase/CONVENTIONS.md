# Code Conventions

Patterns observed in the existing codebase — document what **is**, not theoretical ideals.

## Naming Conventions

### Files

- **kebab-case** for extension and server JS files
- Examples: `caption-parser.js`, `content.js`, `background.js`, `popup.js`, `db.js`, `export.js`

### Functions/Methods

- **camelCase** for functions
- Examples: `findCaptionRegion`, `pushCaptionUpdate`, `insertCaption`, `updateLastCaption`, `ensureMeetingSession`

### Variables

- **camelCase** for variables and state
- Examples: `meetingId`, `lastSpeaker`, `lastText`, `linesSaved`
- Centralized state object: `state` in `content.js`

### Constants

- **UPPER_SNAKE_CASE** for configuration constants
- Examples: `SERVER_URL`, `CAPTION_LABELS`, `STABILITY_MS`, `POLL_MS`, `DB_PATH`, `DATA_DIR`

### Message Types (extension)

- **UPPER_SNAKE_CASE** for message types between scripts
- Examples: `START_MEETING`, `CAPTION_LINE`, `CAPTION_UPDATE`, `END_MEETING`, `CHECK_SERVER`, `GET_STATUS`

## Code Organization

### Import/Dependency Declaration

**Server (ES modules):**
```javascript
import express from 'express';
import { createMeeting, endMeeting } from './db.js';
```
- Third-party imports first, then local imports
- Extension does not use imports — scripts loaded via `manifest.json` in declared order

### File Structure

**Server (`index.js`):**
1. Imports
2. Config constants (`PORT`, `HOST`)
3. Express setup (middleware)
4. Routes grouped by resource
5. `app.listen()`

**Content script (`content.js`):**
1. Parser reference (`MeetCaptionParser`)
2. `state` object
3. Message and session helpers
4. Capture/stabilization logic
5. Observer/polling lifecycle
6. `chrome.runtime.onMessage` listener
7. Auto-start and `beforeunload`

**Parser (`caption-parser.js`):**
1. IIFE wrapper
2. Private internal functions
3. Export via `global.MeetCaptionParser = { ... }`

## Type Safety/Documentation

**Approach:** JavaScript without TypeScript; minimal JSDoc

- Header comment only in `caption-parser.js` explaining purpose
- No type annotations on parameters or return values
- Implicit contracts via JSON field names (`meetCode`, `meetingId`, `isFinal`)

## Error Handling

### Server

- Input validation in routes → `400` with `{ error: 'message in Portuguese' }`
- Resource not found → `404`
- No global try/catch — SQLite errors propagate as 500

**Example (`server/index.js`):**
```javascript
if (!url) {
  res.status(400).json({ error: 'url é obrigatório' });
  return;
}
```

### Extension

- `sendMessage` with `.catch(() => null)` — silent failures in the content script
- Background returns `{ ok: false, error: error.message }` in catch
- `checkServer()` returns `{ online: false }` without throwing

**Example (`extension/background.js`):**
```javascript
} catch (error) {
  sendResponse({ ok: false, error: error.message });
}
```

## API Response Conventions

| Status | Format |
|--------|--------|
| Create success | `201` + `{ meetingId, meeting }` or `{ caption }` |
| Read success | `200` + object or named array (`meetings`, `captions`) |
| Validation error | `400` + `{ error: string }` |
| Not found | `404` + `{ error: string }` |

## Language/Locale

- **API error messages:** Portuguese
- **Popup UI:** Portuguese
- **Server logs:** Portuguese
- **Code names (functions, variables):** English

## Comments/Documentation

**Style:** Code is mostly self-explanatory; comments only where context is not obvious

- `caption-parser.js`: module comment at the top
- No TODO/FIXME in project source code
- External documentation in `README.md` and `AGENTS.md`

## Git Conventions

- `.gitignore` excludes: `node_modules/`, `*.db`, `meeting-*.md`, `meeting-*.json`
- No CI configured
- Commits not automated by agents
