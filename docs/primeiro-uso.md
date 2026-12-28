# Primeiro uso

Faça uma vez, nesta ordem. No fim, a aba **Canais → Configuração deste PC** da Central (ou o comando `node $HOME\.claude\skills\canal-painel\tools\verificar.mjs`) fica toda verde.

## 1. Programas

| Programa | Para quê | Como instalar |
|---|---|---|
| Node 20+ | rodar as skills e o app | `winget install OpenJS.NodeJS.LTS` |
| ffmpeg | montar os MP4 e conferir áudio | `winget install Gyan.FFmpeg` |
| Claude Code **ou** Codex | os botões do app que escrevem roteiro, montam cenas e preparam a publicação | Claude Code: `npm i -g @anthropic-ai/claude-code`, depois `claude` uma vez para entrar na conta. Codex: `npm i -g @openai/codex`, depois `codex` uma vez para entrar. Com os dois instalados o app usa o Claude Code; para trocar, veja "Escolha da IA" no README |
| Voice Studio | a narração (roda neste PC, de graça) | https://voicestudio.sh/pt-BR/ |
| Python 3.11+ e Whisper (opcional) | obrigatório só para a skill `video-animado`; nos outros formatos deixa a legenda no tempo exato | `py skills\video-animado\comum\preparar.py` |

Para os estilos da Lemo-Opuscar, instale também Git (com Git Bash no Windows) e FFmpeg 7+. Abra **Estilos** na Central para iniciar o download das prévias. O núcleo de renderização é preparado na primeira solicitação de um estilo. A narração usa o Voice Studio.

Depois de instalar, **abra um terminal novo** (o PATH só atualiza nele).

## 2. Instalar as skills

Na pasta do repositório:

```powershell
powershell -ExecutionPolicy Bypass -File .\instalar.ps1
```

No Mac ou no Linux: `bash instalar.sh` (opções `--canais <pasta>`, `--sem-atalho`, `--sem-playwright`). O atalho fica na mesa como `Dark Shark.command` (Mac) ou `dark-shark.desktop` (Linux).

O instalador:
- troca as pastas de `~/.claude/skills` (Claude Code) e `~/.agents/skills` (Codex) por **links** para `skills/` deste repositório. As cópias antigas vão para `~/.claude/skills-backup/<data>/` (ou `~/.agents/skills-backup/<data>/`) e nada é apagado. Se a cópia antiga tinha a sua chave (`key.txt`) ou o cliente OAuth (`client_secret.json`), eles são trazidos para o repositório, sempre fora do git;
- tira as skills com nomes antigos (`free-voice`, `cartoon-short`, `publicacao`...);
- instala o Playwright e o Chromium uma vez, em `~/canais` (todos os vídeos usam o mesmo);
- cria o atalho **Dark Shark** na área de trabalho;
- roda o verificador.

Pode rodar de novo quando quiser. Opções: `-Canais <pasta>` (se os canais não ficam em `~/canais`), `-SemAtalho`, `-SemPlaywright`.

## 3. Chave da YouTube Data API (pesquisa e caçar ideias)

Gratuita e só de leitura: 10.000 unidades por dia **por projeto do Google**, e uma pesquisa completa gasta ~1.000. Subir um vídeo com capa gasta ~1.650 do mesmo saldo, então a pesquisa e os envios dividem a cota. O app mostra quanto já foi gasto no dia (estimativa) e quantos envios ainda cabem. Não crie outros projetos para ganhar mais cota (as regras da API do YouTube proíbem): peça mais cota ao Google no formulário da auditoria (passo 4.3).

1. Entre em https://console.cloud.google.com/ e crie um projeto (ex.: "meus-canais").
2. **APIs e serviços → Biblioteca**: ative **YouTube Data API v3** e **YouTube Analytics API**.
3. **APIs e serviços → Credenciais → Criar credenciais → Chave de API**. Em "Restringir chave", limite à YouTube Data API v3.
4. Salve a chave em `skills\canal-pesquisa\key.txt` (ou cole no chat do Claude, que ele salva).

## 4. Cliente OAuth (subir vídeos, métricas e receita)

Use o mesmo projeto do Google Cloud.

1. **Google Auth Platform** (ou "Tela de consentimento OAuth"): tipo **Externo**, qualquer nome de app, o seu e-mail. Em **Público-alvo**, clique em **Publicar app**. Se ficar em "Teste", o login expira a cada 7 dias. No login, o Google mostra "app não verificado": como o app é seu, clique em **Avançado → Acessar**.
2. **Clientes → Criar cliente → App para computador**. Baixe o JSON e salve como `skills\canal-publicacao\client_secret.json`.
3. **Auditoria (importante):** vídeos enviados pela API de um projeto **não auditado** ficam travados como **privados**. Preencha o formulário de auditoria da YouTube API (https://support.google.com/youtube/contact/yt_api_form), explicando que é uma ferramenta própria para subir os vídeos do seu canal. É grátis, mas leva algumas semanas. Até sair, faça um teste com 1 vídeo; se ele travar como privado, suba pelo YouTube Studio com o `publicacao.md` de cada vídeo e registre o link com `lote.mjs postado`.

## 5. Criar o canal

Na Central: **Canais → + Novo canal** (ou no chat: "cria o canal X"). Preencha pelo menos:

| Campo | Exemplo | Por quê |
|---|---|---|
| Nicho | tutoriais absurdos em 3D low-poly | pesquisa e roteiros |
| Formato | `video-low-poly` | qual skill monta os vídeos |
| Persona | `mago` | só no low-poly |
| Voz (Voice Studio) | escolha na lista (o Voice Studio precisa estar aberto) | a narração de todos os vídeos |
| Frequência | `1 por dia` | o calendário automático |
| Horários | `18:00` (ou `12:00, 18:00`): um horário para cada vídeo do dia | o calendário automático |
| Fuso | `America/Sao_Paulo` (padrão `-03:00`) | a hora dos horários acima; um nome como `Europe/Lisbon` acompanha o horário de verão |
| Conteúdo para crianças | `não` | obrigatório no YouTube; decisão sua |

Depois: **Conectar YouTube** no cartão do canal. Faça o login com a conta do canal; se ela tiver vários canais, escolha o certo.

Pronto. O próximo passo é o [dia a dia](como-usar.md).
