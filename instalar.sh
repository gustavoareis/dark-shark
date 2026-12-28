#!/usr/bin/env bash
# Instala as skills no Claude Code e no Codex (Mac e Linux) com LINKS para a pasta skills/ deste repositório.
# É o mesmo que o instalar.ps1 faz no Windows: o que está no repositório é sempre o que o Claude e o Codex usam.
#
#   bash instalar.sh [--canais <pasta>] [--sem-atalho] [--sem-playwright]
#
# O que faz (pode rodar de novo quantas vezes quiser):
#   1. Em ~/.claude/skills (Claude Code) e ~/.agents/skills (Codex), troca cada cópia antiga por um link para
#      skills/<nome> deste repositório. As cópias antigas vão para <pasta>-backup/<data>/ (nada é apagado). Chave da pesquisa (key.txt) e
#      cliente OAuth (client_secret.json) que só existiam na cópia são trazidos para o repositório (fora do git).
#   2. Tira as skills com nomes de versões antigas (free-voice, cartoon-short, publicacao...), também para o backup.
#   3. Instala o Playwright e o Chromium uma vez só, na pasta dos canais (todos os vídeos usam o mesmo).
#   4. Cria o atalho "Dark Shark" (Mac: na mesa, .command; Linux: dark-shark.desktop na área de trabalho).
#   5. Roda o verificador e mostra o que ainda falta configurar.
set -euo pipefail

CANAIS="$HOME/canais"; ATALHO=1; PLAYWRIGHT=1
while [ $# -gt 0 ]; do
  case "$1" in
    --canais) CANAIS="$2"; shift 2 ;;
    --sem-atalho) ATALHO=0; shift ;;
    --sem-playwright) PLAYWRIGHT=0; shift ;;
    -h|--help|ajuda) sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Opção desconhecida: $1 (veja: bash instalar.sh --help)"; exit 1 ;;
  esac
done

azul() { printf '\n\033[36m%s\033[0m\n' "$1"; }
REPO="$(cd "$(dirname "$0")" && pwd -P)"
ORIGEM="$REPO/skills"
DESTINO="$HOME/.claude/skills"                    # Claude Code
DESTINOS=("$DESTINO" "$HOME/.agents/skills")      # e Codex (a mesma pasta serve a outros agentes)
QUANDO="$(date +%Y-%m-%d_%H%M%S)"
BACKUP="$HOME/.claude/skills-backup/$QUANDO"
SEGREDOS=(key.txt client_secret.json)

if ! command -v node >/dev/null 2>&1 || [ "$(node -p 'parseInt(process.versions.node)')" -lt 20 ]; then
  echo 'Instale o Node 20 ou mais novo antes (Mac: brew install node; Linux: o gerenciador de pacotes ou nodejs.org) e rode de novo.' >&2
  exit 1
fi

# traz os segredos que só existem na cópia antiga e move a pasta para o backup
guardar() {
  local pasta="$1" nova="$2" s
  for s in "${SEGREDOS[@]}"; do
    if [ -f "$pasta/$s" ] && [ ! -e "$ORIGEM/$nova/$s" ]; then cp "$pasta/$s" "$ORIGEM/$nova/$s"; echo "  trouxe $s para skills/$nova"; fi
  done
  mkdir -p "$BACKUP"
  mv "$pasta" "$BACKUP/"
}

for D in "${DESTINOS[@]}"; do
  BACKUP="$D-backup/$QUANDO"
  azul "1. Ligando as skills em $D"
  mkdir -p "$D"
  for d in "$ORIGEM"/*/; do
    d="${d%/}"; nome="$(basename "$d")"
    [ -f "$d/SKILL.md" ] || continue
    alvo="$D/$nome"
    if [ -L "$alvo" ]; then
      if [ "$(cd "$alvo" 2>/dev/null && pwd -P)" = "$d" ]; then echo "  ok       $nome"; continue; fi
      rm "$alvo" # tira só o link (aponta para outro lugar), não o conteúdo
    elif [ -e "$alvo" ]; then
      guardar "$alvo" "$nome"
    fi
    ln -s "$d" "$alvo"
    echo "  ligado   $nome"
  done
done
BACKUP="$HOME/.claude/skills-backup/$QUANDO"

azul '2. Skills de versões antigas (Claude Code)'
achou=0
for par in free-voice:voz cartoon-short:video-cartoon low-poly-short-generico:video-low-poly low-poly-short-mago:video-low-poly \
           videos-animados:video-animado pesquisa-tendencias:canal-pesquisa publicacao:canal-publicacao producao-em-serie:canal-producao; do
  velha="${par%%:*}"; nova="${par##*:}"
  if [ -e "$DESTINO/$velha" ] || [ -L "$DESTINO/$velha" ]; then
    achou=1
    if [ -L "$DESTINO/$velha" ]; then rm "$DESTINO/$velha"; else guardar "$DESTINO/$velha" "$nova"; fi
    echo "  removida $velha (backup em $BACKUP)"
  fi
done
[ "$achou" = 1 ] || echo '  nenhuma'

mkdir -p "$CANAIS"
if [ "$PLAYWRIGHT" = 1 ]; then
  azul "3. Playwright (render dos vídeos) em $CANAIS"
  (
    cd "$CANAIS"
    [ -f package.json ] || printf '{ "name": "canais", "private": true, "type": "module" }\n' > package.json
    if [ ! -d node_modules/playwright ]; then npm i --no-audit --no-fund playwright || echo '  npm falhou: o primeiro vídeo tenta de novo.'; else echo '  já instalado'; fi
    npx --yes playwright install chromium-headless-shell || echo '  o Chromium não instalou. No Linux, pode faltar biblioteca do sistema: npx playwright install-deps chromium'
  )
fi

if [ "$ATALHO" = 1 ]; then
  azul '4. Atalho'
  node "$DESTINO/canal-painel/tools/atalho.mjs" "$CANAIS" || echo '  não consegui criar o atalho; abra com o comando abaixo.'
fi

azul '5. Verificação'
node "$DESTINO/canal-painel/tools/verificar.mjs" "$CANAIS" || true
printf '\n\033[32mPronto. Abra o Dark Shark pelo atalho (ou: node "%s/canal-painel/tools/app.mjs").\033[0m\n' "$DESTINO"
echo 'O passo a passo do que falta configurar está em docs/primeiro-uso.md.'
