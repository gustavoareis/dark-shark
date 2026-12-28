---
name: video-animado
description: Vídeos animados feitos em código, narrados no Voice Studio deste PC, em 4 modos - AVATARZINHO (um mascote desenhado que fala, pisca e gesticula com a voz), DESENHADO (papel recortado, caderno, nanquim, riso, pixel, isométrico, quadro de matemática), 3D (diálogo low-poly entre uma pessoa e um ajudante com holograma) e ESTILOS DE CINEMA (99 estilos da Lemo-Opuscar - quadro branco, giz, aquarela, pixel RPG, anime anos 80, keynote, holograma, mapa de metrô...). Shorts verticais 1080x1920 nos 4 modos e VÍDEO LONGO horizontal 1920x1080 (16:9, de 1 a 15 min) nos estilos de cinema e no desenhado. Use quando pedirem vídeo animado, avatarzinho/mascote que fala, vídeo desenhado, vídeo 3D, vídeo estilo quadro branco/aquarela/anime/pixel/giz, "quais estilos tem", vídeo longo animado para YouTube, explicativo 16:9, ou um vídeo a partir de um vídeo de referência.
---

# Vídeos animados (4 modos, short 9:16 e vídeo longo 16:9)

> **Perguntas ao usuário:** onde esta skill diz AskUserQuestion, use a ferramenta de perguntas com opções do seu agente (AskUserQuestion no Claude Code). Se não houver uma (Codex, por exemplo), pergunte em texto com as opções numeradas, a recomendada primeiro, e espere a resposta.

Tudo é desenhado e animado em código e renderizado neste PC: sem IA de vídeo, sem custo de render. A narração sai **só do Voice Studio** (skill `voz`), e o tempo de cada palavra é tirado do próprio áudio pelo Whisper local. É isso que prende cenas, legendas e a boca dos personagens à fala.

| Modo | O que sai | Formato | Guia |
|---|---|---|---|
| **Avatarzinho** | um mascote desenhado (pixel art ou cartoon) que fala com a voz, pisca, muda de expressão e de pose; título palavra a palavra e cartões (número, lista, chat, janela, fluxo) | 9:16 | `avatarzinho/MODO.md` |
| **Desenhado** | papel recortado, caderno, rabisco de nanquim, riso, pixel, isométrico, quadro de matemática; uma cena por frase, o mascote ou um boneco como herói | 9:16 (e 16:9 pelo `--formats`) | `desenhado/MODO.md` |
| **3D** | diálogo curto entre uma pessoa em bonequinho e um ajudante que projeta um holograma, em 6 cenários low-poly | 9:16 | `3d/MODO.md` |
| **Estilos de cinema** | 99 estilos (15 recomendados) da biblioteca Lemo-Opuscar | 9:16 **e 16:9 longo** | `estilos/MODO.md` |

**Vídeo longo (16:9):** use os **estilos de cinema**: a biblioteca nasceu em 1920x1080 (o padrão dela é um filme de 30 a 60 s), e aqui vai até ~15 min, dividido em capítulos. O **desenhado** também exporta 16:9 (`export.mjs --formats 16:9`), bom para explicativos curtos ou a versão horizontal de um short. Avatarzinho e 3D são só verticais.

## Regras (valem para os 4 modos)

- **Voz só do Voice Studio deste PC**, pela skill `voz` (`comum/vozlocal.py` chama o `voz.mjs` dela). Nada de ElevenLabs, Inworld, Cartesia, TTS do sistema ou outra API. Voz nova (clonada ou criada por descrição) é feita no próprio app Voice Studio; aqui só se escolhe o id.
- **Nunca alterar a voz depois de gerada** (sem atempo, filtro ou corte no meio). O ritmo se ajusta com a velocidade e o estilo do próprio Voice Studio, ou com o roteiro.
- **Sempre com legenda da narração**, em todos os modos e formatos. Nunca desligue.
- Ideias, roteiros e personagens são originais. Um vídeo de referência serve para estudar gancho, ritmo e estrutura; nunca recrie o vídeo de outro criador plano a plano nem copie o texto.
- Clonar voz ou fazer avatar só da própria pessoa (ou com autorização dela). Sem pessoas reais vivas como personagens além dela.
- Logos de marcas (modo desenhado) só quando o roteiro cita a ferramenta, e sempre o logo oficial; nunca invente um parecido.
- Todo número e fato na tela é verdade: confira na web e anote a fonte.
- Duas aprovações antes de gastar render: o roteiro e a prévia (storyboard, folha de quadros ou contact sheet).
- Mantenha o usuário informado com a lista de tarefas. Um passo por vez, você roda tudo; ele só escolhe e aprova.

## Onde fica cada coisa

