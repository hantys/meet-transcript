# Testes E2E (Playwright)

## CI / desenvolvimento (browser isolado)

```bash
npm run test:e2e
```

Sobe o servidor em `http://127.0.0.1:3847` automaticamente. Os testes `api` e `extension` usam Chromium headless sem login Google.

## Testar com **seu Chrome logado** (recomendado para Meet real)

O Playwright **não pode** abrir um segundo Chrome com o mesmo perfil enquanto o seu Chrome está aberto. Use o modo **CDP**: o teste se conecta ao Chrome que você já usa, com sua conta Google e extensões instaladas.

### Pré-requisitos

1. Extensão carregada no seu Chrome (`chrome://extensions` → pasta `extension/`)
2. `npm run server` rodando (ou deixe o Playwright subir sozinho no `test:e2e:meet`)
3. URL de uma reunião ativa

### Passo a passo (macOS)

**Terminal 1** — feche o Chrome por completo (`Cmd+Q`), depois:

```bash
chmod +x scripts/chrome-cdp.sh   # só na primeira vez
./scripts/chrome-cdp.sh
```

Isso abre o Chrome com o perfil **Default** e porta de depuração `9222`. Se você usa outro perfil:

```bash
CHROME_PROFILE="Profile 1" ./scripts/chrome-cdp.sh
```

**Terminal 2** — rode o teste apontando para sua call:

```bash
PLAYWRIGHT_CDP_URL=http://127.0.0.1:9222 \
MEET_URL=https://meet.google.com/xxx-xxxx-xxx \
npm run test:e2e:meet
```

O teste usa a aba do **seu** Chrome (sessão logada), verifica o painel lateral e a captura no SQLite.

### Variáveis de ambiente

| Variável | Uso |
|----------|-----|
| `PLAYWRIGHT_CDP_URL` | Conecta ao Chrome aberto (ex.: `http://127.0.0.1:9222`) |
| `MEET_URL` | URL da reunião a testar |
| `CHROME_PROFILE` | Nome do perfil (`Default`, `Profile 1`, …) — só no `chrome-cdp.sh` |
| `CHROME_USER_DATA_DIR` | Caminho dos dados do Chrome (avançado) |
| `USE_CHROME_PROFILE=1` | Abre perfil real sem CDP — **feche o Chrome antes** |

### Teste manual (sem Playwright)

1. `npm run server`
2. No **seu** Chrome habitual, entre na reunião
3. Confirme o painel lateral à direita e o status do servidor
4. Abra `http://127.0.0.1:3847`

## Cenários cobertos

| Arquivo | Browser | Login Google |
|---------|---------|--------------|
| `api-flow.spec.js` | — | Não |
| `extension-load.spec.js` | Isolado | Não |
| `extension-side-panel.spec.js` | Isolado (fixture) | Não |
| `meet-real.spec.js` | **CDP / perfil real** | Sim |

`meet-real` não roda em CI sem `PLAYWRIGHT_CDP_URL` e sessão válida.
