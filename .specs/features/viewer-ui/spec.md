# Feature: Viewer UI + Data Dir no servidor

## Requisitos

| ID | Requisito |
|----|-----------|
| R1 | `MEET_TRANSCRIPT_DATA_DIR` padrão = `server/data/` (junto ao código do servidor) |
| R2 | Banco SQLite em `{DATA_DIR}/meet-transcript.db` |
| R3 | Tela web servida pelo Express em `http://127.0.0.1:3847` |
| R4 | Listar reuniões e exibir transcrição com falante e texto |
| R5 | Atualização automática para reuniões em andamento (polling) |
| R6 | Visual dark, inspirado no painel lateral do Tactiq (referência: `docs/tela_do_plugin.png`) |

## Fora de escopo (v1)

- Notas persistidas no banco (textarea com localStorage apenas)
- Autenticação
- Edição de transcrições

## Verificação

- `curl http://127.0.0.1:3847/health` retorna `db` em `server/data/`
- Abrir `http://127.0.0.1:3847` mostra a interface
- Selecionar reunião exibe legendas da API existente
