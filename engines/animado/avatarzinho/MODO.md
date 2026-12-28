# Modo AVATARZINHO

Um mascote desenhado (pixel art ou cartoon) que fala com a voz do canal, pisca, muda de expressão e troca de pose, com título palavra a palavra, cartões e legenda da narração. Montado no HyperFrames (HTML + GSAP) e renderizado neste PC. Sai um short 1080x1920.
Você roda tudo; o usuário só manda a foto ou a descrição, escolhe e aprova.

## Onde fica cada coisa
- `SKILL` = a pasta `engines/animado` do Dark Shark. Os scripts deste modo ficam em `SKILL/avatarzinho/scripts/` (mascote, folha, grade_gpt, imagem, montar, render) e os que valem para todos os modos em `SKILL/comum/` (preparar, chaves, voz, transcrever, vozlocal). Não grave nada dentro dela.
- Pasta de trabalho: `MASCOTE_PASTA` (padrão `~/Documents/Mascote`; num canal, `~/canais/<canal>`). Os scripts entram nela sozinhos, então caminhos como `mascote/...`, `reels/01-...` e `prontos/...` são relativos a ela. Os vídeos prontos ficam em `prontos/`.
- `PY` = Python da skill (o `preparar.py` imprime no fim): Windows `%USERPROFILE%\.video-skills\venv\Scripts\python.exe` · Mac `~/.video-skills/venv/bin/python`.

Regra de ouro: depois de cada etapa que gera imagem ou vídeo, ABRA o arquivo gerado (Read na imagem) e olhe antes de seguir. Os scripts imprimem avisos (erro alto, corpo cortado, boca grande demais): leia e aja.

Se o pedido for direto ("faz um vídeo sobre X") e já existir `mascote/poses/` na pasta de trabalho, vá direto ao passo 5.

Preparar o computador, a voz e as chaves estão no `SKILL.md` principal (passos 2 a 4). Comece aqui pelo passo 3.

## Passo 3 — Criar o mascote (o usuário só manda a foto; você gera tudo)

Padrão APROVADO 13/11: traço do Gemini 3.1 Flash + método do Augusto (cabeça → 8 poses com a cabeça original colada →
5 bocas pequenas → 5 expressões, tudo como edição da mesma cabeça). Os comandos estão no "Passo 3-comandos" abaixo.
Quem desenha as imagens: o **OpenRouter** (traço do Gemini), pelos comandos do "Passo 3-comandos".
Precisa da chave `OPENROUTER_API_KEY`. Se não estiver salva, passo a passo pro usuário:
openrouter.ai → Sign in (Google) → **Credits** (openrouter.ai/settings/credits) → **Add credits**
(US$ 5 já fazem uns 3 avatares) → **Keys** (openrouter.ai/settings/keys) → **Create key** → copiar (começa com `sk-or-`) e colar aqui.
Salve: `PY SKILL/comum/chaves.py salvar OPENROUTER_API_KEY <chave>` (nunca repita a chave no chat).
Avise: cada avatar custa ~US$ 1,30 e a conta precisa ter MAIS de US$ 1 de saldo pra gerar imagem.
Sem pagar nada: o "Passo 3-gemini" (o usuário gera as imagens no site do Gemini e você monta).

Depois do Passo 3, siga pro Passo 4 (voz). O montar.py usa sozinho: piscar de tempos em tempos, piscadinha na chamada final,
surpresa em pergunta, sério em cena vermelha, feliz quando a cena pedir.

## Passo 3-grade — Mascote pelo SITE do ChatGPT, copiando prompts (alternativa manual, ~30 min, só com ChatGPT Plus)

Testado 13/11: o ChatGPT desenha melhor e, quando ele EDITA a própria grade ("mude só a boca de todos"), os 8 bonecos
ganham a boca nova no lugar certo (só 3% a 6% da imagem muda). Por isso aqui nada é colado de outro desenho: zero emenda.
No ChatGPT GRÁTIS só saem umas 3 imagens por dia: esse caminho é pra quem tem Plus (ou pra fazer em vários dias).

