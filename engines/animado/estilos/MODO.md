# Modo ESTILOS DE CINEMA (biblioteca Lemo-Opuscar): short 9:16 e vídeo longo 16:9

Vídeo feito inteiro em código num dos estilos da biblioteca **Lemo-Opuscar** (LemoLab, MIT): 99 estilos (dez/2026; a lista atual fica em `$LIB/styles/README.md`) de quadro branco, giz, aquarela, pixel RPG, anime anos 80, keynote, holograma, mapa de metrô, mapas e dados... Narração no Voice Studio deste PC, legendas queimadas no estilo, trilha original do estilo, render neste PC.

Dois formatos:

| | Short | Vídeo longo |
|---|---|---|
| Tamanho | 1080x1920 (9:16) | **1920x1080 (16:9), o formato nativo da biblioteca** |
| Duração | 20 a 45 s | 1 a 15 min, em capítulos |
| Roteiro | uma frase = um plano | capítulos de 1 a 3 min, cada um com começo, meio e fecho; uma fala = um plano |
| Trilha | só efeitos e ambiente do estilo, bem baixos (a música em alta entra no app, no Shorts) | trilha original do estilo, ~10 dB abaixo da voz |
| Extras | CTA parado 2 s no fim | `capitulos.txt` (para a descrição do YouTube), `.srt` |

Você faz tudo; o usuário só escolhe o estilo, aprova o roteiro e assiste.

`SKILL` = pasta `engines/animado` · `REPO` = raiz do Dark Shark · `PY` = Python da skill (Windows `%USERPROFILE%\.video-skills\venv\Scripts\python.exe`; Mac `~/.video-skills/venv/bin/python`) · `LIB` = pasta da biblioteca (o setup imprime).

## Passo 1. Biblioteca (só na 1ª vez, ~5 min)
- Precisa do Git (Windows: `git --version`; sem ele: `winget install -e --id Git.Git --accept-source-agreements --accept-package-agreements` e reabra o app).
- `sh REPO/integrations/lemo-opuscar/setup.sh` (no Windows, pelo Git Bash: `"C:\Program Files\Git\bin\bash.exe" REPO/integrations/lemo-opuscar/setup.sh`) → baixa a biblioteca em `~/lemo-opuscar` (guias, ferramentas e estilos, ~15 MB; o `LEMO_OPUSCAR_HOME` muda o lugar) e imprime `LIB=<pasta>` na última linha. Guarde o `LIB`. Rodar de novo reutiliza a versão instalada.
- Logo em seguida, em segundo plano: `sh REPO/integrations/lemo-opuscar/setup.sh deps` (pacotes do render e o Chromium, alguns minutos). Vídeo longo com trilha de cordas dedilhadas (`pluck.py`): `deps music`. **Não instale o tier `voice`** da Lemo: a voz é a do Voice Studio (Passo 4).
- Rede que bloqueia o download do navegador do Playwright: o `deps` baixa o mesmo Chrome de render pelo servidor do Google e grava o caminho em `$LIB/.chrome-path`. Nesse caso, antes de qualquer `node core/render/...`: `export PLAYWRIGHT_CHROME="$(cat "$LIB/.chrome-path")"` (no mesmo comando).
- Demo de um estilo (só para ler a técnica): `sh REPO/integrations/lemo-opuscar/setup.sh demo <pasta-do-estilo>`; as fontes dele vêm com `sh $LIB/styles/<pasta>/demo/tools/fonts.sh` (copie as que usar para o projeto).

