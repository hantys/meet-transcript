# Feature: Painel lateral na reunião (v1.2)

**Referência visual:** `docs/tela_do_plugin.png`, `docs/tela_plugin2.png` (Tactiq)  
**Inspiração de tokens:** `server/public/app.css`

## Requisitos

| ID | Requisito | Prioridade |
|----|-----------|------------|
| R1 | Ao entrar numa call (`xxx-xxxx-xxx`), o painel lateral abre automaticamente à direita | Must |
| R2 | Painel exibe transcrição ao vivo (texto + falante), atualizada conforme legendas chegam | Must |
| R3 | Indicador de status do servidor (online/offline) visível no painel | Must |
| R4 | Indicador de status da captura (ativa, aguardando CC, pausada) | Must |
| R5 | Botão **Parar** encerra a sessão (`END_MEETING`) e para a captura | Must |
| R6 | Botão **Abrir no app web** abre `http://127.0.0.1:3847/?meeting={id}` | Must |
| R7 | Tentativa automática de ativar legendas (CC) ao iniciar — best-effort, com fallback manual | Should |
| R8 | Visual dark alinhado ao viewer web (oklch, tipografia system-ui) | Must |
| R9 | Painel não quebra se o servidor estiver offline (mostra erro, continua exibindo texto local) | Must |
| R10 | Popup da extensão permanece funcional (status compacto) | Must |

## Fora de escopo (v1.2)

- Aba “Pergunte à IA” / integração LLM
- Botões de compartilhar, screenshot, upgrade
- Notas persistidas no painel (já existem no viewer web via localStorage)
- Empurrar/redimensionar layout nativo do Meet (painel é `position: fixed` overlay)
- Chrome Side Panel API (painel é injetado na página, como Tactiq)

## Critérios de aceite

1. Entrar em `https://meet.google.com/abc-defg-hij` → painel `#meet-transcript-panel` visível
2. Com servidor rodando → dot verde + texto “Servidor online”
3. Com CC ativo e fala → texto aparece no painel em tempo real
4. Clicar Parar → captura para, status muda para pausado
5. Clicar Abrir app → nova aba com viewer (reunião atual se existir)
6. `npm test`, `npm run test:coverage`, `npm run test:e2e` passam

## Rastreabilidade de testes

| ID | Testes |
|----|--------|
| R1, R8 | `test/extension/side-panel.test.js`, `e2e/extension-side-panel.spec.js` |
| R2 | `test/extension/side-panel.test.js`, integração em `content` via mensagens |
| R3, R4, R5, R6 | `test/extension/side-panel.test.js`, `e2e/extension-side-panel.spec.js` |
| R7 | `test/extension/cc-enabler.test.js` |
| R9, R10 | regressão popup + testes existentes |
