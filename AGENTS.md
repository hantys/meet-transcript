# AGENTS.md — Meet Transcript

Guide for AI agents working in this repository.

## Overview

**Meet Transcript** captures Google Meet captions (CC) in real time and persists them to a local SQLite database. It does not use official Meet APIs — it reads the page DOM.

The project has two components coupled via HTTP:

| Component | Folder | Responsibility |
|-----------|--------|----------------|
| Chrome Extension (MV3) | `extension/` | Observe Meet captions and send them to the server |
| Local Node.js server | `server/` | REST API + SQLite persistence |

**Database:** `server/data/meet-transcript.db`  
**Server:** `http://127.0.0.1:3847` (localhost only)  
**Viewer:** `http://127.0.0.1:3847` (web UI to review transcripts)

## Architecture

```
Google Meet (DOM)
    ↓ MutationObserver + poll
extension/content.js
    ↓ chrome.runtime.sendMessage
extension/background.js
    ↓ fetch POST/PATCH
server/index.js
    ↓ better-sqlite3 (synchronous, WAL)
SQLite
```

### Extension message flow

| Type | Source | Target | Action |
|------|--------|--------|--------|
| `START_MEETING` | content | background | `POST /meetings` |
| `CAPTION_LINE` | content | background | `POST /captions` (new line) |
| `CAPTION_UPDATE` | content | background | `PATCH /captions/last` (live revision) |
| `END_MEETING` | content | background | `POST /meetings/:id/end` |
| `CHECK_SERVER` | popup | background | `GET /health` |
| `GET_STATUS` | popup | content | Local capture state |

The **background service worker** handles all HTTP requests. Content scripts do not call the API directly (except `fetch` with `keepalive` on `beforeunload` to end the session).

## File structure

```
meet-transcript/
├── AGENTS.md              # This file
├── README.md              # User documentation
├── package.json           # Scripts: server, export
├── extension/
│   ├── manifest.json      # MV3, host_permissions meet + localhost
│   ├── caption-parser.js  # DOM parser (no Chrome APIs — testable)
│   ├── content.js         # Observer, stabilization, capture session
│   ├── background.js      # HTTP relay to the server
│   ├── popup.html/js      # Status UI
├── test/
│   ├── fixtures/extension/  # Meet DOM HTML snapshots (anonymized)
│   └── extension/           # Unit tests for extension modules
├── server/
│   ├── package.json       # express, better-sqlite3, cors
│   ├── index.js           # REST routes + static UI
│   ├── db.js              # Schema, prepared statements, exports
│   ├── export.js          # Markdown/JSON export CLI
│   ├── data/              # SQLite (default MEET_TRANSCRIPT_DATA_DIR)
│   └── public/            # Web viewer (transcripts)
```

## SQLite schema

```sql
meetings (id, meet_code, title, url, started_at, ended_at)
captions (id, meeting_id, sequence, speaker, text, is_final, captured_at, updated_at)
```

- `is_final = 0`: caption still being rewritten by Meet
- `is_final = 1`: stable line (no changes for ~2s)
- `sequence`: speech order in the meeting (managed in `content.js`)

## REST API

| Method | Route | Usage |
|--------|-------|-------|
| GET | `/health` | Health check |
| POST | `/meetings` | Create session `{ url, meetCode?, title? }` |
| POST | `/meetings/:id/end` | End session |
| GET | `/meetings` | List meetings |
| GET | `/meetings/:id/captions` | Full transcript |
| POST | `/captions` | Insert caption |
| PATCH | `/captions/last` | Update last caption for the meeting |

All writes in `db.js` are **synchronous** via `better-sqlite3`. Keep it that way — low latency is a requirement.

## Fragile area: Google Meet DOM

Meet does not expose a captions API. The DOM changes without notice.

