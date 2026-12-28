# Modo DESENHADO

Vídeo **desenhado e animado em código** (papel recortado, caderno, rabisco de nanquim, riso, pixel, isométrico, quadro de matemática), narrado no Voice Studio deste PC, com o mascote do avatarzinho (ou um boneco desenhado em código) como personagem principal e a **legenda da fala sempre ligada**. Short 1080x1920 por padrão; também sai em 16:9 (passo 7).

Um passo por vez: você faz tudo e o usuário só escolhe (estilo, voz) e aprova.

**Duas aprovações obrigatórias antes de gastar render:** (1) o roteiro, (2) o storyboard. Sem as duas, não renderize.

> Baseado na skill open source **animate** (github.com/cth9191/animate), licença MIT, © 2026 cth9191. O código adaptado está em `ANIMATE/` com o aviso de licença original em `ANIMATE/LICENSE`. O que mudou está no fim deste arquivo.

## Onde fica cada coisa
- `ANIMATE` é o caminho que `node scripts/recursos.mjs animate` imprime na raiz do Dark Shark. O recurso fica no cache local. Para o exemplo opcional, `EXEMPLOS` é o caminho retornado por `node scripts/recursos.mjs exemplos`.
- `MODO` = esta pasta (onde está este MODO.md); `SKILL` = a pasta acima dela. Rode tudo por elas. Não grave nada dentro delas.
- `PY` = o Python da skill: Windows `%USERPROFILE%\.video-skills\venv\Scripts\python.exe` · Mac `~/.video-skills/venv/bin/python`.
- Vídeos em andamento: `<pasta de trabalho>/desenhados/NN-nome/` (cada um é uma "peça" do animate: `piece.json`, `src/`, `voice/`, `renders/`, `review/`). Pasta de trabalho = `MASCOTE_PASTA` (padrão `~/Documents/Mascote`; num canal, `~/canais/<canal>`).
- Vídeos prontos: `<pasta de trabalho>/prontos/`.
- `node` não encontrado (Node/FFmpeg portáteis do preparar)? Os scripts `PY` já põem `~/.video-skills/ferramentas` no PATH; nos comandos `node` direto, ponha na frente: Windows (PowerShell) `$env:Path = "$env:USERPROFILE\.video-skills\ferramentas\bin;$env:USERPROFILE\.video-skills\ferramentas\node;" + $env:Path`.
- Ferramentas: `~/.video-skills/` (`venv` com o Whisper local, `desenhado/node_modules` com o Playwright, `logos/`).
- Regras de animação do animate (leia antes de desenhar a 1ª vez): `ANIMATE/ANIMATE.md`, `ANIMATE/craft.md`, `ANIMATE/grammar/FRAME.md` e o `STYLE.md` do estilo escolhido em `ANIMATE/styles/<estilo>/`.
- Exemplo completo e testado (15 s, papel recortado): `EXEMPLOS/voce-nao-precisa-aparecer/` (abra o `storyboard.png` dele pra entender o resultado).

## Passo 1. Preparar o computador (você faz, só na 1ª vez, ~3 min)
1. Mac: `python3 MODO/scripts/preparar.py` · Windows: `py MODO\scripts\preparar.py`
2. Ele confere/instala sem senha de administrador: Node 18+ e FFmpeg (se faltar, usa o preparar do modo avatarzinho, que baixa cópias portáteis), o Python em `~/.video-skills/venv` com `requests`, `pillow` e `numpy`, o Playwright 1.56.1 em `~/.video-skills/desenhado` e o Chromium de render (~150 MB), e testa se as fontes de mão têm acento.
3. No fim tem que aparecer 4 linhas `OK`. `FALTA` = leia o erro acima dela (internet, antivírus, disco cheio). Se faltar fonte com acento no Linux, instale a Comic Neue.

