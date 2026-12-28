---
name: video-cartoon
description: Faz shorts verticais de cartoon animado em pt-BR. Oferece 10 ideias, escreve o roteiro e transforma a narração (gravada pelo usuário ou gerada pelo Claude no Voice Studio deste PC via skill voz) num MP4 final com música e SFX a metade do volume da voz. Use para qualquer pedido de short de cartoon, história animada ou "história real curiosa" narrada.
---

# Short de cartoon: ideia → roteiro → narração → MP4 final

> **Perguntas ao usuário:** onde esta skill diz AskUserQuestion, use a ferramenta de perguntas com opções do seu agente (AskUserQuestion no Claude Code). Se não houver uma (Codex, por exemplo), pergunte em texto com as opções numeradas, a recomendada primeiro, e espere a resposta.

**O visual:** personagens 2D de cartoon com cabeça de feijão (cards desenhados em canvas, contorno ameixa) num mundo 3D colorido com contorno preto de nanquim, texturas pintadas, profundidade de campo e câmeras deslizando. Saída: 1080x1920, 30 fps, exatamente a duração da narração. A voz do usuário nunca é alterada. Música e SFX são sintetizados e ficam a 50 % do volume da voz.

Exemplo pronto no kit: "Um homem vendeu a Torre Eiffel" (15 frases, 15 planos, crossfades, legendas).

## Regras

- Histórias, personagens e planos são sempre originais. Nunca recrie o vídeo de outro criador plano a plano. Ofereça uma versão original da mesma ideia.
- Sem pessoas reais vivas citadas como personagens, sem mascotes ou logos de marcas.
- Sempre com legendas: todo vídeo sai com a narração legendada (`CAPTIONS = 'phrase'` por padrão; `'word'` se o usuário preferir uma palavra por vez). Nunca use `'none'`, mesmo que pareça combinar melhor com a cena. Texto dentro da cena (uma placa, um recado entalhado) pode, e precisa ler certo (não espelhado).
- Nunca edite nem re-cronometre a voz. A imagem segue a voz: cada reação visual cai 0-3 frames antes da sua palavra.
- Áudio: a cama musical fica a 50 % do volume da voz (−6 dB, gated RMS). SFX a 50 % ou um pouco menos, com picos limitados para nenhum golpe estourar por cima da narração. Mixe sempre com `mix.mjs`, nunca à mão. Nenhum ducking ou compressão que mude essa proporção; só um ganho linear e um limitador vão na mixagem toda.
- Mantenha o usuário informado com a lista de tarefas. Mande uma folha de stills antes do render longo.

## Etapa 1: Entrada (sempre primeiro)

Se já veio um áudio anexado, pule para a Etapa 4. Se veio o roteiro também, use-o para o timing. Senão, faça uma AskUserQuestion (ou pergunte em texto se a ferramenta não existir): "De onde você está começando?"

- **Narração pronta:** peça o upload, mais o texto do roteiro se tiver (o roteiro deixa o timing exato). Vá para a Etapa 4 quando chegar.
- **Tenho roteiro, falta a narração:** ajuste o roteiro pela Etapa 3 se precisar, devolva com dicas de gravação, peça o upload e vá para a Etapa 4.
- **Tenho roteiro, quero gerar a narração no Voice Studio:** ajuste o roteiro pela Etapa 3 se precisar e siga a seção *Narração com a voz*.
- **Preciso de ideias e roteiro:** vá para a Etapa 2.

Pergunte também a duração se não foi dita. Padrão: 20-30 s; 45-60 s é permitido.

## Etapa 2: 10 ideias de vídeo

**Pauta do canal:** se existir uma pasta do canal (padrão `~/canais/<canal>/`) com `pauta.md`, que vem da skill `canal-pesquisa`, comece pelas ideias de prioridade alta dela que forem deste formato e complete as 10 com ideias novas. Use a duração-alvo e os padrões de gancho da síntese em `pesquisa/`.

Dê exatamente 10 ideias numa resposta, numeradas, e peça para o usuário responder com um número (ou "mais"). Cada ideia tem:

- **Título** (4-8 palavras, que dê curiosidade, ex.: "O Soldado Que Nunca Se Rendeu").
- **Frase de gancho:** a primeira frase falada, um paradoxo dito como fato ("Um homem vendeu a Torre Eiffel. Duas vezes.").
- **A virada** numa linha (o desfecho irônico que fecha o vídeo).
- **Por que anima bem:** os 2-3 grandes momentos visuais (um desabamento, uma revelação, uma perseguição).
- **Verdade ou lenda:** diga claramente se é história documentada, relato contestado ou folclore.

O que faz uma ideia ser perfeita para este formato:

- Uma história surpreendente, com causa e efeito físicos que dá para mostrar.
- Um personagem comum e claro, riscos que crescem e uma virada na última frase.
- Um cenário que dá para montar com formas 3D simples + cards de cartoon (cidades, pontes, navios, castelos, desertos, laboratórios, palácios).
- Misture as 10 entre épocas e temas: antiguidade, medieval, século XIX, moderno, ciência, animais, invenções, desastres, leis estranhas, acidentes de sorte. Histórias brasileiras e da América Latina são bem-vindas.
- Para tudo que for apresentado como verdade, confirme os fatos principais com uma busca na web antes de oferecer. Não apresente lenda viral como fato. Se o usuário quiser mesmo assim, enquadre como "diz a lenda".
- Nenhuma pessoa real viva como alvo de piada, nada gráfico e nada político.

## Etapa 3: Roteiro (depois da escolha)

Escreva só a narração (sem rubricas no texto falado), no ritmo de cerca de **2,8 palavras/s** em português: 20 s ≈ 55 palavras, 30 s ≈ 85, 45 s ≈ 125, 60 s ≈ 170. Fórmula:

1. **Gancho** (frase 1, sem preâmbulo): o fato absurdo.
2. **Cenário** em 1-2 frases: quando, onde, quem, um detalhe concreto.
3. **Escalada**, 2-4 batidas, cada uma maior. Os outros duvidam ou zombam. Use uma piada de exagero.
4. **Mistério ou virada de chave:** "Mas quando..." / "Acontece que..." apresenta o mecanismo real, de preferência com uma comparação do dia a dia.
5. **Virada / desfecho:** curto, irônico, e são as últimas palavras do vídeo.

Use português brasileiro falado e natural, frases de 6-14 palavras, números por extenso ("mil novecentos e vinte e cinco", "sete mil toneladas"). Uma frase por linha. Nunca descreva o que o espectador já está vendo.

Depois responda com:

- O roteiro num bloco copiável, com contagem de palavras e duração estimada.
- Um parágrafo com o plano visual (os planos que você vai animar).
- Dicas de gravação: uma voz de narrador firme e calorosa (no Voice Studio: voz de narrador grave em pt-BR, velocidade ~1,05-1,1). Mp3 ou wav. Deixe pausas naturais no fim das frases. Exporte sem música.
- Feche perguntando com AskUserQuestion "Como vai ser a narração?": **Gerar no Voice Studio** (siga a seção *Narração com a voz*) ou **Eu gravo/envio** ("Manda a narração quando estiver pronta que eu faço o vídeo completo."). Se o usuário já escolheu na Etapa 1, não pergunte de novo.

Guarde o texto final do roteiro. Ele dirige o timing na Etapa 4, então não precisa de reconhecimento de fala. Se a gravação mudou o texto, peça a versão final.

## Narração com a voz (Voice Studio, quando o usuário escolhe gerar)

A narração é gerada por você no **Voice Studio** deste PC, pela API local dele (`voz/tools/voz.mjs`), sem o usuário precisar fazer nada. Siga a skill de áudio `voz` (`../voz/SKILL.md`, na pasta vizinha desta skill). Nunca gere voz de outro jeito (nada de API de TTS na nuvem ou outro script de síntese).