0. Pergunte primeiro: "Você assina o ChatGPT Plus?" Sim → siga aqui. Não → Passo 3-gemini (grátis), avisando que fica mais simples.
1. Pergunte (uma coisa por vez): foto (anexar aqui, de frente) e roupa (moletom preto padrão). O estilo aqui é sempre pixel art. OLHE a foto e descreva o cabelo
   em inglês como no Passo 3 do Gemini (`--cabelo`).
2. `PY SKILL/avatarzinho/scripts/grade_gpt.py prompts --cabelo "<cabelo>" --roupa "<roupa em inglês>"` → mostre os prompts EXATAMENTE como saíram
   (cada um num bloco de código), e entregue a `SKILL/avatarzinho/referencias/estilo-pixel.png` pro usuário baixar. Passo a passo pro usuário:
   a) chatgpt.com, modo Chat. PROMPT 1: anexe a FOTO e depois a estilo-pixel.png, cole, envie. Ficou parecido? Se não, peça a
      correção em português na mesma conversa ("o cabelo é mais curto...").
   b) PROMPT 2 (grade com 8 poses) na mesma conversa. Baixe a grade (abra a imagem e clique na seta de baixar).
   c) PROMPTS 3 em diante: para CADA um, anexe a GRADE que você baixou (clique no + e escolha o arquivo), cole e envie; baixe a imagem.
      Os 7 primeiros já bastam (falar, piscar, sorrir, surpresa); os outros (U, M, piscadinha, sério) deixam mais caprichado.
   d) Arraste TODAS as imagens aqui e diga "monta meu avatarzinho". Baixe na ordem dos prompts: é pela ordem que eu sei qual é qual.
3. Copie as imagens pra `<pasta de trabalho>/mascote/entrada/` (só elas) e rode `PY SKILL/avatarzinho/scripts/grade_gpt.py montar --pasta mascote/entrada`.
   Ele mostra qual arquivo virou qual boca/expressão. Se a ordem estiver errada, renomeie pra `base.png`, `boca_C.png`, `boca_O.png`,
   `boca_E.png`, `boca_A.png`, `boca_U.png`, `boca_M.png`, `x_piscar.png`, `x_feliz.png`, `x_surpresa.png`, `x_piscadela.png`,
   `x_serio.png` e rode de novo (com base.png na pasta ele usa os nomes).
4. Abra e OLHE `mascote/grade_final.png` (8 poses) e `mascote/grade_rostos.png` (bocas e expressões). Boneco faltando ou grudado no
   outro na grade → peça pro ChatGPT gerar a grade de novo (PROMPT 2) e refaça as edições a partir dela.
5. Siga pro Passo 4 (voz). O montar.py usa sozinho: piscar de tempos em tempos, piscadinha na chamada final (CTA),
   surpresa em pergunta, sério em cena vermelha, feliz quando a cena pedir.

## Passo 3-gemini — Criar o mascote DE GRAÇA no Gemini (alternativa, ~10 min, R$ 0)
Este é o caminho padrão: o usuário NÃO precisa de chave do Google nem de cartão. Ele gera 7 imagens no Gemini grátis (no pixel art; nos outros estilos são 4) (gemini.google.com, ~20 imagens por dia de graça) e você monta o resto.
Só use o caminho pago (Passo 3-comandos, abaixo) se o usuário JÁ tiver `OPENROUTER_API_KEY` ou `GEMINI_API_KEY` com saldo e preferir.

