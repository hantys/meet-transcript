# Testing Infrastructure

## Test Frameworks

**Unit/Integration:** Not configured  
**E2E:** Not configured  
**Coverage:** No tool configured

The project has no `*.test.js` or `*.spec.js` files, and no test dependencies in `package.json`.

## Test Organization

**Location:** No `test/` or `__tests__/` directory  
**Naming:** N/A  
**Structure:** N/A

## Testing Patterns

### Unit Tests

**Approach:** Not implemented  
**Natural candidate:** `extension/caption-parser.js` — pure DOM functions, isolatable with HTML fixtures  
**Gap:** No runner or fixtures in the repository

### Integration Tests

**Approach:** Manual verification via `curl` against a running server  
**Location:** Documented in `README.md` and `AGENTS.md`  
**Example:**
```bash
curl -s http://127.0.0.1:3847/health
curl -s -X POST http://127.0.0.1:3847/meetings \
  -H "Content-Type: application/json" \
  -d '{"url":"https://meet.google.com/abc-defg-hij"}'
```

### E2E Tests

**Approach:** Manual testing in Chrome with a real Meet call  
**Blocker:** Requires authenticated Google session and active CC — not automatable without heavy infrastructure (Playwright + Google account)

## Test Execution

**Commands available today:**

| Command | What it verifies |
|---------|------------------|
| `npm run server` | Server starts without error |
| `curl http://127.0.0.1:3847/health` | API responds |
| `npm run export` | CLI reads database and lists meetings |
| Reload extension at `chrome://extensions` | Valid manifest and scripts |

**Configuration:** No test config files (jest.config, vitest.config, etc.)

## Coverage Targets

**Current:** 0% automated  
**Goals:** Not documented  
**Enforcement:** None (no CI)

## Test Coverage Matrix

| Code Layer | Required Test Type | Location Pattern | Run Command | Status |
|------------|-------------------|------------------|-------------|--------|
| DOM parser | Unit | `extension/caption-parser.js` | N/A | **none** — high priority |
| Content capture logic | Unit/Integration | `extension/content.js` | N/A | **none** |
| Background HTTP relay | Integration (mock fetch) | `extension/background.js` | N/A | **none** |
| REST API routes | Integration | `server/index.js` | manual `curl` | **manual only** |
| Database layer | Unit/Integration | `server/db.js` | N/A | **none** — test with in-memory SQLite |
| Export CLI | Integration | `server/export.js` | `npm run export` | **manual only** |
| Popup UI | E2E/Manual | `extension/popup.js` | Manual inspection | **manual only** |
| Meet DOM capture | E2E | `extension/` | Real call | **manual only** |

## Parallelism Assessment

| Test Type | Parallel-Safe? | Isolation Model | Evidence |
|-----------|----------------|-----------------|----------|
| Unit (future parser) | Yes | Pure functions, no global state | `caption-parser.js` has no side effects |
| Integration DB (future) | No | Shared database at `~/.meet-transcript/` | `db.js` uses fixed filesystem path |
| Manual curl | No | Same server and database | `server/index.js` single process |
| Meet E2E | No | Single Chrome session | Requires real browser |

**Recommendation:** `db.js` tests should use `MEET_TRANSCRIPT_DB=:memory:` or a temporary file per test.

## Gate Check Commands

| Gate Level | When to Use | Command |
|------------|-------------|---------|
| Quick | After server changes | `curl -s http://127.0.0.1:3847/health` |
| API | After route changes | curl sequence: `POST /meetings` + `POST /captions` + `PATCH /captions/last` |
| Extension | After extension changes | Reload at `chrome://extensions` + test on real call |
| Export | After export changes | `npm run export -- --meeting <id>` |
| Full | Before release | Server + curl + manual extension + export |

## Recommended Test Additions (not implemented)

1. **Native Node test runner** (`node --test`) for `caption-parser.js` with HTML fixture
2. **Supertest** or direct `fetch` for Express routes with in-memory DB
3. **Fixtures** in `test/fixtures/extension/` (must stay outside `extension/` — Chrome rejects `_` names)
