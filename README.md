<p align="center"><img src="skills/canal-painel/app/logo.png" alt="Dark Shark" width="280"></p>

# Dark Shark

[![Testes](https://github.com/gustavoareis/dark-shark/actions/workflows/testes.yml/badge.svg?branch=main)](https://github.com/gustavoareis/dark-shark/actions/workflows/testes.yml)

Skills do Claude Code (e do Codex) para tocar canais dark no **YouTube** do começo ao fim, neste PC: pesquisar o nicho, escrever os roteiros, narrar no Voice Studio, montar os vídeos animados (Short vertical 1080x1920 ou vídeo longo 1920x1080, sempre com legenda), preparar título e capa, agendar no YouTube e medir o que funcionou.

Você só faz duas coisas por lote: **aprova os roteiros** e **clica em Subir**. O resto roda sozinho pelo **Dark Shark**, um app local com botões.

## Começar

1. Instale o Node 20+, o ffmpeg, o [Voice Studio](https://voicestudio.sh/pt-BR/) e o [Claude Code](https://docs.claude.com/pt/docs/claude-code) ou o [Codex](https://developers.openai.com/codex) (detalhes em [docs/primeiro-uso.md](docs/primeiro-uso.md)).
2. Na pasta do repositório, rode o instalador:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\instalar.ps1
   ```

   No Mac ou no Linux: `bash instalar.sh`.

   Ele liga as skills ao Claude Code (`~/.claude/skills`) e ao Codex (`~/.agents/skills`) **com links** (o que está no repositório é sempre o que a IA usa; não precisa copiar de novo), instala o Playwright uma vez, cria o atalho **Dark Shark** na área de trabalho e mostra o que ainda falta configurar.
3. Abra a Central pelo atalho e siga a aba **Canais → Configuração deste PC** até ficar tudo verde. O passo a passo das chaves do Google está em [docs/primeiro-uso.md](docs/primeiro-uso.md).

### Claude Code ou Codex

As skills são as mesmas para os dois: no chat, peça do mesmo jeito em qualquer um. Os botões da Central que escrevem roteiro, montam cenas e preparam a publicação chamam a IA sozinhos: o Claude Code (`claude -p`) se estiver instalado, senão o Codex (`codex exec`). Para escolher, ponha em `~/canais/.painel/config.json`:

```json
{ "motor": "codex", "modelo": "gpt-6-astra" }
```

`motor` aceita `"claude"`, `"codex"` ou `"auto"` (o padrão); `modelo` é opcional. Pelo app, o Codex roda numa sandbox que escreve só na pasta dos canais, nas skills e nas pastas dos vídeos (`~/.video-skills`, `~/Documents/Mascote`), com rede para o Voice Studio e a pesquisa. Se algum passo falhar por permissão de escrita, `"codexSandbox": "livre"` tira a sandbox (fica igual ao Claude pelo app). Nos dois casos o envio ao YouTube continua travado: só você sobe, pelo botão **Subir**. Mais opções em [motor.mjs](skills/canal-painel/tools/motor.mjs).

## O dia a dia

```
Ideias ──→ + Novo lote ──→ Revisar roteiros ──→ Produzir ──────────────────→ Fila de upload ──→ Painel
(caçar      (o Claude       (você lê, edita      (sozinho, vídeo a vídeo:      (você confere e    (views, retenção,
 outliers)   escreve)        e aprova)            voz, cenas, render, título,   clica em Subir)    receita, o que
                                                  capa e calendário)                               repetir)
```

O passo a passo, pelo app ou pelo chat, está em [docs/como-usar.md](docs/como-usar.md). Se algo falhar, veja [docs/problemas.md](docs/problemas.md) ou rode o verificador:

```powershell
node $HOME\.claude\skills\canal-painel\tools\verificar.mjs
```

## As skills

Todas ficam em [`skills/`](skills/). O prefixo diz a área: `canal-` cuida do canal, `video-` monta vídeo.

| Skill | O que faz |
|---|---|
| [canal-painel](skills/canal-painel/SKILL.md) | O **Dark Shark** (app em `http://127.0.0.1:3901`): Ideias, Canais, Produção (com o botão Produzir) e Painel. Também o verificador de configuração e o relatório da semana. |
| [canal-pesquisa](skills/canal-pesquisa/SKILL.md) | Pesquisa de nicho e tendências com dados da YouTube Data API (views/dia, outliers, concorrentes, autocomplete) e a `pauta.md` priorizada. |
| [canal-producao](skills/canal-producao/SKILL.md) | Lotes de vídeos: roteiros, narração, render em fila, QA automático, calendário pelos horários do canal, envio agendado, histórico e limpeza do disco. |
| [canal-publicacao](skills/canal-publicacao/SKILL.md) | Título (com alternativas A/B), descrição, tags e capas; valida os limites do YouTube, sobe e agenda pela API e puxa as métricas do Analytics. |
| [voz](skills/voz/SKILL.md) | Narração pelo Voice Studio deste PC (API local `localhost:3900`). Sem TTS na nuvem. |
| [video-low-poly](skills/video-low-poly/SKILL.md) | "Tutorial absurdo" em 2ª pessoa num mundo 3D low-poly, com legenda palavra por palavra e persona do canal (ex.: o mago). |
| [video-cartoon](skills/video-cartoon/SKILL.md) | Cartoon 2D com contorno de nanquim num mundo 3D colorido, bom para histórias reais curiosas. |
| [video-animado](skills/video-animado/SKILL.md) | 4 modos em código: avatarzinho (mascote que fala), desenhado (papel recortado, caderno, pixel...), 3D (diálogo com ajudante) e estilos de cinema (quadro branco, giz, aquarela...), em Short ou vídeo longo 16:9 com capítulos. |

Dá para usar qualquer skill sozinha no chat ("faz um vídeo low-poly sobre X"); a `canal-producao` junta tudo num lote e a Central dá os botões.

## Estrutura do repositório

```
instalar.ps1           liga as skills ao Claude Code e ao Codex (links), Playwright, atalho e verificação (Windows)
instalar.sh            o mesmo para Mac e Linux
test/                  testes automáticos (npm test); rodam no GitHub a cada push
docs/                  primeiro uso, como usar, problemas
skills/
  canal-painel/        SKILL.md + tools/ (app, verificar, semana, atalho, dados) + app/ (interface da Central)
  canal-pesquisa/      SKILL.md + tools/ (yt.mjs, ganchos.mjs) + key.txt (sua chave, fora do git)
  canal-producao/      SKILL.md + tools/ (lote.mjs, moldes.mjs)
  canal-publicacao/    SKILL.md + tools/ (youtube.mjs, capa.mjs, validar.mjs) + client_secret.json (fora do git)
  voz/                 SKILL.md + tools/voz.mjs
  video-low-poly/      SKILL.md + kit/ (motor web/ + tools/) + personas/ + universo.md
  video-cartoon/       SKILL.md + kit/ (motor web/ + tools/)
  video-animado/       SKILL.md + comum/ + avatarzinho/ + desenhado/ + 3d/ + estilos/ + licencas/
```

Cada pasta com `SKILL.md` é uma skill: o `SKILL.md` é o guia que a IA (Claude Code ou Codex) segue; `tools/`, `kit/` e `scripts/` são o código que ele roda. Chaves, cliente OAuth e tokens nunca vão para o git (veja o `.gitignore`).

## Onde ficam os seus dados (fora do repositório)

| Pasta | O que tem |
|---|---|
| `~/canais/<canal>/` | tudo de um canal: `canal.md` (perfil, voz, horários), `pauta.md`, `pesquisa/` (relatórios), `lotes/<data>/` (produção), `videos/` (MP4 finais e capas), `historico.md`, `.youtube/` (login do canal) |
| `~/canais/.painel/` | configuração e logs das tarefas da Central |
| `~/canais/node_modules/` | o Playwright, um só para todos os vídeos |
| `~/.video-skills/` | Python com o Whisper e o que a `video-animado` instala |
| `~/.claude/skills/` | links para `skills/` deste repositório (criados pelo `instalar.ps1` ou `instalar.sh`) |

## Testes

```bash
npm test
```

Testam o calendário (horários, frequência e fuso), o status dos vídeos, a gravação do `serie.json` com render e Claude mexendo ao mesmo tempo, a trava de envio, o QA do MP4 (precisa do ffmpeg), a conta da cota do Google e o app (API, limite de envios, log do Claude). Não precisam de chave do Google, Voice Studio, Claude nem Codex: usam pastas temporárias e um `claude` e um `codex` falsos. O GitHub roda os mesmos testes a cada push (`.github/workflows/testes.yml`).