1. Pergunte, uma coisa por vez:
   - "Seu avatarzinho vai ser feito a partir de uma FOTO sua (recomendado) ou de uma descrição?"
     Se for foto: "Manda aqui a sua foto (clique no + e anexe): de frente, rosto bem iluminado, sem óculos escuros." OLHE a foto e
     anote você mesmo o CABELO em detalhe, se tem barba e se usa óculos (não pergunte o que dá pra ver). No `--cabelo` descreva em inglês
     cor + comprimento + penteado + onde termina (o Gemini tende a soltar e alongar o cabelo comprido; sem isso o boneco sai com cabelo no ombro).
     Ex.: `--cabelo "JET BLACK (pure black, not brown), medium length, combed straight back from the forehead and tucked behind both ears, ears visible, ends at the jaw line, does NOT reach the shoulders"`.
     Cabelo preto/escuro → sempre "JET BLACK (pure black, not brown)" (a luz da foto engana o Gemini). Avise: "No Gemini você vai anexar essa mesma foto no prompt 1."
   - "Estilo: pixel art (videogame, recomendado) ou cartoon?" (existe também `3d`)
   - "Qual roupa? Pode ser qualquer uma: moletom preto (padrão), camisa social azul, jaqueta jeans, jaleco branco, terno com gravata vermelha, uniforme de chef..."
     Traduza pro inglês e passe em `--roupa` (ex.: `plain black hoodie`, `light blue button-up dress shirt`). Moletom e roupas lisas ficam melhor (dobras e sombra).
     Avise se pedir: nome/logo escrito na roupa sai torto (o Gemini erra letra); estampa miúda (xadrez, listra fina) vira chiado no pixel art. Uma cor de destaque simples funciona: `black hoodie with one orange stripe across the chest`.
     Trocar de roupa depois: gere de novo só os prompts das POSES com a roupa nova e rode o `montar` com todas as imagens (cabeça e rostos continuam).
2. Gere os prompts: `PY SKILL/avatarzinho/scripts/folha.py prompts --estilo pixel --roupa "plain black hoodie" --cabelo "<descrição do cabelo como acima>"`
   (descrição em vez de foto: acrescente `--descricao "a Brazilian woman in her thirties, curly brown hair in a bun, round glasses"`).
   Mostre TODOS os prompts no chat (7 no pixel art) EXATAMENTE como o comando imprimiu (copie do `mascote/PROMPTS-GEMINI.txt`, sem resumir, traduzir nem reescrever: cada palavra foi testada), cada um num bloco de código separado (fácil de copiar), com este passo a passo:
   a) Abra **gemini.google.com** (entre com a conta Google; a grátis serve).
   b) Cole o PROMPT 1. Se for foto: antes de enviar, clique no **+** e anexe a MESMA foto que mandou aqui e, no pixel art, DEPOIS a
      imagem de referência `estilo-pixel.png` (uma raposa de exemplo: o Gemini copia o jeito do pixel e a proporção do corpo, não o bicho). Ordem: foto primeiro.
      ENTREGUE a `mascote/estilo-pixel.png` pro usuário baixar ANTES deste passo (do jeito que você entrega arquivo no chat: link de
      download/anexo; no computador dele, diga onde ela está). Sem ela o pixel sai mais borrado e variado.
   c) Quando a imagem aparecer, passe o mouse nela e clique na **seta de baixar**. Se o Gemini mostrar 2 opções, escolha a melhor.
   d) Na MESMA conversa, cole o PROMPT 2 (primeira pose) e, no pixel art, anexe DE NOVO a `estilo-pixel.png` (é ela que dá a proporção do corpo), baixe. Depois os outros, UM DE CADA VEZ, baixando cada imagem. No pixel art cada pose vem numa imagem só (4 poses): fica limpo como o desenho do Gemini; folha com 8 poses pequenas virava defeito na montagem.
   e) Arraste TODAS as imagens aqui no chat (7 no pixel art) e diga "monta meu avatarzinho".
   Tem ChatGPT pago? Os mesmos prompts funcionam lá (no grátis do ChatGPT só sai umas 3 imagens por dia).