## Passo 2. Formato, estilo e assunto
1. **Formato:** short (9:16) ou vídeo longo (16:9)? Num canal, siga o `canal.md`. Longo: pergunte a duração-alvo (padrão 6 a 10 min) e avise que cada minuto custa tempo de render (2D leve: ~1 a 2 min de render por minuto de vídeo; pintura e 3D, bem mais).
2. **Assunto:** a pauta do canal (`pauta.md`), o tema do usuário ou um vídeo de referência (passo 5 de `skills/video-animado/SKILL.md`).
3. **Estilo:** sugira 2 ou 3 que combinam com o assunto. Mais opções: a lista completa está em `$LIB/AGENTS.md` (seção da lista de estilos) e `$LIB/styles/README.md`; a galeria com todos rodando: https://lemomo-ai.github.io/lemo-opuscar/ . Estilos marcados com **✦** (hoje 3: Text Flash Cuts, Comic History Cartoon, Manga Panels) desenham com um gerador de imagem que você não tem aqui: só use se o usuário for gerar as imagens por conta própria. Estilos que precisam de material real (fotos de satélite, documentos, dados, filmagens) pedem o material antes de começar.
   Os 15 RECOMENDADOS (nome em português e, entre parênteses, o nome na biblioteca):
   1. **Quadro branco** (Whiteboard Explainer): explicar sistema, passo a passo. Ótimo para vídeo longo.
   2. **Giz no quadro-negro** (Chalkboard): aula, dica, "o erro que todo mundo comete".
   3. **Aquarela** (Watercolor Brush): história, emoção, bastidor. Demora mais para renderizar.
   4. **Pixel de videogame** (16-bit Pixel RPG): missão, desafio, rotina, fases.
   5. **Anime anos 80** (80s Cel Anime): gancho forte, virada, motivação.
   6. **Cartoon anos 30** (1930s Rubber Hose Cartoon): humor, antes e depois.
   7. **Keynote escuro** (Dark Tech Keynote): números, comparação, resultado, tecnologia.
   8. **Infográfico isométrico** (Isometric Infographic): processo, funil, como funciona por dentro.
   9. **Planta técnica** (Blueprint): construir algo, método, estrutura.
   10. **Papel recortado** (Red Paper-cut ou Paper Pop-up Book): conto, lista de passos, algo leve.
   11. **Dados animados** (Data Storytelling): gráficos que crescem, antes e depois em números.
   12. **Holograma futurista** (Sci-fi Hologram HUD): IA, tecnologia, futuro.
   13. **Terminal retrô** (CRT ASCII Terminal): código, automação, "o comando secreto".
   14. **Mapa de metrô** (Transit Map): jornada, etapas, do zero ao resultado.
   15. **Livro de giz de cera** (Crayon Picture Book): história simples, infância, algo afetivo.
   Para vídeo longo, os que aguentam bem muitos minutos sem cansar: quadro branco, giz, keynote, infográfico isométrico, dados animados, mapa de metrô, stick-figure (Stick-figure Explainer), sketchnote e mapa 3D (3D Map Explainer). Mais rápidos de renderizar: quadro branco, giz, pixel e keynote.

## Passo 3. Roteiro (o usuário aprova)
Regras do `SKILL.md` (1ª frase direto no assunto, conversa, grafia falada, número só se for verdade, CTA do canal).
- **Short:** 20 a 45 s, uma frase = um plano. Com velocidade ~1,05, 5 falas curtas dão só 10 a 13 s: para 20 s ou mais, 6 ou 7 falas (~45 a 55 palavras).
- **Longo:** ~150 palavras por minuto falado. Estrutura em **capítulos** de 1 a 3 min (título curto de cada um), com gancho nos primeiros 15 s (a promessa do vídeo), um "por que importa" logo depois e um fecho que amarra a promessa. Cada capítulo abre com um cartão de título no próprio estilo. Uma fala (1 a 3 frases) = um plano; troque de plano a cada 4 a 12 s. Mostre o roteiro com os capítulos e a duração estimada de cada um.
Mostre e só siga com o OK. Depois disso **não pare mais para perguntar**: siga a Lemo até o vídeo pronto (só o storyboard, se o usuário pediu).

## Passo 4. Produção (siga a biblioteca, com estas trocas)
Leia `$LIB/AGENTS.md` e faça o que ele manda, com o `$LIB/plugin/skills/lemo-opuscar/SKILL.md` ("What changes in skill mode"), `$LIB/DIRECTOR.md` e `$LIB/TECHNIQUE.md`. Pasta do projeto: `<pasta de trabalho>/estilos/NN-tema/` (pasta de trabalho = `MASCOTE_PASTA`, padrão `~/Documents/Mascote`; num canal, `~/canais/<canal>`).