**Selectors (priority order in `caption-parser.js`):**
1. `[jsname="tgaKEf"]`
2. `[role="region"][aria-label="Captions"]` (and localized variants)
3. `[aria-live="polite"]` with heuristic scoring
4. Obfuscated classes — avoid adding new ones; prefer aria/jsname

**Stabilization (`content.js`):**
- Captions change with every syllable — do not INSERT on every blind mutation
- Same utterance: `PATCH /captions/last`
- New utterance or speaker change: `POST /captions` + increment `sequence`
- After `STABILITY_MS` (2000ms) with no change: set `is_final = true`

When fixing broken capture:
1. Inspect the live DOM in Meet with CC enabled
2. Update `caption-parser.js` first (isolated logic)
3. Do not change schema/API unless necessary
4. Test with `curl` on the server independently of the extension

## Testing policy (mandatory)

**Every code change MUST include tests.** Do not deliver a feature, bugfix, or refactor without corresponding tests. This is not optional.

Detailed reference: `.specs/codebase/TESTING.md`

### Test pyramid (priority)

1. **Unit** — isolated logic, fast, high branch coverage
2. **Integration** — API + SQLite, extension messaging, cross-module flows
3. **E2E** — full browser flow (mandatory for extension or capture changes)

Prioritize **critical path coverage** over trivial test count. Every PR/task must increase or maintain coverage — never reduce it without justification.

### Coverage targets

| Layer | Minimum target | Focus |
|-------|----------------|-------|
| `extension/caption-parser.js` | 90% | Selectors, speaker/text parsing, fallbacks |
| `server/db.js` | 90% | CRUD, `is_final`, `sequence`, edge cases |
| `server/index.js` | 85% | All routes, 400/404, validation |
| `extension/content.js` | 80% | Stabilization, speaker change, sequence |
| `extension/background.js` | 80% | HTTP relay, network errors |
| **Global** | 80% | Measured before considering a task complete |

### What to test by change type

| Change in | Unit | Integration | E2E |
|-----------|------|-------------|-----|
| `caption-parser.js` | **Required** (HTML fixtures) | — | If it affects real capture |
| `content.js` | Required (extracted/testable logic) | With `chrome.*` mock | **Required** |
| `background.js` | — | **Required** (mock `fetch`) | If it affects persistence |
| `server/db.js` | — | **Required** (SQLite `:memory:`) | — |
| `server/index.js` | — | **Required** (supertest/fetch) | — |
| `popup.js` | — | — | **Required** (Playwright) |
| New API route | — | **Required** | If consumed by the extension |

### E2E (mandatory)

E2E tests are **required** for any change that touches capture, the extension, or the user → Meet → SQLite flow.

**E2E stack:** Playwright (Chromium with extension loaded)

**Minimum scenarios that must exist and pass:**
- Server starts and responds on `/health`
- Extension loads without manifest errors
- Caption HTML fixture → parser extracts speaker + text
- `POST /meetings` + `POST /captions` + `PATCH /captions/last` → data in SQLite
- Simulated flow: DOM mutation → message → API → database record

**E2E with real Meet:** use `@e2e` / `test.e2e.js` — optional in CI, but the agent must create the test and document manual execution when Google login is required.

### Test file organization

```
test/
  fixtures/extension/    # Meet DOM HTML snapshots (anonymized)
  extension/             # *.test.js — parser and content unit tests
server/
  __tests__/             # *.test.js — db, routes, export
e2e/
  *.spec.js              # Playwright — full flows
```

**Naming convention:** `*.test.js` (unit/integration), `*.spec.js` (Playwright E2E)

### Test commands (Definition of Done)

Before considering any task complete, the agent MUST run:

```bash
npm test                  # unit + integration
npm run test:coverage     # coverage — verify targets above
npm run test:e2e          # Playwright E2E
```

If these scripts do not yet exist in `package.json`, **creating them is part of the task** — do not deliver code without test infrastructure.

### Rules for agents

