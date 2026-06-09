# Testes E2E (Playwright)

## Executar

```bash
npm run test:e2e
```

O Playwright sobe o servidor automaticamente em `http://127.0.0.1:3847` antes dos testes.

## Cenários cobertos

- `api-flow.spec.js` — health, fluxo REST completo, viewer estático
- `extension-load.spec.js` — extensão MV3 carrega no Chromium e parser processa fixture HTML

## Teste manual com Google Meet real

Testes contra uma chamada real exigem login Google e CC ativo. Não rodam em CI.

Para validar manualmente:

1. `npm run server`
2. Carregar a extensão em `chrome://extensions`
3. Entrar numa reunião Meet com legendas ativas
4. Verificar captura em `http://127.0.0.1:3847`
