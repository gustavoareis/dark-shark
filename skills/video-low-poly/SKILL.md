---
name: video-low-poly
description: Faz shorts verticais low-poly em pt-BR no formato tutorial absurdo narrado em 2ª pessoa ("Se X, a maioria das pessoas Y. Isso é um erro."), mundo 3D low-poly com objetos de rostinho, legenda palavra por palavra, rótulos amarelos "Esse é o ___", PARABÉNS com confete e CTA em loop. Oferece 10 ideias, escreve o roteiro, e transforma a narração (gravada pelo usuário ou gerada pelo Claude no Voice Studio deste PC via skill voz) num MP4 final com música e SFX. A persona e o CTA do canal são configuráveis, com personas prontas (o mago: "SEGUE O MAGO"). Use para qualquer pedido de tutorial absurdo, "Se X, a maioria das pessoas Y", short low-poly com legenda palavra por palavra ou vídeo do mago.
---

# Low-poly short (versão genérica): ideia → roteiro → narração → MP4 final

> **Perguntas ao usuário:** onde esta skill diz AskUserQuestion, use a ferramenta de perguntas com opções do seu agente (AskUserQuestion no Claude Code). Se não houver uma (Codex, por exemplo), pergunte em texto com as opções numeradas, a recomendada primeiro, e espere a resposta.

**O formato** (extraído de 12 vídeos de referência de um canal pt-BR, métricas em `referencia/analise.md`): um "tutorial" absurdo narrado em segunda pessoa, rápido e sério, onde cada solução cria um problema maior, até um fechamento irônico. Mundo 3D low-poly flat-shaded (cores saturadas, sombras suaves, céu limpo), personagem genérico em bloco, objetos e animais com olhos e boca, cortes secos a cada ~2,3 s, um push-in lento em todo plano, legenda de uma palavra por vez, rótulos amarelos dando nome pomposo a cada "técnica", onomatopeias, balões, confete no "Parabéns!" e um CTA que emenda de volta no começo (loop).

Saída: 1080x1920, 30 fps, exatamente a duração da narração. A voz do usuário nunca é alterada. Música e SFX são sintetizados pelo kit.

Provado com o exemplo "A geladeira que fala francês" (41 s, 19 planos, `engines/low-poly/example/`).

## Regras

- Ideias, roteiros, personagens e planos são sempre originais. Nunca recrie um vídeo de outro criador nem reaproveite bordões, personas ou personagens recorrentes de outro canal. Construa um universo próprio do canal do usuário em `universo.md`.
- Sem pessoas reais vivas como personagens, sem mascotes ou logos de marcas.
- Sempre com legendas: todo vídeo sai com a legenda palavra por palavra da narração. Nunca desligue, mesmo que o usuário não peça.
- Nunca edite nem re-cronometre a voz. A imagem segue a voz: cada reação visual cai 0-3 frames antes da palavra.
- Áudio: a cama musical fica 10 dB abaixo da voz (gated RMS), medido nas referências. SFX ficam a 50 % (-6 dB) ou menos, com picos limitados a 0,7x o pico da voz. Mixe sempre com `mix.mjs`. Nenhum ducking ou compressão: no fim só entra um ganho linear e um limitador.
- A identidade do canal (persona, frase de seguir, acessório, cores do CTA) vem do usuário e fica em `universo.md` + `BRAND` no `story.js`. Nunca invente uma persona: pergunte na Etapa 1.
- Mantenha o usuário informado com a lista de tarefas. Mande uma folha de stills antes do render longo.

## Etapa 1: Entrada (sempre primeiro)

Se já veio um áudio anexado, pule para a Etapa 4 (peça o texto do roteiro se não veio: ele faz o timing exato). Senão, pergunte com AskUserQuestion: "De onde você está começando?"

- **Narração pronta:** peça o upload + o texto do roteiro. Vá para a Etapa 4.
- **Tenho roteiro, falta gravar:** ajuste o roteiro pela Etapa 3, devolva com dicas de gravação, peça o upload.
- **Tenho roteiro, quero gerar a narração no Voice Studio:** ajuste o roteiro pela Etapa 3 se precisar e siga a seção *Narração com a voz*.
- **Preciso de ideias e roteiro:** vá para a Etapa 2.

