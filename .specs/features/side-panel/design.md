# Design: Painel lateral na reunião

## Arquitetura

```
Meet page (content script)
├── cc-enabler.js      → tenta clicar botão CC (best-effort)
├── side-panel.js      → UI injetada (DOM + handlers)
├── content.js         → captura + alimenta painel + status poll
└── caption-parser.js  → (existente)

content.js ──sendMessage──► background.js ──HTTP──► server
side-panel handlers ──sendMessage──► background.js (OPEN_VIEWER, CHECK_SERVER)
```

## Componentes novos

| Arquivo | Responsabilidade |
|---------|------------------|
| `extension/cc-enabler.js` | Localizar e clicar botão de legendas; `isCaptionsActive()` |
| `extension/side-panel.js` | Criar/destruir painel; renderizar linhas; status dots; callbacks |
| `extension/side-panel.css` | Estilos dark (tokens espelhados do viewer) |

## Integração em `content.js`

1. `isInCall()` → `MeetSidePanel.mount(handlers)` + `startCcEnablerLoop()`
2. `applyCaptionPlan()` → `panel.syncFromState(displayLines)` após cada update
3. `setInterval(3s)` → `CHECK_SERVER` + `GET_STATUS` interno → `panel.setStatus()`
4. Handlers: `onStop` → `endMeetingSession()`, `onOpenViewer` → `OPEN_VIEWER` no background

## Mensagens novas

| Tipo | Direção | Ação |
|------|---------|------|
| `OPEN_VIEWER` | content → background | `chrome.tabs.create` com URL do viewer |
| `CAPTION_LIVE` | (interno) | content → side-panel, sem background |

## UI do painel

```
┌─────────────────────────────┐
│ ● Meet Transcript           │  ← status dot (servidor)
│   Servidor online · Capturando
├─────────────────────────────┤
│ Transcrição ao vivo         │
├─────────────────────────────┤
│                             │
│  Texto da fala atual...     │  ← scroll
│  João Silva                 │  ← falante (verde)
│                             │
├─────────────────────────────┤
│ [📄 App web]    [⏸ Parar]   │
└─────────────────────────────┘
```

- Largura: `360px`, `position: fixed`, `right: 0`, `top: 0`, `bottom: 0`, `z-index: 9999`
- Shadow DOM **não** usado (facilita testes com jsdom); prefixo de classes `mt-`

## Auto-enable CC (R7)

Loop com backoff (até ~30s):

1. Se `findCaptionRegion()` já achou região → parar
2. `MeetCcEnabler.tryEnable()` → clica botão se `aria-pressed="false"` ou equivalente
3. Repetir a cada 2s

**Risco documentado:** seletores do botão CC mudam com updates do Meet (CONCERNS.md). Falha silenciosa + mensagem no painel “Ative as legendas (CC)”.

## Decisão: overlay vs push layout

**Overlay (`fixed`)** — não mexe no DOM do Meet, menor risco de quebrar UI do Google. O usuário pode arrastar/redimensionar no futuro; v1.2 usa largura fixa.