3. Quando chegarem as imagens: copie pra `<pasta de trabalho>/mascote/entrada/` e rode
   `PY SKILL/avatarzinho/scripts/folha.py montar mascote/entrada/*` (pixel art: cabeça, 4 poses soltas, 6 bocas, 4 expressões = 7 imagens; outros estilos: cabeça, folha de 8 poses, bocas, expressões = 4; em qualquer ordem: ele descobre qual é qual; as poses soltas seguem a ordem em que foram baixadas). As poses soltas ficam EXATAMENTE como o Gemini desenhou; só a boca e os olhos são colados por cima pra falar e piscar.
   Dicas pro usuário (fale antes de ele ir pro Gemini):
   - O Gemini grátis tem limite de imagens por dia (cerca de 10 a 15; aparece "Limite atingido · É redefinido em HH:MM"). O avatarzinho usa só 4, então NÃO fique testando outras coisas antes. Bateu o limite? Volte no horário que ele mostra e continue na mesma conversa.
   - Saiu algum detalhe errado (óculos que a pessoa não usa, cabelo de outra cor, roupa diferente)? Peça a correção NA MESMA conversa, em português: "Ficou ótimo, mas eu não uso óculos. Tire os óculos e mantenha todo o resto exatamente igual." e baixe a versão corrigida.
4. Abra e OLHE `mascote/grade_final.png` (as poses, fundo vermelho de propósito) e `mascote/grade_rostos.png` (6 bocas + piscar, surpresa, feliz, sério). Mostre pro usuário.
   Cabeça ruim (cortada, de lado, cabelo errado) → refaça só o prompt 1 no Gemini e rode o `montar` de novo. Folha com cabeça a mais/a menos → peça pro Gemini "gere de novo a folha, exatamente 6 cabeças" (ou 4 cabeças nas expressões). Pose solta ruim (mão cortada, corpo diferente) → peça pro Gemini refazer só aquela pose.
5. Siga pro Passo 4 (voz).

## Passo 3-comandos — Os comandos do mascote (OpenRouter ou Google AI Studio; ~15 min)
Pergunte: "Seu mascote vem de quê? (a) uma foto sua, logo ou desenho que você já tem, (b) uma descrição".
Pergunte também o estilo (pixel art 16-bit ou cartoon, como o mascote do Filipe em `mascote_exemplo.tar`) e a roupa/corpo.
Para testar, rode `node scripts/recursos.mjs mascote` na raiz do repositório e use o caminho impresso para extrair o exemplo em uma pasta de trabalho nova. Renomeie `mascote_exemplo` para `mascote` e siga para o passo 4. A voz vem do Voice Studio. O mascote de Filipe é só para teste. Nunca publique um vídeo com ele nem substitua um mascote existente.

1. Cabeça base (2 opções):
   - foto/logo: usuário manda a imagem no chat ou diz onde ela está; você copia pra `<pasta de trabalho>/mascote/entrada.png` e roda
     `PY SKILL/avatarzinho/scripts/mascote.py base --de mascote/entrada.png --descricao "<o que é, em inglês>"`
   - descrição: `PY SKILL/avatarzinho/scripts/mascote.py base --descricao "a friendly cartoon capybara with round ears, brown fur, wearing a mustard yellow beanie"`
   - `--estilo "..."` troca o estilo (padrão pixel art). Escreva descrição/estilo em INGLÊS (o modelo obedece melhor).
   Abra `mascote/base_opcoes.png`, mostre pro usuário, ele escolhe → `PY SKILL/avatarzinho/scripts/mascote.py usar-base mascote/base_opcaoN.png`.
   Cabeça boa: de frente, boca pequena e visível, os dois olhos, nada cortado. Ruim? Gere de novo.
2. Gestos (técnica "completar pra baixo": a cabeça fica no topo de uma tela 2048, o modelo desenha o corpo, e a cabeça ORIGINAL é colada de volta por cima — assim ela fica idêntica em todos):
   - `PY SKILL/avatarzinho/scripts/mascote.py gestos --so 1 --corpo "brown fur body wearing a plain dark green hoodie"` → abra `mascote/gestos/p1.png`.
     O gesto 1 vira a referência de corpo e roupa dos outros. Só siga se ele estiver bom.
   - `PY SKILL/avatarzinho/scripts/mascote.py gestos --so 2,3,4,5,6,7,8` → abra `mascote/grade_gestos.png`.
   - Refaça (`--so N`) o gesto com: corpo cortado na lateral, mão cobrindo o rosto, roupa diferente, braço/mão deformado, "erro alto" no aviso. Gesto que não presta e não sai bom em 2 tentativas: tire da lista colocando o número em `"descartadas": ["N"]` no `mascote/mascote.json`.