**Persona do canal:** há personas prontas em `personas/` (hoje: `mago`, "SEGUE O MAGO" com chapéu de mago e CTA roxo). Se o pedido é do mago (ou o `canal.md` diz `- Persona: mago`), use `personas/mago/universo.md` como o universo (é nele que entram os personagens novos desse canal) e crie o projeto com `setup.mjs <pasta> --persona mago` (o exemplo e a `BRAND` vêm de `personas/mago/example/`). Persona nova para outro canal: crie `personas/<nome>/universo.md` a partir do `universo.md` da raiz (o modelo vazio) e, se quiser o exemplo próprio, `personas/<nome>/example/story.js`. Sem persona definida, use o `universo.md` da raiz: se ele ainda não tem a persona preenchida, pergunte (pode ser na mesma AskUserQuestion ou em texto): nome/apelido do canal, como ele se refere a si mesmo no CTA ("me segue", "segue o ___"), acessório que o personagem usa no final (`wizard, crown, tophat, chef, cap, laurel, party` ou nenhum), cores do fundo do CTA e se tem link na bio. Salve em `universo.md`. Se o usuário não quiser persona, use o padrão neutro: "ME SEGUE" / "LINK NA BIO", boné vermelho, fundo azul.

Pergunte também a duração se não foi dita. Padrão do formato: **80-110 s** (as referências vão de 79 a 129 s). Versões curtas de 40-60 s funcionam como teste.

## Etapa 2: 10 ideias

**Pauta do canal:** se existir uma pasta do canal (padrão `~/canais/<canal>/`) com `pauta.md`, que vem da skill `canal-pesquisa`, comece pelas ideias de prioridade alta dela que forem deste formato e complete as 10 com ideias novas. Use a duração-alvo e os padrões de gancho da síntese em `pesquisa/`.

Dê exatamente 10 ideias numeradas numa resposta e peça um número (ou "mais"). Cada ideia tem:

- **Título** (como seria a capa, 3-7 palavras).
- **Gancho:** a primeira frase falada, já no molde (ver Etapa 3).
- **A cadeia:** 3-4 elos "Mas… Então você…" em uma linha cada, com o nome pomposo de cada técnica.
- **O fechamento:** como a história volta pro começo ou explode.
- **Por que anima bem:** os 2-3 momentos visuais grandes.

O que faz uma ideia perfeita para o formato:

- Começa num problema doméstico ou cotidiano reconhecível (geladeira, Wi-Fi, vizinho, segunda-feira, despertador, boleto, gato, café, chuva) com **um elemento absurdo** já no gancho.
- Cada solução é fisicamente desenhável e gera o próximo problema por causa-e-efeito literal (gelo demais → pista de patinação → pinguins → comem o peixe...).
- Entram animais e objetos que reagem (rostinhos), números exatos e ridículos ("quarenta pinguins", "trezentos e doze patos") e pelo menos um personagem do universo recorrente do canal.
- Varie as 10 entre as **4 variantes** do formato: (a) cadeia absurda clássica, (b) escalada de vocabulário pomposo ("dicionário"), (c) explicador "científico" falso-sério de algo real (reator, café, internet) e (d) meta/recursivo ou místico.
- Nada político, gráfico ou que ridicularize gente real.

## Etapa 3: Roteiro (depois da escolha)

Texto só de narração, sem rubricas. Ritmo do formato: **2,6-3,2 palavras/s** (narração rápida com pausas curtas): 40 s ≈ 120 palavras, 90 s ≈ 260, 110 s ≈ 320. Frases curtas, 4-14 palavras, números por extenso.

**Estrutura (a fórmula):**

1. **Gancho** (frase 1, sem preâmbulo), um destes moldes:
   - "Se [situação absurda], a maioria das pessoas [reação banal]. Isso é um erro. Em vez disso, [ação específica e absurda]."
   - "Se você quiser [objetivo], primeiro você precisa [pré-requisito absurdo]."
   - "Você sabia que [fato] ? Pois é. E se você [ação], [consequência]."
