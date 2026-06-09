# Meet Transcript

Extensão Chrome que captura legendas do Google Meet em tempo real e salva em SQLite no seu Mac.

## Como funciona

1. Um servidor local (Node.js) escuta em `http://127.0.0.1:3847`
2. A extensão observa o painel de legendas do Meet via `MutationObserver`
3. Cada linha capturada é enviada imediatamente ao servidor e gravada no SQLite

Banco de dados: `server/data/meet-transcript.db` (junto ao servidor, para revisão local)

## Pré-requisitos

- Node.js 18+
- Google Chrome

## Instalação

### 1. Servidor local

```bash
# Instalar dependências do servidor
cd server && npm install && cd ..

# Iniciar o servidor (deixe este terminal aberto)
npm run server
```

Confirme que está rodando:

```bash
curl http://127.0.0.1:3847/health
# Resposta esperada: {"ok":true,"db":"..."}
```

### 2. Extensão Chrome (modo desenvolvedor)

A extensão não está na Chrome Web Store — você carrega a pasta `extension/` diretamente no Chrome para testar.

1. Abra o Chrome e vá em `chrome://extensions`
2. No canto superior direito, ative **Modo do desenvolvedor**
3. Clique em **Carregar sem compactação** (*Load unpacked*)
4. Navegue até a raiz deste repositório e selecione a pasta **`extension/`** (não a raiz do projeto)
5. A extensão **Meet Transcript** deve aparecer na lista, com o ícone de quebra-cabeça padrão

**Dica:** fixe o ícone da extensão na barra de ferramentas (clique no ícone de extensões → alfinete ao lado de *Meet Transcript*) para acessar o popup de status com mais facilidade.

### 3. Testar a instalação

1. Com o servidor rodando (`npm run server`), clique no ícone da extensão
2. O popup deve mostrar **Servidor online**
3. Abra ou entre numa call do Meet (`https://meet.google.com/xxx-xxxx-xxx`)
4. Ative as **legendas (CC)** no Meet
5. Fale algo ou aguarde alguém falar — o contador de linhas no popup deve subir
6. Ao sair da call, verifique o banco:

```bash
npm run export
```

### Recarregar após mudanças no código

| O que mudou | O que fazer |
|-------------|-------------|
| Arquivos em `extension/` (`content.js`, `caption-parser.js`, etc.) | Em `chrome://extensions`, clique no botão **Recarregar** (↻) da extensão |
| `background.js` ou `manifest.json` | Recarregue a extensão **e** recarregue a aba do Meet (F5) |
| Código do servidor (`server/`) | Pare o servidor (Ctrl+C) e rode `npm run server` de novo |

Para depurar erros da extensão: em `chrome://extensions` → **Meet Transcript** → **Detalhes** → **Inspecionar visualizações** → *service worker* (requisições HTTP) ou abra o DevTools na aba do Meet (console do content script).

## Uso

1. Com o servidor rodando, entre numa reunião do Google Meet
2. **Ative as legendas (CC)** no Meet
3. A captura inicia automaticamente ao entrar na call
4. Clique no ícone da extensão para ver o status (servidor, linhas salvas, etc.)
5. Abra **http://127.0.0.1:3847** no navegador para visualizar as transcrições em tempo real

## Exportar transcrição

```bash
# Listar reuniões
npm run export

# Exportar em Markdown
npm run export -- --meeting 1

# Exportar em JSON
npm run export -- --meeting 1 --format json

# Salvar em arquivo específico
npm run export -- --meeting 1 --output ~/Desktop/reuniao.md
```

## API local

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/health` | Status do servidor |
| POST | `/meetings` | Criar sessão |
| POST | `/meetings/:id/end` | Encerrar sessão |
| GET | `/meetings` | Listar reuniões |
| GET | `/meetings/:id/captions` | Transcrição |
| POST | `/captions` | Inserir legenda |
| PATCH | `/captions/last` | Atualizar última legenda |

## Troubleshooting

**Servidor offline no popup**
- Rode `npm run server` na raiz do projeto

**Região CC não encontrada**
- Ative as legendas manualmente no Meet (botão CC)
- Aguarde alguns segundos e clique em "Atualizar status"

**Legendas não aparecem no banco**
- Verifique se está numa URL de call (`meet.google.com/xxx-xxxx-xxx`)
- Confira o console da extensão em `chrome://extensions` → Detalhes → Inspecionar service worker

## Variáveis de ambiente

| Variável | Padrão | Descrição |
|----------|--------|-----------|
| `PORT` | `3847` | Porta do servidor |
| `HOST` | `127.0.0.1` | Host do servidor |
| `MEET_TRANSCRIPT_DB` | `server/data/meet-transcript.db` | Caminho do banco |
| `MEET_TRANSCRIPT_DATA_DIR` | `server/data` | Diretório de dados (junto ao servidor) |