1. **Prepare o projeto:** rode antes o `setup.mjs` da Etapa 4 (ele cria a pasta do projeto com `work/`) e salve o roteiro final como `work/script.txt`, como a 4.1 pede. Depois **monte o texto falado** em `work/narracao.txt`: o roteiro final exatamente como está em `work/script.txt`, sem as linhas com `#` e sem os `*asteriscos*` de destaque. Não acrescente nem tire palavras, porque o timing alinha o roteiro à voz. Números por extenso. Sem tags como `<laugh>` ou `[pausa]`. A pontuação já cria as pausas.
2. **Gere a voz** como manda a voz: `voz.mjs gerar work/narracao.txt voice.wav --voz <id> --estilo <estilo>`. A voz é a do `canal.md` (`Voz (Voice Studio)`); se não houver, liste com `voz.mjs vozes` e pergunte ao usuário uma vez. Estilo: o do `canal.md` ou "narrador firme e caloroso, ritmo de contador de histórias, levemente animado". Se o Voice Studio estiver fechado, abra o app ou peça ao usuário para abrir.
3. O `voz.mjs` já deixa `voice.wav` pronto na pasta do projeto (texto longo vira partes juntadas em ordem). Nunca altere a voz.
4. **Confira a duração** com ffprobe contra a estimativa do roteiro. Se ficou mais de 20 % mais longa, gere de novo com `--velocidade` 1,05-1,15 ou outro estilo; se ainda não couber, sugira enxugar o roteiro.
5. Siga direto para a Etapa 4 usando `voice.wav` em todos os comandos (timing, mix). Se o usuário trocar a voz depois, gere de novo com a nova voz e refaça a partir da 4.1.

## Etapa 4: Montar o vídeo (depois do upload ou da narração gerada)

Faça tudo daqui em diante sem parar. Só pergunte se o timing não resolver.

### 4.0 Kit

O `setup.mjs` monta o projeto com `engines/cartoon/` e `engines/comum/kit/` do repositório. Trate as duas pastas como somente leitura. Use `--somente-copiar` para preparar os arquivos sem baixar dependências ou fontes. Depois da montagem, o projeto contém os seguintes arquivos.

- `web/`: `main.js` (motor: mundo toon, cards em canvas, pós de nanquim/cor/DOF, legendas), `paint.js` (texturas pintadas), `world.js` (cenários e peças de uma história), `story.js` (plano de planos de uma história), `toonbase.js` (biblioteca Pen, MIT) + `castx.js` (elenco: roupas, poses, rostos, objetos) → `toon.js`, `fx.js` (sprites 2D de efeito), `three.module.js` (r160, embutido), `charsheet.html`, `timing.js`.
- `tools/`: `timing.mjs`, `render.mjs`, `sheet.mjs`, `charsheet.mjs`, `build-toon.mjs`, `audio.mjs`, `mix.mjs`, `finish.mjs`.
- No repositório, `engines/cartoon/example/`: `script.txt` (narração do exemplo) e `stills.jpg`. O exemplo em si ("Um homem vendeu a Torre Eiffel", 15 frases) é o que está em `web/story.js`, `web/world.js` e `web/castx.js`: copie os padrões dele.

Ache a pasta da skill com `find / -name SKILL.md -path "*video-cartoon*" 2>/dev/null` e rode `node <skill>/kit/tools/setup.mjs ~/shorts/<slug>`. Ele copia `web/` e `tools/` para o projeto, cria `frames/ stills/ out/ work/`, confere ffmpeg e Node, instala o Playwright se faltar e garante que um Chromium headless roda.

- Requisitos: Node 20+, ffmpeg/ffprobe no PATH, Playwright com Chromium (o setup instala os dois se faltar). A primeira execução precisa de acesso ao npm.
- `render.mjs` tenta WebGL na GPU primeiro e cai para SwiftShader (CPU, ~3-10 s por frame). `GL=swiftshader` força CPU. Nunca desative TLS nem contorne proxy.

### 4.1 Timing

Salve a narração como `voice.mp3` (ou wav) e o roteiro como `work/script.txt` no projeto, depois rode `node tools/timing.mjs voice.mp3 work/script.txt` (`--noise -38 --min 0.18` se a detecção de silêncio errar). **Whisper local:** com a skill `video-animado` instalada e preparada (`~/.video-skills`, com o Whisper), o timing ouve a voz e usa o tempo real de cada palavra e de cada frase (legenda palavra por palavra exata, sem desvio); a 1ª vez demora ~1 min e depois fica em cache (`work/whisper.json`). Sem ela (ou com `--sem-whisper` no fim do comando), fica o alinhamento pelas pausas. Se ele avisar que o Whisper alinhou menos palavras que o roteiro, o texto falado mudou: confira o `work/script.txt`.