## Passo 2. Voz (Voice Studio)
- O Voice Studio tem que estar aberto (`PY SKILL/comum/chaves.py` confere). A voz é a do canal (`canal.md`) ou a do mascote (`mascote/mascote.json`, `PY SKILL/comum/voz.py usar <id>`); sem nenhuma, liste com `PY SKILL/comum/voz.py listar` e pergunte. Um vídeo pode ter `"voice_id"`, `"velocidade"` e `"estilo_voz"` próprios no `voice/script.json`.
- Nada de chave: a voz não sai de API na nuvem. Voz nova (clone ou por descrição) é feita no app Voice Studio, com autorização de quem fala.

## Passo 3. Roteiro (o usuário aprova)
De onde vem o assunto:
- **Tema**: o usuário fala o assunto, você escreve.
- **Vídeo de referência**: ele manda o arquivo ou a descrição (passo 5 do `SKILL.md`). Transcreva com `PY SKILL/comum/transcrever.py <arquivo>`. Adapte a ideia (gancho, espinha, virada, CTA), não copie o texto.
- **Pauta do canal**: `pauta.md` (skill `canal-pesquisa`).

Regras do texto (de reels reprovados):
- **1ª frase é o gancho, direto no objeto.** Nada de "oi", "eu sou o X", "hoje vou te mostrar".
- 20 a 45 s no total. Conta: ~2,8 palavras por segundo com as pausas, então **55 a 120 palavras**. Conte.
- "Você", frases curtas, direto e provocador, da dor do público. Sem tom de professor.
- Proibido: "muda o jogo", "revolucionário", "incrível", "não é X, é Y", travessão.
- Todo número e fato tem que ser verdade (cheque na web e anote a fonte).
- **Fecha com CTA de 1 frase**, o do canal (`canal.md`), por exemplo "Se inscreve que amanhã tem a parte dois".
- **Uma frase = uma cena** (4 a 10 frases). Cada frase vira uma linha do `voice/script.json`.
- Palavra estrangeira, número ou o que a voz erra: escreva a grafia falada no campo `"fala"` da linha (ex.: `"text": "Claude Code"`, `"fala": "Clód Code"`; `"text": "30%"`, `"fala": "trinta por cento"`). A palavra de destaque do CTA em maiúsculas vai no `"text"`; no `"fala"` em minúsculas (senão a voz soletra). O `"text"` é o que aparece na legenda.

Mostre o roteiro numerado (uma frase por linha) e pergunte: **aprovar / mudar frase N / outro ângulo.** Só siga com o ok.

## Passo 4. Estilo e o avatarzinho
1. Galeria: `node ANIMATE/tools/gallery.mjs <pasta de trabalho>/desenhados/estilos.png` → abra a imagem (Read) e mostre. Nomes em português:
   | estilo | nome pro usuário | bom para |
   |---|---|---|
   | `cut-paper` | **papel recortado** (padrão, mais testado) | histórias, dicas, quase tudo |
   | `sketchbook` | **caderno** (grafite + 1 cor) | explicação calma, passo a passo |
   | `crosshatch` | **rabisco de nanquim** | tecnologia, bastidores |
   | `riso` | **impressão riso** (pontilhado, cores sobrepostas) | estético, editorial |
   | `pixel` | **pixel art / videogame** | jogos, tecnologia, nostalgia |
   | `isometric` | **linhas isométricas** | produto, app, processo |
   | `math` | **quadro de matemática** | números, gráficos, contas |