- Neste guia, `SKILL` é o caminho absoluto de `engines/animado` na raiz do Dark Shark. Se você abriu este arquivo por um link, resolva o caminho real do `SKILL.md` primeiro e suba até a raiz do repositório. Todos os caminhos de modo abaixo são relativos a `engines/animado`.
- Os modos [avatarzinho](../../engines/animado/avatarzinho/MODO.md), [desenhado](../../engines/animado/desenhado/MODO.md), [3D](../../engines/animado/3d/MODO.md) e [estilos](../../engines/animado/estilos/MODO.md) têm guias próprios. O diretório `comum/` contém as ferramentas de voz e preparação. Os avisos de licença ficam em [licencas](licencas/).
- O Animate e os exemplos grandes são carregados sob demanda por `scripts/recursos.mjs`. O instalador da Lemo-Opuscar fica em `integrations/lemo-opuscar/setup.sh`.

- **Pasta de trabalho** = `MASCOTE_PASTA`, padrão `~/Documents/Mascote` (Windows: `Documentos\Mascote`). Lá ficam `mascote/` (o avatarzinho), `marca/` (logo e cores), `reels/`, `desenhados/`, `3d/`, `estilos/` e `prontos/` (os MP4 finais).
  - **Para um canal**, use a pasta do canal: `MASCOTE_PASTA=~/canais/<canal>` na frente de cada comando (PowerShell: `$env:MASCOTE_PASTA="$HOME\canais\<canal>"`). Assim cada canal tem o seu mascote, as suas cores e a voz do seu `canal.md`.
- Ferramentas e ambiente Python: `~/.video-skills/` (escondido): `venv` (com o Whisper local), `desenhado/node_modules` (Playwright), `3d/` (motor 3D), `logos/` (cache) e `.env` (só chaves de imagem do avatarzinho).
- `PY` = o Python da skill: Windows `%USERPROFILE%\.video-skills\venv\Scripts\python.exe` · Mac/Linux `~/.video-skills/venv/bin/python`.

## 1. Escolher o modo

Se o pedido já diz o modo ou o estilo, vá direto. Senão, pergunte com uma AskUserQuestion (recomendação primeiro):
- Canal dark de shorts → **desenhado** (papel recortado) ou **estilos de cinema** (quadro branco, keynote, pixel).
- Vídeo longo para YouTube → **estilos de cinema 16:9**.
- Canal com mascote/persona fixa → **avatarzinho** (o mascote depois aparece também no desenhado).
- Negócio local, infoproduto, "antes e depois" com ajudante → **3D**.

Pergunte também se há um **vídeo de referência** para estudar (passo 5).

## 2. Preparar o computador (só na 1ª vez, ~5-10 min)

1. Python do sistema: Windows `py --version`; se faltar: `winget install -e --id Python.Python.3.12 --scope user --accept-source-agreements --accept-package-agreements`. Mac: `python3 --version`.
2. `py SKILL\comum\preparar.py` (Windows) ou `python3 SKILL/comum/preparar.py`. Confere ou instala Node, FFmpeg, o ambiente Python com o **Whisper local** (baixa o modelo `small`, ~460 MB), o HyperFrames do avatarzinho e cria a pasta de trabalho. Tem que terminar com as linhas `OK`. O Voice Studio fechado só gera aviso.
3. Cada modo tem um preparo próprio no seu guia (Playwright do desenhado, motor do 3D, biblioteca dos estilos).

## 3. Voz (Voice Studio)

- O app **Voice Studio** tem que estar **aberto** neste PC: `node <voz>/tools/voz.mjs saude` (ou `PY SKILL/comum/chaves.py`). Fechado: abra pelo Menu Iniciar (atalho "Voice Studio") ou peça ao usuário. Os scripts saem com código 4 quando ele está fechado; rode de novo depois de abrir (continuam de onde pararam).
- **Escolher a voz uma vez:** `PY SKILL/comum/voz.py listar` mostra vozes e perfis. Num canal, use a do `canal.md` (`- Voz (Voice Studio): <id>`, `- Estilo da voz: ...`, `- Engine da voz: ...`). Sem canal: pergunte e grave com `PY SKILL/comum/voz.py usar <id>` (vai para o `mascote/mascote.json` e vale para os 4 modos). No 3D a pessoa e o ajudante têm vozes diferentes.
- Ordem em que a voz é escolhida: a do comando (`--voz`), a do projeto (`mascote.json`, `script.json`, `personagem.json`), `VOZ_VOICESTUDIO` e a do `canal.md`.
- **Conferir a narração** (o Whisper ouve e compara com o roteiro): `PY SKILL/comum/transcrever.py <áudio> --roteiro <roteiro.txt>`. Nome, sigla ou palavra do CTA trocada → ajuste a grafia falada e gere de novo. Número por extenso que volta em algarismo é normal.

## 4. Chaves (só o avatarzinho, para as imagens do mascote)