2. **Cadeia**, 3-6 elos. Cada elo = "Mas [complicação, muitas vezes 'tão X que Y']." + "Então você [solução mais absurda]." Todo elo bom fecha com **"Esse é o / Essa é a [SUBSTANTIVO + ADJETIVO POMPOSO]."** — vira o rótulo amarelo na tela (ex.: "patinação doméstica", "anzol meteorológico").
3. **Callback** a um personagem ou objeto do universo do canal (`universo.md`), no meio ou no fim.
4. **Fechamento irônico** que volta ao começo ("Agora o polvo fala francês.").
5. **"Parabéns! Você [estado final com 2-3 consequências absurdas]."** — vira confete + etiquetas-resumo.
6. **CTA ameaçador/cômico:** "Me segue agora, senão [consequência]." ou "Se você não seguir o [nome do canal], [consequência]." Opcional: "O link [do curso] tá na bio, porque..." — o **"porque..."** final emenda no gancho (loop).

Marque com `*asteriscos*` as palavras que devem sair em amarelo na legenda (os nomes pomposos, números, "Parabéns"). Linhas com `#` são comentários.

Responda com:

- O roteiro num bloco copiável, com contagem de palavras e duração estimada.
- Um parágrafo com o plano visual (cenários e os 3-4 momentos grandes).
- Dicas de gravação: voz masculina ou feminina firme, "séria fingindo que é óbvio", ritmo rápido (no Voice Studio: velocidade ~1,1; ou voz própria). Pausas curtas no ponto final. Exportar wav/mp3 **sem música**.
- Feche perguntando com AskUserQuestion "Como vai ser a narração?": **Gerar no Voice Studio** (siga a seção *Narração com a voz*) ou **Eu gravo/envio** ("Manda a narração quando estiver pronta que eu faço o vídeo completo."). Se o usuário já escolheu na Etapa 1, não pergunte de novo.

Guarde o texto final; ele dirige o timing. Se a gravação mudar o texto, peça a versão final.

## Narração com a voz (Voice Studio, quando o usuário escolhe gerar)

A narração é gerada por você no **Voice Studio** deste PC, pela API local dele (`voz/tools/voz.mjs`), sem o usuário precisar fazer nada. Siga a skill de áudio `voz` (`../voz/SKILL.md`, na pasta vizinha desta skill). Nunca gere voz de outro jeito (nada de API de TTS na nuvem ou outro script de síntese).

1. **Prepare o projeto:** rode antes o `setup.mjs` da Etapa 4 (ele cria a pasta do projeto com `work/`) e salve o roteiro final como `work/script.txt`, como a 4.1 pede. Depois **monte o texto falado** em `work/narracao.txt`: o roteiro final exatamente como está em `work/script.txt`, sem as linhas com `#` e sem os `*asteriscos*` de destaque. Não acrescente nem tire palavras, porque o timing alinha o roteiro à voz. Números por extenso. Sem tags como `<laugh>` ou `[pausa]`. A pontuação já cria as pausas.
2. **Gere a voz** como manda a voz: `voz.mjs gerar work/narracao.txt voice.wav --voz <id> --estilo <estilo>`. A voz é a do `canal.md` (`Voz (Voice Studio)`); se não houver, liste com `voz.mjs vozes` e pergunte ao usuário uma vez. Estilo: o do `canal.md` ou "sério fingindo que é óbvio, ritmo rápido, pausas curtas". Se o Voice Studio estiver fechado, abra o app ou peça ao usuário para abrir.
3. O `voz.mjs` já deixa `voice.wav` pronto na pasta do projeto (texto longo vira partes juntadas em ordem). Nunca altere a voz.
4. **Confira a duração** com ffprobe contra a estimativa do roteiro. Se ficou mais de 20 % mais longa, gere de novo com `--velocidade` 1,05-1,15 ou outro estilo; se ainda não couber, sugira enxugar o roteiro.
5. Siga direto para a Etapa 4 usando `voice.wav` em todos os comandos (timing, mix). Se o usuário trocar a voz depois, gere de novo com a nova voz e refaça a partir da 4.1.

## Etapa 4: Montar o vídeo (depois do upload ou da narração gerada)

Faça tudo daqui em diante sem parar. Só pergunte se o timing não resolver.

### 4.0 Kit

O `setup.mjs` monta o projeto com `engines/low-poly/` e `engines/comum/kit/` do repositório. Trate as duas pastas como somente leitura. Use `--somente-copiar` para preparar os arquivos sem baixar dependências ou fontes. Depois da montagem, o projeto contém os seguintes arquivos.