2. O avatarzinho é o personagem principal ("hero") em todas as cenas, falando (a boca mexe com a voz).
   - **Tem avatarzinho** (`<pasta de trabalho>/mascote/poses/`, criado no modo avatarzinho): é ele, o personagem de IA do usuário, recortado como figurinha (borda branca e sombra), em qualquer estilo. O `novo.py` já instala (`herois/avatarzinho.js` em `src/avatar.js`, PNGs em `assets/avz_*.png`, `src/avatarzinho-dados.js`). Mascote mudou ou o reel é antigo: `PY MODO/scripts/avatarzinho.py <reel>`. Outra pasta: `--mascote <pasta>` (ou `MASCOTE_DIR`).
     Na cena: `avatar(x, y, escala, { humor, pose, acena, expressao })` (x, y = queixo; escala 1 = cabeça ~170 px) ou `avatarEm('canto' | 'centro' | 'cta' | 'esquerda', {...})`. Sozinho ele: abre a boca pela voz (letra + volume), pisca, respira, entra pulando como papel e troca de pose a cada 1,8 s. `humor`: `smile`, `happy` (feliz), `wow` (surpresa), `sad`/`focus` (sério); a expressão fica nos 2 primeiros segundos da cena (`expTempo` muda). `pose`: número ou nome do `mascote.json` (`explica`, `joinha`, `cruza`, `aponta`, `ombros`, `dedo`, `susto`, `ok`); `poses: [...]` alterna; `acena: true` = poses de CTA. **Apontar:** a pose `aponta` sempre vira para o alvo (a figurinha inteira é espelhada quando precisa); o alvo é `aponta: [x, y]` (ex.: `aponta: logo(...)`), senão o meio da tela; avatar no meio sem alvo não aponta. O lado de cada pose vem medido no `avatarzinho.py` (ou `"aponta_lado": {"4": "direita"}` no `mascote.json`). Mão de apontar fica na altura do ombro: avatar com y até ~1250 para a legenda não tampar a mão. Rosto acima de y 1350 (a legenda fica em ~1430) e corpo dentro de x 60-940.
   - **Não tem avatarzinho:** sugira criar no modo avatarzinho (fica muito mais bonito). Se ele não quiser, use o boneco desenhado em código. Pergunte cabelo, barba, óculos, pele, roupa e cor (evite laranja no papel recortado).
     - **Papel recortado:** `herois/avatar-cut-paper.js` (`avatar(x, y, escala, { cabelo, corCabelo, barba, oculos, pele, roupa, corRoupa, humor, acena })`). A descrição vira a constante `EU` no topo do `src/scenes.js`.
     - **Outro estilo:** desenhe uma função `avatar()` no `src/scenes.js` com as primitivas daquele kit (leia o `STYLE.md` e o demo: `doodleHero` no caderno, `dotHero`/`inkCard` no rabisco, `risoHero` no riso, `sprite` no pixel...), com a boca usando `avFalaAbertura(true)` (copie de `herois/avatar-cut-paper.js`). Mostre um quadro do avatar sozinho (`still.mjs`, passo 6) antes de desenhar as cenas.

3. **Logos de ferramentas e marcas.** Liste as marcas que o roteiro cita (Instagram, TikTok, YouTube, WhatsApp, ChatGPT, Claude, Canva, Google...) e pergunte numa mensagem curta, ANTES do storyboard: "Vou mostrar estes logos: Instagram, Canva, ChatGPT. Quer tirar ou trocar algum? Quer colocar o logo da SUA marca/empresa?" Pergunte da marca dele só se `<pasta de trabalho>/marca/` estiver vazia; se já tiver, use e só avise.
   - Na cena: `logo('instagram', x, y, 220, { em: VW('linha', 'instagram') })` (entra na palavra, figurinha de papel com borda e sombra). O build baixa o logo oficial da Simple Icons (CC0, cor da marca, cache em `~/.video-skills/logos`) e embute no reel; não precisa fazer nada. Nomes = slug da Simple Icons (`instagram`, `tiktok`, `youtube`, `whatsapp`, `claude`, `google`, `googlegemini`, `facebook`, `telegram`, `x`, `threads`, `pinterest`, `spotify`, `nubank`, `shopee`, `ifood`, `pix`...).
   - Marcas que não estão na Simple Icons (ChatGPT/OpenAI, Canva, LinkedIn...): o build busca o logo original no svgl.app sozinho; use `logo('chatgpt', ...)`, `logo('canva', ...)` normalmente e diga ao usuário que vai mostrar o logo. **Plano B** (marca que não existe em nenhuma das duas ou sem internet): sai o nome escrito numa etiqueta de papel (o build avisa). **Nunca desenhe logo à mão nem invente um parecido.**
   - **Logo do usuário:** ele manda PNG/JPG/SVG/print → `PY MODO/scripts/marca.py <arquivo>` (tira o fundo liso, corta e guarda em `<pasta de trabalho>/marca/logo.png` para os próximos vídeos) → na cena `logo('arquivo:<pasta de trabalho>/marca/logo.png', x, y, 200)` (caminho completo). Abra o PNG gerado (Read) e confira se o recorte ficou bom.
   - Ponha o avatar apontando para o logo: `const L = logo(...); avatar(740, 1250, 0.95, { aponta: L })`. O storyboard já mostra os logos: o usuário aprova lá.

