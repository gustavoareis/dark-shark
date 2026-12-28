<p align="center"><img src="app/frontend/logo.png" alt="Dark Shark" width="280"></p>

# Dark Shark

[![Testes](https://github.com/gustavoareis/dark-shark/actions/workflows/testes.yml/badge.svg?branch=main)](https://github.com/gustavoareis/dark-shark/actions/workflows/testes.yml)

O Dark Shark é um app local para produzir vídeos e administrar canais do YouTube com Claude Code ou Codex. Você escolhe as ideias, revisa os roteiros e decide quando enviar. O app coordena a narração pelo Voice Studio, a animação, as legendas, a capa e o calendário.

[Primeiro uso](docs/primeiro-uso.md) · [Operação diária](docs/como-usar.md) · [Solução de problemas](docs/problemas.md) · [Guia do código](docs/desenvolvimento.md)

## Como começar

Instale Node.js 20 ou mais recente, FFmpeg, [Voice Studio](https://voicestudio.sh/pt-BR/) e [Claude Code](https://docs.claude.com/pt/docs/claude-code) ou [Codex](https://developers.openai.com/codex). Na raiz do repositório, execute o instalador do seu sistema.

**Windows (PowerShell)**

```powershell
powershell -ExecutionPolicy Bypass -File .\instalar.ps1
```

**macOS e Linux**

```bash
bash instalar.sh
```

O instalador cria links para as skills, configura o Playwright e cria o atalho **Dark Shark**. Mantenha a pasta do repositório no lugar. Se mudar de pasta, rode o instalador novamente.

Abra o atalho ou execute `npm start`. Em **Canais → Configuração deste PC**, confira os requisitos e siga o [guia de configuração do Google](docs/primeiro-uso.md). Para fazer o diagnóstico pelo terminal, use `npm run verificar`.

## Estilos de vídeo

Abra a aba **Estilos** para explorar as 99 opções da Lemo-Opuscar. Escolha uma prévia e clique em **Usar no novo lote**, ou use **Escolher pelo tema** para variar o estilo entre os vídeos. Também dá para trocar o estilo ao revisar cada roteiro.

As prévias e os arquivos de produção ficam fora do repositório. Veja [como baixar e usar os estilos](docs/como-usar.md#estilos-de-vídeo).

## Como produzir um lote

1. Em **Ideias**, pesquise o nicho e escolha os temas.
2. Crie um **Novo lote** e revise os roteiros gerados.
3. Aprove os roteiros e clique em **Produzir**. A Central monta os vídeos, verifica os MP4 e prepara a publicação.
4. Confira a fila e clique em **Subir** para enviar ao YouTube. Acompanhe os resultados no **Painel**.

## Escolha da IA

Por padrão, a Central usa o Claude Code quando disponível e o Codex como segunda opção. Para escolher o Codex, inclua o campo `motor` em `~/canais/.painel/config.json`.

```json
{ "motor": "codex" }
```

Os valores aceitos são `auto`, `claude` e `codex`. O campo `modelo` é opcional. Consulte as [opções de execução](docs/desenvolvimento.md#execução-da-ia) para personalizar os comandos e as permissões.

## Skills

As oito skills também podem ser usadas no chat. Cada link abre o guia da respectiva ferramenta.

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

## Arquivos locais

| Pasta | O que tem |
|---|---|
| `~/canais/<canal>/` | tudo de um canal: `canal.md` (perfil, voz, horários), `pauta.md`, `pesquisa/` (relatórios), `lotes/<data>/` (produção), `videos/` (MP4 finais e capas), `historico.md`, `.youtube/` (login do canal) |
| `~/canais/.painel/` | configuração e logs das tarefas da Central |
| `~/canais/node_modules/` | o Playwright, um só para todos os vídeos |
| `~/.video-skills/` | Python com o Whisper e o que a `video-animado` instala |
| `~/.claude/skills/` e `~/.agents/skills/` | links para `skills/` deste repositório (criados pelo `instalar.ps1` ou `instalar.sh`) |

## Organização do projeto

| Pasta | Conteúdo |
|---|---|
| [app](app/) | Interface e servidor da Central |
| [core](core/) | Regras de produção, calendário, verificação de vídeo e arquivos |
| [engines](engines/) | Motores de animação e kits de vídeo |
| [integrations](integrations/) | YouTube, Voice Studio e Lemo-Opuscar |
| [skills](skills/) | Guias e comandos para Claude Code e Codex |
| [scripts](scripts/) e [tests](tests/) | Ferramentas do repositório e testes |

## Desenvolvimento

Na raiz, rode `npm run check` para verificar a sintaxe e `npm test` para executar os testes. O [guia do código](docs/desenvolvimento.md) explica como localizar cada módulo e testar os kits sem usar contas reais.
