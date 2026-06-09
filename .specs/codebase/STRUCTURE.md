# Project Structure

**Root:** `/Users/pedrofausto/projetos/meet-transcript`

## Directory Tree

```
meet-transcript/
├── .specs/
│   └── codebase/           # Brownfield documentation (this directory)
├── extension/              # Chrome MV3 extension
│   ├── manifest.json
│   ├── caption-parser.js
│   ├── content.js
│   ├── background.js
│   ├── popup.html
│   └── popup.js
├── server/                 # Node.js server + SQLite
│   ├── package.json
│   ├── package-lock.json
│   ├── index.js
│   ├── db.js
│   └── export.js
├── AGENTS.md               # Guide for AI agents
├── README.md               # User documentation
├── package.json            # Root scripts
└── .gitignore
```

**Outside the repository (runtime):**
```
~/.meet-transcript/
└── meet-transcript.db      # SQLite database created at runtime
```

## Module Organization

### Extension (`extension/`)

**Purpose:** Capture Google Meet captions and send them to the local server  
**Key files:**
- `manifest.json` — permissions, content scripts, service worker
- `caption-parser.js` — isolated DOM parser (no Chrome APIs)
- `content.js` — observer, stabilization, capture session
- `background.js` — HTTP relay to `127.0.0.1:3847`
- `popup.html/js` — status UI

### Server (`server/`)

**Purpose:** REST API and SQLite persistence  
**Key files:**
- `index.js` — Express routes
- `db.js` — schema, inline migrations, prepared statements
- `export.js` — Markdown/JSON export CLI

### Specs (`.specs/codebase/`)

**Purpose:** Engineering documentation for agents and developers  
**Key files:** STACK, ARCHITECTURE, CONVENTIONS, STRUCTURE, TESTING, INTEGRATIONS, CONCERNS

## Where Things Live

### Caption capture

- **DOM parsing:** `extension/caption-parser.js`
- **Observer + stabilization:** `extension/content.js`
- **HTTP relay:** `extension/background.js`
- **Injection config:** `extension/manifest.json` (content_scripts)

### Persistence

- **Schema + queries:** `server/db.js`
- **REST routes:** `server/index.js`
- **Physical file:** `~/.meet-transcript/meet-transcript.db`

### Transcript export

- **CLI:** `server/export.js`
- **npm script:** `package.json` → `npm run export`

### UI / Status

- **Popup:** `extension/popup.html`, `extension/popup.js`
- **Popup → content communication:** `chrome.tabs.sendMessage`

### Configuration

- **Server (port, host, DB):** env vars + defaults in `server/index.js`, `server/db.js`
- **Extension (allowed URLs):** `extension/manifest.json`
- **Server URL (hardcoded):** `extension/background.js` → `SERVER_URL`

## Special Directories

### `server/node_modules/`

**Purpose:** Server npm dependencies (express, better-sqlite3, cors)  
**Note:** Install with `cd server && npm install`

### `.specs/`

**Purpose:** Project specifications and documentation (TLC spec-driven)  
**Subdirs:** `codebase/` (brownfield), future `project/`, `features/`

## File Load Order (Extension)

Defined in `manifest.json`:

1. `caption-parser.js` — defines `globalThis.MeetCaptionParser`
2. `content.js` — consumes the parser and starts capture

Service worker (`background.js`) and popup load independently.