4. **Cores da marca** (só na 1ª vez, na mesma mensagem dos logos, se não existir `<pasta de trabalho>/marca/cores.json`): "Quer o vídeo nas cores da sua marca? Me manda o código das cores, o seu logo ou um print do canal."
   - Códigos: `PY MODO/scripts/cores.py --principal "#FF6B1A" --secundaria "#14161C"` (`--clara`, `--texto` opcionais). Imagem: `PY MODO/scripts/cores.py --imagem <logo ou print>` (ignora fundo, branco, preto e cinza; a viva que mais aparece vira a principal). Abra `<pasta de trabalho>/marca/cores-amostra.png` (Read), mostre e pergunte se aprova; corrija com `--principal`/`--secundaria`. Não quer: siga com a paleta normal (`--apagar` desfaz).
   - Com o `cores.json`, o build troca sozinho as paredes, etiquetas, confete e bandeirinhas do papel recortado por tons da marca (papel levemente tingido, texto sempre legível). Só um reel com outras cores: ponha um `cores.json` na pasta dele; sem cores num reel: `"cores": false` no `piece.json`. Logos continuam nas cores oficiais deles.
   - Nas cenas, use `PAL.destaque` para a palavra de destaque do CTA e o que for "vermelho de chamar atenção" (nunca hex fixo), `PAL.festa` para confete e `corA(PAL.mustard, 0.25)` para raios/transparências. As paredes já seguem a marca: `PAL.pinkL`/`mint`/`sky`/`yellow` (claras), `PAL.orange`/`blue`/`mustard` (médias), `PAL.teal`/`navy`/`night` (secundária, escura).

## Passo 5. Pasta, voz e storyboard (o usuário aprova o storyboard)
1. `PY MODO/scripts/novo.py <tema-curto> --estilo cut-paper` → cria `<pasta de trabalho>/desenhados/NN-tema/` a partir de `molde/`.
2. Escreva o roteiro aprovado em `voice/script.json` (uma linha por frase, `id` curto sem acento, `after` = pausa depois: 0,45 s; 0,5 s antes do CTA).
3. Voz: `PY MODO/scripts/voz.py <pasta do vídeo>` → gera uma fala por linha no Voice Studio (`voice/<id>.wav`), tira o tempo de cada palavra pelo Whisper local (`voice/<id>.timing.json`) e monta `voice/voice.wav` e `voice.json` (o build injeta como `VOICE`). Linha que não mudou não é refeita. Opções: `--velocidade 1.05`, `--voz <id>`, `--estilo "..."`, `--refazer`. Código 4 = Voice Studio fechado.
   Confira o resumo: total entre 20 e 45 s (short). Confira a pronúncia: `PY SKILL/comum/transcrever.py <vídeo>/voice/voice.wav` e compare com o roteiro. Você não escuta: se o usuário quiser ouvir, abra o `voice/voice.wav` (Windows `start`).
