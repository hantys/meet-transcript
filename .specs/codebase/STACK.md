# Tech Stack

**Analyzed:** 2026-06-09

## Core

- **Language:** JavaScript (ES2022+)
- **Runtime:** Node.js >= 18
- **Package manager:** npm
- **Build:** None — no bundler, no transpiler
- **Pattern:** Two independent artifacts (Chrome extension + local server)

## Frontend (Chrome Extension)

- **Platform:** Chrome Extensions Manifest V3
- **UI:** Vanilla HTML/CSS/JS (`extension/popup.html`)
- **State:** In-memory `state` object in the content script; no Redux/Zustand
- **Styling:** Inline CSS in the popup (no CSS framework)
- **Browser APIs:** `chrome.runtime`, `chrome.tabs`, `chrome.alarms`, `MutationObserver`, `fetch`

## Backend (Local Server)

- **API Style:** REST over HTTP
- **Framework:** Express ^4.21.2
- **Database:** SQLite 3 via better-sqlite3 ^11.10.0 (synchronous API)
- **CORS:** cors ^2.8.5 (restricted to `chrome-extension://` and `null`)
- **Authentication:** None (localhost only)

## Testing

- **Unit:** Not configured
- **Integration:** Manual verification via `curl`
- **E2E:** Not configured (Meet capture requires a real session)

## External Services

- **Google Meet:** Extension target — DOM reading only, no official API
- **No external SaaS/backend** — everything runs locally

## Development Tools

- **Version control:** Git
- **Agent docs:** `AGENTS.md`
- **User docs:** `README.md`
- **Spec docs:** `.specs/codebase/` (this directory)

## Dependency Summary

### Root (`package.json`)

| Package | Version | Usage |
|---------|---------|-------|
| — | — | Script orchestration only (`server`, `export`) |

### Server (`server/package.json`)

| Package | Version | Usage |
|---------|---------|-------|
| express | ^4.21.2 | HTTP server and REST routes |
| better-sqlite3 | ^11.10.0 | Synchronous SQLite persistence |
| cors | ^2.8.5 | CORS for Chrome extension |

### Extension (`extension/`)

| Dependency | Usage |
|------------|-------|
| No npm packages | Static files loaded by Chrome |

## Runtime Configuration

| Variable | Default | Component |
|----------|---------|-----------|
| `PORT` | `3847` | Server |
| `HOST` | `127.0.0.1` | Server |
| `MEET_TRANSCRIPT_DB` | `~/.meet-transcript/meet-transcript.db` | SQLite |
| `MEET_TRANSCRIPT_DATA_DIR` | `~/.meet-transcript` | Data directory |
