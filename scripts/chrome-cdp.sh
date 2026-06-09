#!/usr/bin/env bash
# Abre o Google Chrome com depuração remota, usando o perfil logado (macOS).
# Feche o Chrome por completo (Cmd+Q) antes de rodar este script.

set -euo pipefail

PORT="${CHROME_DEBUG_PORT:-9222}"
USER_DATA_DIR="${CHROME_USER_DATA_DIR:-$HOME/Library/Application Support/Google/Chrome}"
PROFILE="${CHROME_PROFILE:-Default}"
CHROME_APP="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

if [[ ! -x "$CHROME_APP" ]]; then
  echo "Google Chrome não encontrado em: $CHROME_APP" >&2
  exit 1
fi

if pgrep -xq "Google Chrome"; then
  echo "Feche o Google Chrome por completo (Cmd+Q) antes de continuar." >&2
  echo "O Playwright precisa do mesmo perfil em que você já está logado." >&2
  exit 1
fi

echo "Abrindo Chrome (perfil: $PROFILE, CDP: $PORT)…"
echo "Depois rode: PLAYWRIGHT_CDP_URL=http://127.0.0.1:$PORT MEET_URL=<sua-call> npm run test:e2e:meet"

exec "$CHROME_APP" \
  --remote-debugging-port="$PORT" \
  --user-data-dir="$USER_DATA_DIR" \
  --profile-directory="$PROFILE"