4. Cenas: em `src/head.html` edite só o bloco `CENAS` (uma por linha da voz, mesma ordem: `linha`, `cena`, `papel`, `titulo`). Papéis: `build` na 1ª, `journey` no meio, `gift` no CTA (não use `peak` se a cena não tiver mais cortes que as outras). Escreva as funções em `src/scenes.js` (o molde tem 4 cenas simples; o exemplo tem 5 caprichadas). Regras de cada quadro (FRAME.md + STYLE.md): parede cheia com uma cor por cena, o avatar com cara agindo, 3+ detalhes de vida (relógio, gato, caneca com vapor, bandeirinhas), algo novo a cada 2-4 s, conteúdo em x 60-940 e y 250-1380 (abaixo fica a legenda da fala), textos ≥ 50 px.
   - Tempo vem da voz: `VW('linha', 'palavra')` = quando a palavra começa (sem acento ou com, tanto faz); `VL('linha').t0/.t1`; `popS(t)` pop; `ev(t, d)` progresso 0-1; `E0` = início da cena.
   - Coisa aparece **na palavra que a nomeia** (ex.: o balão "DESENHO" no `VW('cta', 'desenho')`).
   - **Setas entre etiquetas:** guarde a caixa que `tag()` devolve e use `seta(de, para, { curva, w })` (kit/core.js). Ela começa e termina na BORDA real de cada etiqueta (folga de 14 px, nunca em cima do texto), traço de caneta suave com curva leve e ponta proporcional apontando pro centro da borda de destino. Ex.: `const a = tag('ENTRA', 230, 590, 59), b = tag('SAI', 720, 590, 59); seta(a, b, { w: 9, curva: 0.12 });` (`curva` 0 = reta, sinal troca o lado; aceita ponto `[x, y]` no lugar da caixa; `frac` desenha aos poucos). **Nunca** desenhe seta com `ink()` e coordenadas fixas: sai tremida, solta no meio do nada ou com a ponta em cima da palavra.
   - Texto na tela: `yearTag('...')` (etiqueta no alto), curto (2 a 5 palavras), português correto com acento.
   - **Legenda da fala**: sai sozinha em todo quadro (herois/legenda-fala.js), a narração inteira em grupos curtos com a palavra falada acesa, em y ~1460 no vertical. Deixe essa faixa livre (nada importante entre y 1380 e 1540). As frases-resumo `legenda('...')` do molde ficam desligadas enquanto ela existe. Ajuste no `piece.json`: `"legenda": {"y": 1460, "max": 24, "tam": 58}`. Nunca desligue.
5. `node ANIMATE/tools/build.mjs <reel>` e `node ANIMATE/tools/storyboard.mjs <reel>` → abra `<reel>/storyboard.png` (Read), confira você mesmo (texto sem erro e sem corte, legenda legível e sem tampar nada importante, avatar em todo quadro) e mostre ao usuário: **aprovar / refazer quadro N (o que mudar)**. Repita até aprovar.

## Passo 6. Conferir quadros soltos (barato, use à vontade)
- Um quadro: `node ANIMATE/tools/still.mjs <reel> 2.5 <reel>/q.png` (vários: `2.5,6,9.75 ... --scale 0.5`).
- Vários lado a lado + teste de determinismo: `node ANIMATE/tools/tile.mjs <reel> <reel>/tile.png 10 60 120`.

