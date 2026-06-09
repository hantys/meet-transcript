# Tasks: Painel lateral v1.2

| # | Task | Dep | Done when |
|---|------|-----|-----------|
| T1 | `cc-enabler.js` + testes unitários | — | `cc-enabler.test.js` passa |
| T2 | `side-panel.js` + `side-panel.css` + testes | — | `side-panel.test.js` passa |
| T3 | Integrar em `content.js` (mount, sync, status) | T1, T2 | painel recebe updates de legenda |
| T4 | `OPEN_VIEWER` em `background.js` | — | abre aba correta |
| T5 | Atualizar `manifest.json` (scripts + css) | T2 | extensão carrega sem erro |
| T6 | E2E `e2e/extension-side-panel.spec.js` | T3, T5 | painel visível em URL de call |
| T7 | Gate: `npm test` + `test:coverage` + `test:e2e` | T1–T6 | todos verdes |