- Ele alinha as frases do roteiro (quebradas em . ! ? e quebras de linha) aos trechos de fala detectados por silencedetect, com uma DP que casa sílabas com duração e prefere fins de frase nas pausas mais longas. Com o Whisper local (acima), as frases e palavras passam para o tempo ouvido.
- Escreve `work/phrases.json` e `web/timing.js` (`FPS`, `TOTAL`, `PHRASES`, `WORDS` em frames). Confira se as pausas caem nos fins de frase. Claude não ouve áudio: sem roteiro, peça o roteiro.

### 4.2 Plano de planos (`work/PLAN.md` antes do código)

Uma linha por plano: frames, palavras, cenário, luz, movimento de câmera, personagens/poses/expressões, efeitos e SFX.

- O frame 0 já é a imagem do gancho.
- Normalmente um plano por frase. Junte frases muito curtas ao plano seguinte.
- Ilustre cada frase literalmente. Os objetos carregam as piadas.
- Varie o tamanho dos planos: gancho em plano médio → revelação aberta → dois personagens → inserto no objeto-chave → close de reação → movimento de ambiente no desfecho.
- Use a luz nas batidas: `day` para o normal, `golden` para declínio ou drama, `room` para interiores, `night` para explicação. Salto no tempo ganha um flash branco de 6 frames.
- A frase da virada ganha um sting (a música para, golpe grave, push-in com roll). O desfecho físico do último plano cai na última palavra.

### 4.3 Tempo da história (`web/story.js`)

`story.js` exporta `CAPTIONS` e `STORY = { total, frame, world, SHOTS, CAPS }`. Tudo é função pura do frame.

- Escreva a história primeiro numa linha do tempo fixa ("antiga"): `CAPS = [[a, b, 'frase'], ...]` com uma linha por frase do roteiro, e `SHOTS = [{ a, b, set, light, lf: {c, span}, cam(f), dof(f), actors(f), fx(f) }]`.
- `OLD` = os inícios das frases nessa linha do tempo mais o fim. `warp()` leva cada frame da narração para a linha do tempo antiga usando `PHRASES` do `timing.js`, então a imagem segue a voz real sem re-chavear nada. Mantenha `OLD` em sincronia com `CAPS` (mesma quantidade de frases do roteiro).
- `cam(f)` → `camKeys([{ f, pos, tgt, fov, roll, e: 'ss'|'out' }], f)`. `dof(f)` → `{ focus, amt }`. `XFADE` lista os frames antigos que ganham crossfade de 7 frames; o resto é corte seco. `flash` e `black` são uniforms do pós.
- `actors(f)` → cards criados com `A(id, who, pos, f, seed, { face, arms: [esq, dir], look, prop, bob, roll, squash, flip })`. `A` já adiciona balanço de idle e piscadas.
- `fx(f)` → `[{ kind, pos, size, rot, sx, op }]` com os tipos de `fx.js`: bulb, coin, bill, fakebill, puff, sweat, sparkle, question.
- `world(f, anim)` anima as peças que o `world.js` colocou em `anim` (bandeiras, água, placas, portas).
- `CAPTIONS`: `'none'` | `'phrase'` (a frase inteira aparece com pop, a última destacada) | `'word'` (uma palavra por vez). O exemplo vem com `'phrase'`, que é o padrão. Use `'word'` se o usuário pedir; nunca `'none'` (ver Regras).

### 4.4 Mundo (`web/world.js`)

Troque `buildWorld(ctx)` para cada história. Ele devolve `{ sets, anim, clouds }`; os cenários são grupos bem afastados (±1000 m) e o motor mostra só o `set` do plano.

- Helpers do `ctx`: `add(parent, geo, mat, pos, rot)`, `tbox(parent, w, h, d, canvas, density, pos)` (densidade de texel constante), `toon(opts)` (material toon de 2 degraus), `texR(canvas, rx, ry)`, `shaft` (fachos de luz), `P` (`paint.js`).
- Pintores do `paint.js`: planks, plaster, wallpaper, grass, cobble, stone, roof, facade, lattice, cloth, water, sign, skyGrad, cloud. Escreva pintores novos no mesmo estilo chapado com juntas escuras.
- Fundo: morros (esferas meio enterradas), montanhas (cones + neve), árvores, fachadas distantes, nuvens pintadas em billboard. Neblina = cor do horizonte.
- Peças de ação (desabamentos, quedas, portas) são grupos com pivô em `anim`, dirigidos por progresso 0..1 em `world(f, anim)`, com partes suavizadas e escalonadas.
- Texto dentro da cena usa `P.sign`, em português. Confira que não está espelhado.