## Passo 7. Render, revisão e entrega
Rode o render e a revisão **esperando terminar, no primeiro plano** (nada de segundo plano: o app às vezes não avisa quando acaba e a conversa fica parada). Dê tempo de sobra no comando (até 15 min).
1. `node ANIMATE/tools/export.mjs <reel>` → `renders/final.mp4` (1080x1920, 24 fps, H.264 + AAC, voz por cima da trilha, −14 LUFS). ~2 min para 15 s num Mac de 8 GB. **Um render por vez.** Só mudou a trilha? `--only-audio` (bem mais rápido).
2. `node ANIMATE/tools/review.mjs <reel>` → tem que dar PASS em: cortes no grid, `narration` (densidade e sem sobreposição), `text` (nada cortado, nada sob a interface do app), `story arc`, `dead beats`. Abra `review/phone.jpg` e os `review/shotNN-sheet.jpg` (Read) e leia cada legenda no tamanho de celular. Corrija e rode de novo o que falhar. **Revisão passou de 8 min ou travou** (Mac lento, vídeo longo): pare e confira à mão: 1 quadro por segundo (`ffmpeg -i renders/final.mp4 -vf fps=1,scale=360:-1,tile=6x5 conferir.jpg` e abra), duração e volume (`ffmpeg -i renders/final.mp4 -af ebur128 -f null -`). Diga ao usuário que conferiu à mão.
3. `PY MODO/scripts/entregar.py <reel>` → copia para `<pasta de trabalho>/prontos/NN-tema.mp4` e abre a pasta. Diga em 3 linhas o que saiu, os números do review e o quadro mais fraco. A trilha do próprio animate fica baixinha sob a voz (−16 dB); no Shorts o usuário pode pôr a música em alta no app.
4. Pergunte o que mudar: roteiro, visual, ritmo, som.

### 16:9 (versão horizontal ou vídeo longo curto)
- O `molde/` é vertical. Para um vídeo horizontal, ponha `"formats": ["16:9"]` (ou `["9:16", "16:9"]` pros dois) e `"format": {"width": 1920, "height": 1080, ...}` no `piece.json`, e escreva as cenas com `LX()`, `LY()`, `UNIT` e `WIDE` do `ANIMATE/kit/core.js` (posições em fração da tela), olhando o `?format=16:9` no navegador e o `still.mjs`.
- Render: `node ANIMATE/tools/export.mjs <reel> --formats 9:16,16:9` (o 1º formato vira `renders/final.mp4`, os outros `renders/final-<w>x<h>.mp4`). A legenda da fala se ajusta sozinha (embaixo, centralizada).
- Vídeo longo de verdade (vários minutos) fica melhor nos estilos de cinema (`SKILL/estilos/MODO.md`).

## Pegadinhas conhecidas
- **8 GB de RAM:** o export usa 2 páginas do Chromium (`--workers 2`, padrão aqui). Não rode dois renders ao mesmo tempo. Prefira `still`/`tile` para conferir.
- **FFmpeg sem libass/drawtext** (o do Homebrew 8.x): a prévia `final-captions.mp4` é pulada (aviso, não erro) e os contact sheets saem sem o carimbo de tempo (cada célula = 0,25 s). O `final.mp4` não muda.
- **Acentos:** as fontes de mão usadas (Bradley Hand, Chalkboard SE no Mac; Ink Free, Segoe Print no Windows; Comic Neue no Linux) têm á ã ç é ô; o `preparar.py` confere. No estilo pixel a fonte é bitmap: acentos e ç foram adicionados à mão, mantenha as legendas pixel curtas (até ~16 letras).
- **Fala rápida:** português fica em 3 a 4,7 palavras/s. O limite do review foi para 4,8 (`piece.json` → `review.maxWps`). Passou disso: corte palavras ou use `--velocidade 1.0`.
- **Mudou uma frase?** Edite o `script.json`, rode `voz.py` de novo (só a linha mudada é refeita), `build`, `storyboard`. Cena presa a uma palavra que sumiu volta pro início da linha: confira.
- A voz soletrou ou errou: ajuste o `"fala"` da linha e rode `voz.py` de novo.
- O build recusa imagem, URL e fonte da internet no código: tudo é desenhado. Foto/logo do usuário e o avatarzinho só em `<reel>/assets/` (o build embute no `index.html`; ver `ANIMATE/ANIMATE.md` → Assets). Não apague os `avz_*.png`.
- Avatarzinho sem boca mexendo: rode `voz.py` antes do `build` (o build tira o volume do `voice/voice.wav`). Avatar sumiu do quadro: faltam `assets/avz_*.png` ou `src/avatarzinho-dados.js`, rode `avatarzinho.py`.
- Determinismo: nunca `Math.random()` nem relógio; use `RNG('chave')`.