3. Bocas (5 formas do Augusto, editadas na própria cabeça): `PY SKILL/avatarzinho/scripts/mascote.py bocas` → abra `mascote/grade_bocas.png` (zoom).
   Leia `SKILL/avatarzinho/referencias/cartilha_lipsync.md`. Boca de conversa é PEQUENA: abre 1 a 3 pixels e mantém a largura, sem dente e sem língua.
   M fechada, U fresta, E fresta no sorriso, C um pouco aberta, O bolinha. Nada de boca escancarada (parece grito/dentuço).
   Refaça (`--so C` etc.): a que não mudou nada (aviso "nada mudou" ou poucos pixels), a que virou retângulo/caixa preta, a que ficou
   grande demais, ou se o aviso disser que mexeu fora da boca (ex.: redesenhou a barba).
3b. Expressões (olhos e sobrancelhas): `PY SKILL/avatarzinho/scripts/mascote.py expressoes` → abra `mascote/grade_expressoes.png`.
   Só os olhos/sobrancelhas podem mudar; se o rosto todo mudou ou não mudou nada, refaça (`--so feliz`).
   Piscar, piscadinha, surpresa, feliz e sério. Erro 502/503 do provedor é instabilidade: rode de novo só a que faltou.
4. Poses finais: `PY SKILL/avatarzinho/scripts/mascote.py montar` → abra `mascote/grade_final.png` (fundo vermelho de propósito: se aparecer retângulo/borda creme em volta do boneco, algo errou) e `mascote/grade_bocas_aplicadas.png`.

## Passo 4 — Voz do mascote (~2 min)
A voz sai do **Voice Studio** deste PC (skill `voz`). Num canal, use a voz do `canal.md` e pule este passo.
1. Mascote personagem (bicho, objeto, logo) pede uma voz própria: o usuário cria no app Voice Studio (voz por descrição ou clone de um áudio dele, com autorização de quem fala) ou escolhe uma pronta.
2. `PY SKILL/comum/voz.py listar` → mostre as vozes e perfis, ele escolhe → `PY SKILL/comum/voz.py usar <id>` (grava `"voice_id"` no `mascote/mascote.json`).
3. Ritmo de short: `"velocidade": 1.05` a `1.15` no `mascote.json` (velocidade do próprio Voice Studio; a voz nunca é acelerada depois). Estilo: `"Estilo da voz"` do `canal.md` ou `--estilo "..."` no `falar`.
   O que deixa a voz natural é o ROTEIRO: escreva como CONVERSA, em primeira pessoa, frases inteiras ligadas
   ("Eu mandei uma única foto minha e virei esse boneco aqui. Sem desenhista, sem programa, sem editar nada, eu só conversei com a IA.").
   NUNCA frase picada de 2 ou 3 palavras com ponto ("Uma foto. E eu virei esse boneco.") nem "?!": vira locutor robótico com pausas.

## Passo 5 — Roteiro (o usuário aprova)
Crie a pasta do reel: `reels/01-<tema-curto>/`.
De onde vem o assunto:
- a pauta do canal (`pauta.md`, skill `canal-pesquisa`) ou o tema que o usuário der.
- um vídeo de referência (link ou arquivo) → passo 5 do `SKILL.md`: transcreva com `PY SKILL/comum/transcrever.py referencias/ref.mp4`
  (Whisper local) e use só o gancho, o ritmo e a estrutura; o texto é original, sobre o assunto do usuário.