### 4.5 Elenco (`web/castx.js` → `web/toon.js`)

- `OUTFITS`: uma entrada por personagem (jacket, pants, boots, hat: bowler | beret | tophat | cap | bald, hatCol, hair, moustache, beard, glasses, tie, apron, skin).
- `POSES` (por braço): hang, hip, point, up2, hold, holdHigh, give, face, chin, shrug, stamp, stampDown, wave. Crie novas como deslocamentos de cotovelo/mão.
- Expressões: o conjunto `FACE` do Pen mais sly, smirk, doubt, greedy, worried, embarrassed, sad, idea. Adicione com `Object.assign(FACE, …)`.
- Objetos em `drawProp`: document, newspaper, briefcase, envelope. Desenhe novos no mesmo estilo de contorno ameixa.
- Depois de qualquer edição rode `node tools/build-toon.mjs` (web/toon.js = toonbase.js + castx.js) e teste com `node tools/charsheet.mjs stills/chars.png` (edite a lista em `web/charsheet.html`). Olhe a folha antes de usar designs novos.
- Cards giram só no eixo Y, ganham sombra de contato e sombra com alpha-test, e nunca recebem nanquim do mundo. Só redesenham quando a spec muda.

### 4.6 Movimento: suave e vivo

- Câmeras: deslizes em smootherstep (18-45 f), `e: 'out'` para revelações e chicotes. Todo plano parado se mexe um pouco; nada fica estático por 4+ frames. Rolls de 3-5° no drama e tremidas curtas nos impactos.
- Continuidade: prefira movimentos contínuos (sair do close para o aberto, rack focus, push-in num objeto). Corte seco só em salto de lugar ou tempo, com flash.
- Personagens nunca congelam: `A()` dá idle + piscadas; adicione aceno de cabeça nas palavras fortes.
- Ações: antecipação → passa do ponto → assenta com `spring()`. Um carimbo é um mergulho de 2 frames + `squash` + puff. Risada = roll alternado + bob.
- Movimento secundário: bandeiras, água, efeitos de poeira/suor/brilho. Sempre tem algo se mexendo.
- Lente: DOF em closes e planos médios (`amt` 5-14), foco nos olhos. Planos abertos nítidos. Rack focus leva ~14 f.

### 4.7 Checagem de imagem (antes do render completo)

Renderize stills no meio de cada plano mais as transições e ações-chave: `node tools/render.mjs stills/a "5,40,..."`, depois `node tools/sheet.mjs stills/a stills/sheet_a.jpg`. Olhe a folha e corrija estas armadilhas:

- Quadro vertical estreito: meia-largura horizontal = d·tan(hfov/2), com hfov = 2·atan(tan(vfov/2)·0,5625). A 4 m e fov 40 isso dá ±0,8 m, então encene os personagens em profundidade.
- Grades ou postes cruzando rostos. Câmera atravessando paredes, telhados ou arbustos. Objetos de primeiro plano a menos de ~2 m. O protagonista escondido atrás de uma coluna.
- Texto espelhado. Cards virados para o lado errado (`flip`).
- Nanquim faltando ou frame preto: veja o console do navegador na saída do `render.mjs`.

Mande a folha ao usuário com um resumo de uma linha por plano e comece o render completo.

### 4.8 Som (`audio.mjs` → stems → `mix.mjs`)

Reescreva a seção de música e a lista de cues no fim de `tools/audio.mjs` para a história; os sintetizadores ficam. Os cues são escritos em frames da linha do tempo antiga (`T(f)` = `unwarp(f) / 30`), então seguem a voz sozinhos. Ele grava só os stems (`out/music.wav`, `out/sfx.wav`).