O usuário cola a chave no chat; salve com `PY SKILL/comum/chaves.py salvar NOME <chave>` e responda só "chave salva" (nunca repita a chave). Teste: `PY SKILL/comum/chaves.py`.
- `OPENROUTER_API_KEY` (imagens pelo Gemini, ~US$ 1,30 por mascote; a conta precisa ter mais de US$ 1 de saldo). Passo a passo em `avatarzinho/MODO.md`, passo 3.
- Sem chave: o mascote pode ser feito **de graça** no site do Gemini, copiando os prompts (`avatarzinho/MODO.md`, passo 3-gemini).
- Opcional: `VILAO_API_KEY` (gpt-image-2) edita bocas e expressões com mais fidelidade.

## 5. Vídeo de referência (opcional, vale para os 4 modos)

Serve para estudar o gancho, o ritmo e a estrutura e escrever um roteiro **original** sobre o assunto do usuário (nunca copiar o texto nem o vídeo).
- O usuário manda o arquivo (ou salva em `<pasta de trabalho>/referencias/`) → `PY SKILL/comum/transcrever.py referencias/ref.mp4` (Whisper local).
- Link de Instagram com o conector da Apify disponível (ferramenta com `apify` ou `instagram` no nome): rode `apify/instagram-reel-scraper` com `{"username": ["<link>"], "includeDownloadedVideo": true}`, leia só `ownerUsername, videoDuration, caption, downloadedVideo` e baixe com `PY SKILL/comum/baixar_referencia.py "<downloadedVideo>" ref1` (sempre o `downloadedVideo`; o `videoUrl` vem sem som). Sem conector: peça o arquivo. Nunca baixe com cookie do navegador.
- Para pesquisa de nicho com dados (views, outliers, concorrentes), use a skill `canal-pesquisa`; o `ganchos.mjs` dela transcreve de uma vez os vídeos de referência salvos em `<canal>/pesquisa/referencias/` e compara ritmo e gancho.

## 6. Ir para o modo

- Avatarzinho → `SKILL/avatarzinho/MODO.md` (a partir do passo 3).
- Desenhado → `SKILL/desenhado/MODO.md`.
- 3D → `SKILL/3d/MODO.md`.
- Estilos de cinema → `SKILL/estilos/MODO.md` (short ou vídeo longo).

### Regras de roteiro para voz sintética (valem para os 4)

- 1ª frase direto no assunto (sem "oi, eu sou", "hoje vou te mostrar"). Short: 20 a 45 s (55 a 120 palavras, ~2,8 palavras/s). Vídeo longo: ver `estilos/MODO.md`.
- Escrito como **conversa**: frases inteiras ligadas, em primeira ou segunda pessoa. Frase picada de 2 ou 3 palavras com ponto ("Uma foto. E pronto.") e "?!" deixam a voz robótica, cheia de pausas.
- "Você", direto, da dor do público, sem tom de professor. Proibido: "muda o jogo", "revolucionário", "incrível", "não é X, é Y", travessão.
- **Grafia falada** só no texto da voz: palavra estrangeira como se lê ("Clód", "Chat gepetê", "Gúgol"); sigla nunca letra por letra separada ("Chat Gê Pê Tê" sai picado). Na tela vai a grafia real (cada modo tem o campo: `fonetica`, `fala`, `falado` ou `legenda`).
- Números, datas e símbolos por extenso no texto falado ("trinta por cento"). Sem `#`, `*`, `[tags]` ou emojis no texto falado.
- Palavra de destaque (a do CTA) em **minúsculas** no texto falado: maiúscula sem acento é lida errado ("MISSAO" saiu "missal"). Maiúsculas só na tela.
- CTA de 1 frase no fim, o do canal (`canal.md`): inscrever, ver a parte 2, o próximo vídeo da série. Nada de "comenta PALAVRA que eu te mando" (é captação de Instagram, não serve para canal dark).
- Mostre o roteiro e só siga com o OK. Antes do render final, mostre a prévia e só renderize com o OK.

## 7. Entrega e canal

- O MP4 final vai para `<pasta de trabalho>/prontos/`. Diga em 2-3 linhas o que saiu e abra o vídeo para o usuário (Windows `start <arquivo>`). Você não escuta áudio: peça para ele ouvir.
- Música: só a do próprio modo, baixa sob a voz, ou nenhuma (o usuário põe a música em alta no app na hora de postar, no Shorts).
- **Publicação:** título, descrição, capa e agendamento no YouTube são da skill `canal-publicacao` (capa vertical 1080x1920 para short e horizontal 1280x720 para vídeo longo). **Vários vídeos:** skill `canal-producao` (os vídeos deste skill entram no lote com `"skill": "video-animado"`, `"modo"` e `"projeto"`; o `lote.mjs narrar` e o `lote.mjs render` chamam os scripts de cada modo, e o `qa` confere o MP4 antes do envio). **Cores da marca** (`marca/cores.json`, modo desenhado) valem também para a capa da `publicacao`.

## Créditos

Modo desenhado baseado em `animate` (cth9191, MIT), modo 3D baseado em `lowpoly-reel` (Stochos, MIT) e estilos de cinema da `Lemo-Opuscar` (LemoLab, MIT). Licenças em `skills/video-animado/licencas/`.