- `web/`: `main.js` (renderizador three.js, ambientes `ENVS`, loop de frame), `lowpoly.js` (personagem, rostos, bichos, objetos, cenários), `overlay.js` (toda a camada 2D), `anim.js` (easings, câmera, `w('palavra')`), `three.module.js` (r160, MIT), `index.html`.
- `tools/`: `timing.mjs`, `render.mjs`, `sheet.mjs`, `audio.mjs`, `mix.mjs`, `finish.mjs`.
- No repositório, `engines/low-poly/example/`: `script.txt`, `timing.js`, `story.js` (19 planos comentados — o melhor manual da API).
- Na skill, `personas/<nome>/`: personas prontas de canal (`universo.md` + `example/` com `story.js`, `script.txt` e `stills.jpg`).

Ache a pasta da skill (a que contém este `SKILL.md`; se não souber, `find / -name SKILL.md -path "*video-low-poly*" 2>/dev/null`) e rode `node <skill>/kit/tools/setup.mjs <pastaDoProjeto> [--persona mago]` (ex.: `~/shorts/<slug>`). Ele copia `web/` e `tools/`, coloca o exemplo em `web/story.js`, cria `frames/ stills/ out/ work/`, baixa a fonte Poppins (OFL) do repositório google/fonts para `web/fonts/` e instala Playwright + Chromium se faltar (`--no-fonts` pula a fonte; aí cai no Segoe UI/Arial).

- Requisitos: Node 18+, ffmpeg/ffprobe no PATH, Playwright Chromium. Nada de Python.
- Render na GPU leva ~0,1-0,15 s/frame; sem GPU o Chromium cai em SwiftShader (bem mais lento).

### 4.1 Timing

Salve a narração como `voice.wav` (ou mp3) e o roteiro como `work/script.txt` no projeto, depois:

`node tools/timing.mjs voice.wav work/script.txt` (opções `--noise -38 --min 0.18` se a detecção de silêncio errar). **Whisper local:** com a skill `video-animado` instalada e preparada (`~/.video-skills`, com o Whisper), o timing ouve a voz e usa o tempo real de cada palavra e de cada frase (legenda palavra por palavra exata, sem desvio); a 1ª vez demora ~1 min e depois fica em cache (`work/whisper.json`). Sem ela (ou com `--sem-whisper` no fim do comando), fica o alinhamento pelas pausas. Se ele avisar que o Whisper alinhou menos palavras que o roteiro, o texto falado mudou: confira o `work/script.txt`.

Ele divide o roteiro em frases (. ! ? …), alinha às falas detectadas por silencedetect com DP de sílabas×duração e espalha as palavras dentro de cada frase por sílaba. Escreve `web/timing.js` (`TOTAL`, `PHRASES`, `WORDS` com `cap` = palavra em Title Case e `hl` = amarela) e lista `índice:Palavra@frame`. Confira que as pausas caem nos fins de frase. Claude não ouve áudio: sem roteiro, peça o roteiro.

### 4.2 Plano de planos (`work/PLAN.md` antes do código)

Uma linha por plano: palavra de início, cenário, câmera, ação, overlays, SFX. Regras do formato:

- **Um plano por frase**, cortando 3 frames antes da primeira palavra (`st = w(...) - 3`). Frases longas (> 4 s) viram 2 planos; frases curtinhas ("Isso é um erro.") ganham plano próprio, curto e próximo. Alvo: mediana ~2,3 s, nada parado mais de ~5,5 s.
- **Frame 0 já é a imagem do gancho**, com o absurdo visível (a geladeira já tem rosto). O último plano (o "porque...") volta ao enquadramento do gancho = loop.
- **Todo plano tem push-in lento** (`push(A, B, f, f0, f1)`, ~0,3-0,6 m) ou uma órbita lenta. Cortes secos; nada de transições.
- Ilustre cada frase literalmente. Alterne: plano aberto de situação → close na reação → inserto no objeto → aberto de novo.
- **"Esse é o ___"** → `label` amarelo no topo com o nome, + sparkles. Números ("40 PINGUINS") também viram label.
- Efeito físico → `sfx` (onomatopeia amarela: PLOC!, TCHUM!, POF!, NHAC!, GRRR!). Fala de personagem → `bubble`. Surpresa → `mark` (? ou !). Erro → ✕ vermelho.
- **Parabéns** → `confetti` + rostos felizes; a frase seguinte vira `tag`s empilhadas (com `strike` no que foi perdido).
- **CTA** no ambiente `cta` (fundo em gradiente com zigue-zague, cores de `BRAND.ctaBg`): personagem com o acessório da `BRAND` entrando com pop, `cta` com `BRAND.follow`, depois `BRAND.link` + seta.

