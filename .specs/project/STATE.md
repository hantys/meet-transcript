# Estado do projeto

**Atualizado:** 2026-06-09

## Decisões recentes

| Data | Decisão | Motivo |
|------|---------|--------|
| 2026-06-09 | Painel lateral injetado (`position: fixed`) em vez de Chrome Side Panel API | Comportamento igual ao Tactiq; overlay evita mexer no layout do Meet |
| 2026-06-09 | Auto-enable CC como best-effort (15 tentativas / 30s) | Pedido do usuário; seletores frágeis — fallback manual no painel |

## Concluído nesta sessão

- Feature v1.2 painel lateral: spec, design, implementação, testes

## Próximos passos sugeridos

- Notas no painel (localStorage, como no viewer)
- Botão recolher/expandir painel
- Fila offline (v1.3)