## Custos
Tudo grátis e local: voz no Voice Studio, tempos no Whisper, render no Chromium.

## O que mudou em relação ao animate original (MIT)
- `ANIMATE/SKILL.md` virou `ANIMATE/ANIMATE.md` (para não ser carregado como outra skill), e as referências a ele nos outros guias do `ANIMATE/` foram atualizadas. Na seção *Voice-over*, a voz é sempre a do Voice Studio (a opção de conector de TTS na nuvem saiu); o resto do conteúdo está intacto.
- `ANIMATE/tools/voice.mjs`: usa os tempos por palavra de cada fala (`<linha>.timing.json`, gerados pelo `scripts/voz.py` com o Whisper local, deslocados pelo silêncio cortado do início); compara palavras sem acento (o original apagava "ã", "ç"...); Whisper em português por padrão (`"lang"` no script.json), rodando pelo Python da skill.
- `ANIMATE/tools/voice_words.py`: `--lang` (padrão `pt`), modelo `small` multilíngue e áudio lido pelo ffmpeg.
- Todas as tools: procuram o Playwright também em `~/.video-skills/desenhado/node_modules` (ou `ANIMATE_NODE_MODULES`), sem instalação global.
- `ANIMATE/tools/export.mjs`: 2 workers por padrão (era 4); prévia de legenda queimada não derruba o export quando o FFmpeg não tem libass.
- `ANIMATE/tools/review.mjs`: contact sheets sem `drawtext` quando o FFmpeg não tem; limite de palavras/s configurável (`review.maxWps`).
- `ANIMATE/kit/board.js`: storyboard com rótulos em português.
- `ANIMATE/kit/core.js`: `seta(de, para, o)` e `bordaCaixa()` (seta de borda a borda calculada da caixa real, traço liso). `ANIMATE/styles/cut-paper/kit.js`: `tag()` devolve a caixa `{x, y, w, h, rot}`.
- `ANIMATE/styles/pixel/kit.js`: acentos (Á À Â Ã É Ê Í Ó Ô Õ Ú Ü Ñ) e Ç na fonte bitmap, com espaço nas caixas.
- `ANIMATE/tools/build.mjs`: baixa os logos chamados com `logo('...')` (Simple Icons 16.35.0, CC0) e o logo do usuário (`arquivo:`) para `assets/`, injeta `LOGOS` e o `herois/logos.js`; injeta `VOICE_ENV` (volume da voz por quadro, lido do `voice.wav`) para a boca do avatarzinho.
- `ANIMATE/tools/build.mjs`: lê `cores.json` (do reel ou de `~/Documents/Mascote/marca/`) e põe `herois/marca.js` logo depois do kit.
- `ANIMATE/kit/morph.js` + `ANIMATE/tools/build.mjs`: legenda da fala em todo quadro (`herois/legenda-fala.js`), formato principal pelo `piece.json` (`FORMATO_PADRAO`); `molde/src/head.html` aceita 9:16, 4:5, 1:1 e 16:9.
- Novos: `herois/legenda-fala.js`, `herois/marca.js` (paleta da marca), `scripts/cores.py` (cores por hex ou tiradas de imagem, com amostra), `herois/logos.js` (logos como figurinhas de papel, plano B em etiqueta), `scripts/marca.py` (logo do usuário sem fundo), `scripts/avatarzinho.py` e `herois/avatarzinho.js` (o personagem de IA do modo avatarzinho como herói, com boca pela voz, piscar, expressões e borda de figurinha), `scripts/voz.py` (voz no Voice Studio + tempos pelo Whisper), `scripts/preparar.py`, `scripts/novo.py`, `scripts/entregar.py`, `scripts/teste_fontes.cjs`, `molde/` (cabeça guiada pela voz: uma cena por frase, corte seco), `herois/avatar-cut-paper.js` (avatar com boca sincronizada + `legenda()`), `EXEMPLOS/voce-nao-precisa-aparecer/`.
