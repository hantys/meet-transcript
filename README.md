# Meet Transcript

Extensão Chrome que captura legendas (CC) do Google Meet em tempo real e persiste em SQLite local. Não usa APIs oficiais do Meet — lê o DOM da página.

| Componente | Onde | Função |
|------------|------|--------|
| Extensão Chrome (MV3) | `extension/` | Observa legendas no Meet e envia ao servidor |
| Servidor local | `server/` | API REST + gravação SQLite + viewer web |
| Banco de dados | `server/data/meet-transcript.db` | Transcrições persistidas localmente |

**Servidor e viewer:** [http://127.0.0.1:3847](http://127.0.0.1:3847) (apenas localhost)

## Como funciona

```
Google Meet (DOM)
    ↓ MutationObserver
extension/content.js  →  background.js  →  POST/PATCH
server/index.js  →  SQLite
    ↓
Viewer web (tempo real)
```

1. A extensão detecta o painel de legendas do Meet e estabiliza cada fala (~2s sem mudança = linha final)
2. Cada linha é enviada imediatamente ao servidor via HTTP localhost
3. O viewer web lista reuniões e exibe a transcrição ao vivo, com notas locais por sessão

## Pré-requisitos

- [Node.js](https://nodejs.org/) 18+
- Google Chrome

## Início rápido

```bash
# 1. Dependências
cd server && npm install && cd ..

# 2. Servidor (deixe rodando)
npm run server

# 3. Extensão — chrome://extensions → Modo do desenvolvedor → Carregar sem compactação → pasta extension/
```

Confirme o servidor:

```bash
curl http://127.0.0.1:3847/health
# {"ok":true,"db":"..."}
```

## Instalação da extensão

A extensão não está na Chrome Web Store. Para testar localmente:

1. Abra `chrome://extensions`
2. Ative **Modo do desenvolvedor** (canto superior direito)
3. Clique em **Carregar sem compactação**
4. Selecione a pasta **`extension/`** dentro deste repositório (não a raiz do projeto)
5. Fixe o ícone na barra de ferramentas (ícone de extensões → alfinete em *Meet Transcript*)

### Validar que tudo funciona

Use o **mesmo Chrome** em que você está logado no Google (não um browser isolado do Playwright). Carregue a extensão em `chrome://extensions` e entre na call normalmente.

1. Com `npm run server` rodando, abra o popup da extensão → deve mostrar **Servidor online**
2. Entre numa call do Meet (`https://meet.google.com/xxx-xxxx-xxx`)
3. Ao entrar na call, o **painel lateral** abre automaticamente à direita (estilo Tactiq)
4. A extensão tenta ativar as legendas (CC) sozinha; se não conseguir, ative manualmente
5. Fale ou aguarde alguém falar — a transcrição aparece no painel e no popup
6. Use **App web** no painel ou abra [http://127.0.0.1:3847](http://127.0.0.1:3847) para ver a transcrição completa
7. Ao sair da call, liste as reuniões salvas:

```bash
npm run export
```

### Recarregar após mudanças no código

| O que mudou | Ação |
|-------------|------|
| `content.js`, `caption-parser.js`, popup | Recarregar extensão em `chrome://extensions` (↻) |
| `background.js` ou `manifest.json` | Recarregar extensão **e** recarregar a aba do Meet |
| Código em `server/` | Parar o servidor (Ctrl+C) e rodar `npm run server` |

**Depuração:** `chrome://extensions` → Meet Transcript → Detalhes → *service worker* (HTTP) ou DevTools na aba do Meet (content script).

## Uso no dia a dia

1. Inicie o servidor: `npm run server`
2. Entre numa reunião do Google Meet com a extensão carregada
3. Ative as legendas (CC) — a captura começa automaticamente ao entrar na call
4. Acompanhe pelo popup da extensão ou pelo viewer em [http://127.0.0.1:3847](http://127.0.0.1:3847)

O viewer permite selecionar reuniões, ver legendas ao vivo (badge *Ao vivo*), adicionar notas (salvas no `localStorage` do navegador) e atualizar a lista manualmente.

## Exportar transcrição

```bash
npm run export                              # listar reuniões
npm run export -- --meeting 1               # Markdown
npm run export -- --meeting 1 --format json # JSON
npm run export -- --meeting 1 --output ~/Desktop/reuniao.md
```

## API local

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/health` | Status do servidor |
| POST | `/meetings` | Criar sessão |
| POST | `/meetings/:id/end` | Encerrar sessão |
| GET | `/meetings` | Listar reuniões |
| GET | `/meetings/:id/captions` | Transcrição completa |
| POST | `/captions` | Inserir legenda |
| PATCH | `/captions/last` | Atualizar última legenda (revisão ao vivo) |

## Desenvolvimento

### Instalar dependências de teste

```bash
npm install              # raiz — Playwright, jsdom, supertest
cd server && npm install # servidor — express, better-sqlite3
```

### Testes

```bash
npm test              # unitários + integração
npm run test:coverage # cobertura (mínimo 80% global)
npm run test:e2e      # Playwright — sobe o servidor automaticamente
```

Cenários E2E automatizados (`e2e/`):

- `api-flow.spec.js` — health, fluxo REST, viewer estático
- `extension-load.spec.js` — extensão MV3 carrega e parser processa fixture HTML

Teste com Meet real — usa **seu Chrome logado** (não browser isolado):

```bash
# Terminal 1: feche o Chrome (Cmd+Q), depois:
./scripts/chrome-cdp.sh

# Terminal 2:
PLAYWRIGHT_CDP_URL=http://127.0.0.1:9222 \
MEET_URL=https://meet.google.com/sua-call \
npm run test:e2e:meet
```

Mais detalhes em [`e2e/README.md`](e2e/README.md).

### Estrutura do projeto

```
meet-transcript/
├── extension/          # Extensão Chrome (MV3)
│   ├── caption-parser.js
│   ├── content.js
│   ├── background.js
│   └── popup.html/js
├── server/
│   ├── index.js        # API REST
│   ├── db.js           # SQLite
│   ├── export.js       # CLI de exportação
│   ├── public/         # Viewer web
│   └── data/           # Banco SQLite (padrão)
├── e2e/                # Testes Playwright
└── package.json        # Scripts npm
```

## Troubleshooting

**Servidor offline no popup**
- Rode `npm run server` na raiz do projeto
- Confirme com `curl http://127.0.0.1:3847/health`

**Região CC não encontrada**
- Ative as legendas manualmente no Meet (botão CC)
- Aguarde alguns segundos e clique em "Atualizar status" no popup

**Legendas não aparecem no banco**
- Verifique se a URL é de call (`meet.google.com/xxx-xxxx-xxx`)
- Inspecione o service worker em `chrome://extensions` → Detalhes
- Confira erros no console da aba do Meet

**Viewer vazio**
- O servidor precisa estar rodando antes da captura
- Reuniões só aparecem após a extensão criar uma sessão (`POST /meetings`)

## Limitações (v1)

- Auto-ativação de CC é best-effort — o Meet pode mudar o botão a qualquer momento
- Servidor deve estar rodando durante a reunião (sem fila offline)
- DOM do Meet muda sem aviso — seletores podem quebrar após updates do Google
- Sem transcrição por áudio, sincronização na nuvem ou Chrome Web Store

## Variáveis de ambiente

| Variável | Padrão | Descrição |
|----------|--------|-----------|
| `PORT` | `3847` | Porta do servidor |
| `HOST` | `127.0.0.1` | Host (apenas localhost) |
| `MEET_TRANSCRIPT_DB` | `server/data/meet-transcript.db` | Caminho do banco |
| `MEET_TRANSCRIPT_DATA_DIR` | `server/data` | Diretório de dados |