1. **Never** mark a task as done without new or updated tests
2. **Never** remove existing tests without an equivalent replacement
3. Bugfix → regression test that fails before the fix
4. Prioritize testing observable behavior, not implementation details
5. Use real (anonymized) HTML fixtures for the parser — do not mock the entire DOM
6. Isolate `db.js` tests: `MEET_TRANSCRIPT_DB=:memory:` or a temp file per suite
7. If E2E is blocked by Google login, create the test with `test.skip` + instructions in `e2e/README.md` — but the test code must exist

## Code conventions

- **Vanilla JavaScript** — no TypeScript, no bundler, no framework
- **ES modules** on the server (`"type": "module"`)
- **IIFE** in `caption-parser.js` (loaded before `content.js` in the manifest)
- **Portuguese** for API error messages and popup UI (user-facing product copy)
- **Minimal changes** — do not refactor beyond task scope
- **Mandatory tests** — see "Testing policy" section above
- **No commits** unless the user explicitly requests them
- Do not commit `.db`, `node_modules/`, or generated `meeting-*.md/json` files

## Commands

```bash
# Install dependencies (server only)
cd server && npm install

# Tests (mandatory before delivering any change)
npm test
npm run test:coverage
npm run test:e2e

# Start server
npm run server

# Export transcripts
npm run export
npm run export -- --meeting 1
npm run export -- --meeting 1 --format json
```

## Verification by area

Manual verification complements tests — it does **not** replace `npm test` or `npm run test:e2e`.

### Server (`server/`)
```bash
npm run test -- --testPathPattern=server
npm run test:coverage -- server/
```

### Extension (`extension/`)
```bash
npm run test -- --testPathPattern=extension
npm run test:e2e
```

### Parser (`caption-parser.js`)
- Keep pure DOM functions with no dependency on `chrome.*`
- Export via `globalThis.MeetCaptionParser`
- **Always** add/update tests in `test/extension/caption-parser.test.js` with fixtures in `test/fixtures/extension/`
- **Never** put test folders inside `extension/` — Chrome rejects names starting with `_`

## Environment variables

| Variable | Default |
|----------|---------|
| `PORT` | `3847` |
| `HOST` | `127.0.0.1` |
| `MEET_TRANSCRIPT_DB` | `server/data/meet-transcript.db` |
| `MEET_TRANSCRIPT_DATA_DIR` | `server/data` |

## Design decisions (do not revert without discussion)

| Decision | Rationale |
|----------|-----------|
| HTTP localhost instead of Native Messaging | Simple setup, easy debugging |
| Synchronous `better-sqlite3` | Immediate write on every caption |
| Auto-capture when entering a call | UX without extra clicks |
| Manual CC (no auto-click) | Meet CC button changes with updates |
| No offline queue (v1) | Complexity deferred; server must be running |

## Out of scope (v1)

- Audio transcription (Whisper, Deepgram, etc.)
- Cloud sync
- Native Messaging
- Auto-enable captions in Meet
- E2E with real Google login in CI (test must exist; CI run may use `test.skip`)

## Common tasks

| Task | Where to change | Required tests |
|------|-----------------|----------------|
| Captions not captured | `extension/caption-parser.js`, then `content.js` | unit (fixture) + e2e |
| Error saving to database | `server/db.js`, `server/index.js` | integration db + api |
| Incorrect popup status | `extension/popup.js`, messages in `content.js` | e2e popup |
| New export format | `server/export.js` | integration export |
| New API route | `server/index.js` + function in `server/db.js` | integration api + e2e if extension consumes it |
| Extension permissions | `extension/manifest.json` | e2e load extension |
| Set up test infrastructure | `package.json`, `e2e/` | meta — unlocks all gates |

## Security

- Server listens on **127.0.0.1 only**
- CORS restricted to `chrome-extension://` and `null`
- Do not expose the server on the local network without authentication
- Do not commit credentials or `.db` files with real data