### 4.3 `web/story.js` (cópia do exemplo → reescreva)

Exporte `BRAND = { follow, link, hat, hatColor, ctaBg: [topo, base], ctaPattern: 'zigzag' | null }` (preenchido com a persona do `universo.md`; `hat: null` = sem acessório) e `STORY = { shots, brand: BRAND, build(api), cues, music }`. Tudo é função pura do frame.

- `build({ THREE, LP, A, O, scene, set, world, toScreen })` constrói **todos** os cenários uma vez. `set('nome', [x,0,z])` cria um grupo de cenário (afaste-os 100 m). Guarde referências num objeto `K`.
- Cada plano: `{ a: frameInicial, set: 'cozinha', also: ['outro'], env: 'room', light: {c, span}, cam(f, lf, api), act(f, lf, api), ov(f, lf, api), noCaption, post(g, f, lf, api) }`.
  - A cada frame o motor restaura as transformações base, mostra só o `set` (+ `also`), chama `act`, depois `cam` (então a câmera pode seguir objetos com `world(obj, [x,y,z])`), aplica o ambiente, renderiza, desenha `ov` e a legenda.
  - `cam` devolve `{ pos, tgt, fov, roll }`. Use `push`, `camKeys([{f, pos, tgt, fov, e:'ss'|'out'|'in'|'lin'}...], f)`, `shake(f, f0, amp)`.
  - `ov` devolve uma lista de overlays `{ k: tipo, t: f - inicio, ...}`; com `at: world(obj, local)` o item é posicionado no ponto 3D projetado. Tipos: `label, sfx, bubble, tag, mark, sparkles, confetti, hearts, zzz, speed, ff, rec, banner, progress, badge, sub, arrow, phone, cta, flash, vignette` (parâmetros no topo de cada função em `overlay.js`).
- Ambientes `ENVS`: `day, room, studio, night, space, sunset, neon, cta, sea`.
- `LP` (lowpoly.js):
  - Personagem: `makeKid(parent, {shirt, shorts, skin, hair:'short'|'long'|'bun'|'bald'|'curly', hairColor, scale, hat, glasses, mustache, monocle, bowtie, tie, coat})` → rig com `root, head, armL/R, legL/R...`; `pose(rig, {arms, face, walk, stride, sit, jump, lean, turn, tilt, nod, squash, talk, blink, bob, sway})`.
  - Braços `ARMS`: down, hips, wave, up, cheer, point, hold, shrug, tpose, think, facepalm, fwd, cover (ou `[[x,z],[x,z]]`). Rostos `FACES`: neutral, open, shock, happy, angry, sad, worried, sleep, smug, dizzy.
  - Acessórios: `addHat(rig, 'wizard'|'crown'|'tophat'|'chef'|'cap'|'laurel'|'party')`, `addGlasses`, `beret`.
  - Rosto em qualquer objeto: `addFace(parent, {pos, size})` → `.set(expr, blink, look)`. Já com rosto: `fridge` (porta articulada).
  - Bichos: `makeCow, makePig, makeCat, makeBird, makePenguin, makeOctopus` (`curl(f, amp)`), `fish`.
  - Props: tree, palm, bush, plant, cloud, rock, house, building, table, chair, sofa, bed, tv, wallClock, car, planet, stars, book, mug, door, windowFrame, sign, phone, umbrella. Cenários: `room(parent, pos, {w,d,h,wall,floor,rug,win})`, `ground(parent, pos, {size, color, road})`.
  - Primitivas para o resto: `box, ico, cyl, cone, torus, group, canvasPlane, textSign`. Material sempre `M(cor)` (Lambert flat). Objeto novo = primitivas + `addFace`.
- Timing por palavra: `w('palavra')`, `w('palavra', 2)` (2ª ocorrência), `w(índice)`, `wEnd(...)`, `p(iFrase)`. Hífen some na busca, mas use a grafia do roteiro (`w('guarda-chuva')`). Movimento: `span, ss, eo, popIn, popOut, spring, squashAt, idle, blinkAt, walkPhase`.
- Vida: todo personagem com `idle` + `blinkAt` em todo plano; objetos com rosto reagem (expressão muda na palavra); nada fica estático 4+ frames.