- Música: um loop curto no clima da história (o exemplo é uma marcha de pizzicato sorrateira: bumbo, baixo pinçado, acordes curtos, melodia). Ela para na frase da virada e um drone grave continua.
- SFX nos eventos: `whoosh` nos movimentos grandes, `thunk` nos carimbos, `lowhit` na virada, `clank` em metal, `ting` nas revelações, `step`, `flutter`, `boing`, `pop`. Crie sintetizadores novos no mesmo estilo.
- Mixe com `node tools/mix.mjs voice.mp3`. Ele põe a música em exatamente 50 % do gated RMS da voz (−6 dB) e os SFX a 50 % com picos limitados a 0,7× o pico da voz, e imprime os níveis medidos: confirme que a música mostra −6,0 dB vs voz e os SFX estão nisso ou abaixo.
- Trave o timing da imagem antes do som. Qualquer mudança de timing exige rodar `audio.mjs` e `mix.mjs` de novo.

### 4.9 Render + finalização

- Rode `node tools/render.mjs frames "0-<TOTAL-1>"` com `run_in_background` no Bash, acompanhado por um loop de Monitor que reporta o progresso e pega erros ou o fim do processo. `RESUME=1` continua depois de uma interrupção.
- Rode `node tools/finish.mjs "Título"`. Ele aplica um ganho linear até ~−14 LUFS mais um limitador de pico em −1 dBTP, codifica H.264 CRF 17 + AAC, roda a QA de congelamento/preto e loudness e grava `out/qa_sheet.jpg`. Olhe a folha. Trechos congelados ≥ 0,4 s ou frames pretos precisam de correção.
- Entregue o MP4 com SendUserFile e poucas linhas sobre o que cada plano mostra. Ofereça ajustes ou a próxima ideia da lista. Ofereça também a skill `canal-publicacao` (título, descrição, hashtags e capa prontos para postar).

## Modo lote (chamado pela skill `canal-producao`)

Quando a `canal-producao` conduz, a ideia, o roteiro aprovado, a pasta do projeto (`<lote>/<id>-<slug>`) e a voz já vêm prontos: pule as Etapas 1-3 e a seção da voz (as narrações são geradas em lote pelo `lote.mjs narrar`). Faça a Etapa 4 até a checagem de stills (4.7), incluindo o som da 4.8 (seção de música e cues do `tools/audio.mjs`), mas **não** renderize o vídeo completo nem rode `finish.mjs`. Quando a folha estiver boa, marque `"status": "stills-ok"` no `serie.json`; o render roda em fila pelo `lote.mjs`. A legenda continua obrigatória.

## Detalhes do motor (já no kit; mantenha se reconstruir)

- A passada de normal+profundidade troca materiais por mesh: mundo → normal/profundidade, cards → máscara com alpha-test, sombras de contato/nuvens/céu escondidos, água → normal chapada. Neblina e sombras ficam desligadas nela.
- O nanquim vai só no lado de perto dos saltos de profundidade. Os vincos vêm do produto escalar das normais. Vizinhos de card são ignorados.
- DOF: 48 amostras com teste de CoC por amostra (sem vazar o primeiro plano).
- O sol vem de az/el por preset de luz (`LIGHTS` em `main.js`). A câmera de sombra é centrada no foco `lf` de cada plano.

## Arquitetura (referência para editar o kit)

- `web/index.html` carrega `main.js` (ES module, importmap `three`) pelo servidor HTTP local que o `render.mjs` abre.
- `main.js`: renderer, materiais toon, `buildWorld()` do `world.js`, cards (planos de canvas 1200x2000, origem nas solas), passadas cor → normal/profundidade → nanquim+cor (saturação, gain/lift, flash, black) → DOF na tela, depois a camada de legenda. Expõe `window.renderFrame(f)`, `window.TOTAL` e `window.ready`.
- `render.mjs`: Playwright → `renderFrame(f)` → JPEG → `frames/f0000.jpg`.
- `mix.mjs`: trava de nível por gated RMS (música e SFX a 50 % da voz). `finish.mjs`: ganho linear de loudness, limitador, encode, QA.
- Personagens: a API Pen do mromidev/claude-animated-shorts `templates/bridge/toon.ts` (MIT, `LICENSE-toon.txt`), estendida no mesmo escopo de módulo pelo `castx.js`.