Regras de texto (cada uma veio de um reel reprovado):
- **1ª frase direto no objeto, com número.** Nada de "oi", "eu sou o X", "hoje vou te mostrar".
- 20-45 s falados = 55-120 palavras (~2,8 palavras/s). Conte.
- "Você", direto e provocador: fala da dor do público (travar pra gravar, não ter tempo), sem tom de professor. Frases curtas.
- Personalidade nos apartes: piada do próprio mascote, um fato real de bastidor. Sem tags entre colchetes (o Voice Studio leria em voz alta).
- Proibido: "muda o jogo", "dá o poder", "não é X, é Y", "revolucionário", "incrível", travessão.
- Promessa forte e específica; todo número tem que ser verdade.
- Fecha com o CTA de 1 frase do canal (`canal.md`; ex.: "Se inscreve que amanhã tem a parte dois").
- Palavra estrangeira: grafia FONÉTICA só no texto falado ("Clód Code", "Éleven Labs", "Chat gepetê"); na tela, grafia real. Sigla nunca letra por letra separada ("Chat Gê Pê Tê" sai picado e com pausas).
Grave em `reels/01-.../roteiro.txt` (só o texto falado, com a grafia falada: sem `*`, `#` ou `[tags]`, números por extenso). Mostre ao usuário e só siga com o ok dele.

## Passo 6 — Narração
`PY SKILL/comum/voz.py falar reels/01-...` → gera no Voice Studio e grava `assets/voz.mp3`, `work/voz.wav`, `work/words.json` (cada palavra com tempo, tirado do áudio pelo Whisper local), `work/align.json` (cada letra, pra boca) e `work/voz.raw`.
Confira o que saiu: `PY SKILL/comum/transcrever.py reels/01-.../work/voz.wav --roteiro reels/01-.../roteiro.txt`. Nome errado ou palavra do CTA ouvida diferente → ajuste a grafia no roteiro e gere de novo. Mais de 50 s → corte o roteiro. Voice Studio fechado (código 4) → abra o app e rode de novo.

## Passo 7 — Cenas e montagem (HyperFrames)
Escreva `reels/01-.../cenas.json` (modelo completo e testado: `SKILL/avatarzinho/exemplo/reel/cenas.json`; formato documentado no topo de `SKILL/avatarzinho/scripts/montar.py`):
- 1 cena a cada 1-4 s de fala; `"em"` = palavra falada onde a cena começa (como está em `work/words.json`).
- `"titulo"`: 2-5 palavras, `|` quebra linha, `*palavra*` = destaque colorido em serifa itálica. Cada palavra entra quando é falada.
- `"poses"`: 1-3 números das poses (ver `mascote/grade_final.png`); o script completa pra trocar a cada ~1,6 s e nunca deixa o boneco cortado na lateral.
- `"fundo": "vermelho"` em 1 ou 2 cenas de clímax/alerta (no máximo).
- `"expressao"`: `surpresa`, `feliz` ou `serio` na cena (dura ~1,8 s). Sem o campo: vermelho = sério (provoca), pergunta = surpresa, CTA = feliz. Surpresa só em espanto de verdade: com a boca falando, olho arregalado vira cara de susto. Ele pisca sozinho a cada 3-4 s e dá um pulinho nas palavras mais fortes.
- `"card"`: `numero` (embaralha e trava), `janela` (app/terminal digitando), `lista` (itens com ✓ entrando na fala), `chat` (conversa de WhatsApp), `chip`, `inscrever` (CTA do canal: linha do canal com o botão "Inscrever-se" que vira "Inscrito" na palavra `"em"`; `{"tipo": "inscrever", "canal": "Nome do Canal", "sub": "vídeo novo toda semana", "em": "inscreve"}`; sem `"canal"`, usa o `"canal"` do `mascote.json`), `imagem` (arquivo em `assets/`), `fluxo` (etapas ligadas por setas: `{"tipo": "fluxo", "titulo": "DESENHO DO PROJETO", "etapas": ["ENTRADA", "SISTEMA", "SAÍDA"]}`, de 2 a 5 etapas, opcional `"em": [palavra de cada etapa]`), `html` (livre). Etapas com setas (A → B → C) SEMPRE com `fluxo`: nunca desenhe seta à mão dentro de `html` (seta com coordenada fixa sai torta, curva ou em cima da caixa). Card com no máximo ~470 px de altura (senão encosta no boneco).
- `"fonetica": {"Claude": "Clód"}` liga a palavra da tela com a grafia falada.
- `"header"`: `"// 01 — tema"` + contador opcional (rótulo honesto + valor que embaralha).
- **Legenda da narração:** sai sempre, em grupos curtos sobre o corpo do boneco, com a palavra falada acesa (a grafia da tela vem do `"fonetica"`). `"legenda": {"y": 1480, "max": 22}` muda a altura e o tamanho do grupo; nunca desligue. Confira na prévia que ela não tampa o rosto nem um cartão.
Rode `PY SKILL/avatarzinho/scripts/montar.py reels/01-...`. "não achei a palavra" = confira a grafia em `work/words.json`.