**Treatment:** curto no short (3 estruturas em 1 linha cada, a escolhida, o plano de câmera, uma linha por fala); no longo, o completo do DIRECTOR §4 com a lista de capítulos e os planos de cada um. 1 folha de quadros de teste (Look) antes de animar tudo.

**Código do estilo:** depois do TREATMENT.md, `sh REPO/integrations/lemo-opuscar/setup.sh demo <pasta-do-estilo>` e copie para o projeto o que o STYLE.md §Engine manda (em geral `demo/engine/` ou `demo/js/`, `demo/fonts/`, as ferramentas de `demo/tools/`). Não renderize o demo. Arquivos copiados do demo (mix.py, tools/*.mjs) apontam para a biblioteca com `../../..`: troque por `$LIB`.

**Dois Pythons:** `PY` = voz e Whisper desta skill. `$LIB/.venv/bin/python` (Windows: o mesmo caminho, é um atalho que o setup cria) = ferramentas da Lemo (mix.py, sheet.py, srt.py, sampler.py).

| A Lemo diz | Aqui é |
|---|---|
| 1920x1080 | **longo: 1920x1080 (padrão, nada a passar)**. Short: **sempre `--size 1080x1920`** em toda ferramenta de render (still, video, events, readcheck) |
| filme de 30-60 s; "além de 2-3 min, avise" | short de 20 a 45 s; longo de 1 a 15 min em capítulos (já avisado no Passo 2) |
| `core/tts/tts.py` + `asr_check.py` (Kokoro, inglês/chinês) | **`PY SKILL/estilos/voz.py <projeto>/lines.json <projeto>/voices`** com a voz do Voice Studio: mesmos arquivos (`<id>.wav`, `dur.json`, `words.json`) e mais `legenda.json` (palavras já com a grafia da tela). Em cada fala: `"text"` = o que a voz diz (grafia fonética: "Clód", "Chat gepetê"; números por extenso; nunca sigla letra por letra), `"legenda"` (opcional) = como aparece na tela ("Claude", "ChatGPT", "30%"). Opções: `--velocidade 1.05`, `--estilo "..."`, `--voz <id>`. Fala que não mudou não é refeita; código 4 = Voice Studio fechado |
| conferir a voz com Whisper (`asr_check.py`) | `PY SKILL/comum/transcrever.py "<caminho ABSOLUTO>/voices/l01.wav" --roteiro <texto da fala num .txt>`, por amostragem no longo (o gancho, os nomes próprios, o CTA) e em toda fala no short |
| perguntar língua, voz, storyboard | já decidido: português, a voz do canal (Voice Studio), storyboard só se o usuário pediu |
| trilha musical | **short:** sem trilha, só efeitos e ambiente do próprio estilo (`core/audio`), bem baixos. **Longo:** trilha original do estilo (TECHNIQUE §5), ~10 dB abaixo da voz |
| zonas da tela | **short:** desenho e textos do estilo entre y 250 e 1200; legenda centrada em y ~1350; abaixo de 1450 só fundo (interface do Shorts). **Longo:** a caixa de legenda do próprio estilo, embaixo, sem nada importante sob ela |
| legendas | **sempre**, queimadas na página no desenho do estilo, grupos de até ~22 caracteres (short) ou ~42 (longo), palavra falada destacada na cor de destaque do estilo, letra ≥ 56 px no short e ≥ 40 px no longo. Use `voices/legenda.json` (não o `words.json`, que tem a grafia fonética). Exporte também o `.srt` (`$LIB/core/render/srt.py`) |
| final | short: último plano com o CTA grande, parado por 2 s. Longo: fecho do último capítulo + cartão final do canal (5 a 8 s, bom para a tela final do YouTube) |
| render | `node core/render/video.mjs <projeto> [--size 1080x1920] --fps <do STYLE.md> --workers 3` (com pouca memória, 2). Longo: rode em segundo plano (`run_in_background`), avise o tempo e não fique consultando. `mux.sh ... <fps> <grão do STYLE.md>` |
| créditos | gere `CREDITS` no projeto (DIRECTOR §11): estilo Lemo-Opuscar (LemoLab, MIT) e a voz do canal |

**Vídeo longo, o que muda na prática:**
- Um único projeto com uma linha do tempo (`timeline.js`) dividida em seções = capítulos. Monte e confira capítulo a capítulo (folha de quadros de cada um com `still.mjs --range` + `sheet.py`) antes do render inteiro.
- Grave `capitulos.txt` no projeto com o início real de cada capítulo (do `dur.json` + pausas), no formato do YouTube: `00:00 Introdução`, `01:42 ...` (o primeiro sempre 00:00, pelo menos 3 capítulos, cada um com 10 s ou mais). A skill `canal-publicacao` põe na descrição.
- Varie: um plano parado mais de ~12 s cansa no 16:9 também. Use os movimentos nativos do estilo (STYLE.md) e cartões de título nos capítulos.
- Disco: um vídeo de 10 min gera dezenas de milhares de quadros. Confira o espaço livre antes (`df -h ~`) e apague os quadros soltos no fim.

**Armadilhas já vistas (leia antes de começar):**
- **Vertical por estilo (short):** o motor costuma ter 1920x1080 fixo no código (tamanho do canvas, centro da câmera 960/540, fundo pintado com fillRect). Passar `--size` não basta: na cópia do projeto troque por 1080x1920 e centro 540/960, monte a página pelo `innerWidth` × `innerHeight` e faça o quadro/cenário cobrir a tela inteira em todos os zooms. Pixel e keynote têm `W, H` exportados no motor, é só trocar (pixel 180x320, keynote 1080x1920). O giz já ocupa a tela, mas a escala da câmera `KS = W/1920` tem que virar `W/1080`, e tire do app.js a grade chinesa, a faixa molhada, o brilho da ponta do giz e a legenda chinesa. Import `../../../core/lib.js` vira `/core/lib.js`.
- **Língua da tela:** vários STYLE.md empilham uma linha em chinês sobre uma em inglês: isso é o demo. Aqui é só português, no lugar e no tamanho da linha de cima (DIRECTOR §1).
- **Fontes sem acento:** a fonte do giz e a do pixel só têm letras sem acento. No quadro escreva sem acento ou desenhe o acento à mão; a legenda usa outra fonte e pode ter acento.
- **Palavra do CTA:** no `"text"` escreva em minúsculas e com acento ("missão"); MAIÚSCULA sem acento é lida errado ("MISSAO" saiu "missal"). Maiúsculas só no `"legenda"`. Confira a fala do CTA com o transcrever sempre.
- **Legenda do estilo (short):** a regra de y ~1350 vence a caixa de diálogo/toast do estilo. No pixel (tela de 180 px) a legenda vai dentro do quadro em escala 2, grupos de até 15 caracteres.
- **Disco e memória:** o swap do Chromium cresce durante o render. Com menos de 3 GB livres use `--workers 1` e avise para liberar espaço.
- **Grão:** use o que o STYLE.md do estilo manda (giz 1; quadro branco, pixel e keynote 0).

## Passo 5. Conferir e entregar
- Revisão do DIRECTOR §11 e TECHNIQUE §8: duas passadas de folha de quadros, `ebur128` (−14 LUFS), `blackdetect`, e o Whisper de novo no final (`PY SKILL/comum/transcrever.py <final.mp4>`): no longo, confira o gancho, os nomes e o CTA.
- Copie o MP4 final para `<pasta de trabalho>/prontos/NN-tema-estilo.mp4` (e o `.srt` e o `capitulos.txt` ao lado, com o mesmo nome) e abra para o usuário (Windows `start`). Apague os quadros soltos e o vídeo intermediário (o projeto fica com ~15-30 MB).
- Publicação (short e longo): título, descrição (com os capítulos), capa 1280x720 e agendamento pela skill `canal-publicacao`.

## Créditos
Estilos e motor de render: Lemo-Opuscar, LemoLab (github.com/lemomo-ai/lemo-opuscar), licença MIT em `SKILL/licencas/lemo-opuscar.txt`. Narração adaptada para o Voice Studio local.