### 4.4 Checagem de imagem (antes do render completo)

`node tools/render.mjs stills/a "10,60,..."` (meio de cada plano + momentos-chave) e `node tools/sheet.mjs stills/a stills/sheet_a.jpg`. Olhe a folha e corrija:

- Enquadramento vertical estreito: meia-largura horizontal = d·tan(hfov/2), hfov = 2·atan(tan(fov/2)·0,5625). A 4 m com fov 40 são ±0,8 m — encene em profundidade.
- Cabeça cortada, câmera dentro de personagem/parede/cerca, objetos de primeiro plano a menos de ~1,5 m tapando a ação, rótulo em cima do rosto (label fica no topo, legenda a 68 % da altura: deixe esse terço livre).
- Pinguins/bichos em escala que engole a cena; rosto de objeto "triste" quando devia estar feliz.

Mande a folha ao usuário com um resumo de uma linha por plano e comece o render.

### 4.5 Som (`audio.mjs` → `mix.mjs`)

- `STORY.cues` (array ou função) = `[{ f, s, g }]` com `s` em: pop, whoosh, toc, ding, magic, boing, bum, crash, thud, slideUp, slideDown, zip, rewind, tick, fanfare, buzz, ping, scratch, squeak, roll, splash, type, step. Um SFX por evento visual (cada label = magic, cada sfx-texto = seu som, pop-ins = pop).
- `STORY.music = { bpm: 112-120, root, prog, melody, fanfareAt: w('parabéns'), stopAt }`: marimba saltitante contínua, sem pausa (como nas referências), fanfarra de metais no Parabéns.
- `node tools/audio.mjs` → `out/music.wav`, `out/sfx.wav`. `node tools/mix.mjs voice.wav` → confira no log: música ≈ -10 dB vs voz, SFX ≤ -6 dB, pico ≤ 0,7x. (`MUSIC_DB=-8` para uma cama mais presente.)
- Imagem travada antes do som: mudou timing, rode `audio.mjs` e `mix.mjs` de novo.

### 4.6 Render + final

- `node tools/render.mjs frames "0-<TOTAL-1>"` em background (`RESUME=1` continua após interrupção).
- `node tools/finish.mjs "Título"`: ganho linear até -14 LUFS + limitador, H.264 CRF 17 + AAC, QA de congelamento/preto, `out/qa_sheet.jpg`. Olhe a folha; trechos congelados ≥ 0,4 s ou frames pretos precisam de correção.
- Entregue o MP4 com SendUserFile e poucas linhas sobre os planos. Ofereça ajustes, a próxima ideia da lista, ou atualizar o `universo.md` com os personagens novos que nasceram neste vídeo. Ofereça também a skill `canal-publicacao` (título, descrição, hashtags e capa prontos para postar).

## Modo lote (chamado pela skill `canal-producao`)

Quando a `canal-producao` conduz, a ideia, o roteiro aprovado, a pasta do projeto (`<lote>/<id>-<slug>`) e a voz já vêm prontos: pule as Etapas 1-3 e a seção da voz (as narrações são geradas em lote pelo `lote.mjs narrar`). Faça a Etapa 4 até a checagem de stills (4.4), incluindo o som da 4.5 (`STORY.cues` e `STORY.music`), mas **não** renderize o vídeo completo nem rode `finish.mjs`. Quando a folha estiver boa, marque `"status": "stills-ok"` no `serie.json`; o render roda em fila pelo `lote.mjs`. A legenda continua obrigatória.

## Arquitetura (para editar o kit)

- `index.html` carrega `main.js` (ES module, importmap `three`) num servidor HTTP local aberto por `render.mjs` via Playwright; `window.ready` após carregar fontes; `window.renderFrame(f)` desenha; o frame sai como JPEG 0,94 do canvas 2D (WebGL + overlay compostos).
- Visual: `MeshLambertMaterial` flat, `PCFSoftShadowMap`, luz hemisférica + sol (sombra 2048, centrada em `light.c`) + fill, `NoToneMapping`, saída sRGB, fundo em gradiente por ambiente.
- Legenda automática: palavra atual de `WORDS` (Poppins Bold 80 px, branca com contorno preto, amarela se `hl`, y = 1320), some 1,5 s após a última palavra. A legenda é obrigatória: nunca use `STORY.captions = false`. `noCaption` só em plano sem narração.