## Passo 8 — Conferir antes do render
`PY SKILL/avatarzinho/scripts/render.py previa reels/01-...` → abra `reels/01-.../conferir/previa/contact-sheet.jpg` (e frames soltos se precisar). Olhe:
título inteiro e sem erro de português, cartão legível e sem encostar no boné/cabeça, legenda legível e sem tampar o rosto, nada cortado, boneco presente em todo quadro.
Corrigiu o cenas.json → `montar.py` de novo → `previa` de novo.

## Passo 9 — Render final
`PY SKILL/avatarzinho/scripts/render.py final reels/01-...` (≈ 1 min por 15 s de vídeo num notebook comum) → `prontos/01-....mp4` (1080x1920, 30 fps, H.264 + AAC, pronto para o YouTube Shorts).
Ele também gera `conferir/contato_2fps.jpg` e `conferir/boca_1..3.jpg`: ABRA e confira boca fechando em M/B/P e sem escancarar, olho certo, nada cortado, áudio presente (a linha "arquivo:" mostra).
Abra o vídeo pro usuário: Windows `start prontos\01-....mp4` · Mac `open prontos/01-....mp4`.
Música: não coloque. O usuário escolhe a música em alta no próprio app na hora de postar.

## Pegadinhas conhecidas
- HyperFrames: estado inicial vai em `gsap.set` (o `tl.set` no tempo 0 não aparece); `fromTo` repetido no mesmo alvo precisa `immediateRender:false`. O `montar.py` já faz.
- Sempre `hyperframes@0.8.217` (versão fixa). Não atualize no meio do curso.
- Imagem vem com outra cor de fundo → os scripts normalizam pra cor do `mascote.json` (`"fundo"`); não remova isso (aparece retângulo em volta do boneco).
- Boca escolhida pela letra E pelo volume real do som (`montar.py`). "Parece dessincronizado" quase sempre é boca grande demais, não tempo errado.
- Windows: se `npx`/`node`/`py` não for achado depois de instalar, feche o app Claude inteiro e abra de novo (o Desktop só relê o PATH ao abrir). Antivírus pode segurar o download do Chrome do HyperFrames: rode o preparar de novo.
- O HyperFrames manda dados de uso anônimos: `npx --yes hyperframes@0.8.217 telemetry disable` desliga.
- Erro 401/403 na imagem = chave errada ou sem saldo. Voice Studio fechado = código 4 no `voz.py falar`.


| Item | Custo |
|---|---|
| Mascote completo (3 cabeças + 8 gestos 2K + 5 bocas + refações; no teste foram 24 imagens) | ~US$ 1 (≈ R$ 6), uma vez só |
| Narração de 1 reel (multilingual_v2, ~600 caracteres, 1-2 tentativas) | dentro do Starter (US$ 6/mês), ≈ R$ 1 por reel |
| Voice Design | dentro do Starter |
| Render HyperFrames | grátis, no seu computador |

## Custos de referência
| Item | Custo |
|---|---|
| Mascote completo pelo OpenRouter (3 cabeças + 8 gestos 2K + 5 bocas + refações; no teste foram 24 imagens) | ~US$ 1,30, uma vez só |
| Mascote pelo site do Gemini (passo 3-gemini) | grátis |
| Narração (Voice Studio) e Whisper | grátis, neste PC |
| Render HyperFrames | grátis, neste PC |
