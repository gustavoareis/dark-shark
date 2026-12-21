---
name: voz
description: Gera narrações, locuções e áudios falados no Voice Studio (voicestudio.sh), o app de voz local que roda neste PC, pela API local dele, e deixa o áudio pronto (voice.wav). Use sempre que o usuário pedir voz, voiceover, narração, locução, áudio falado ou TTS.
---

# voz (Voice Studio)

> **Perguntas ao usuário:** onde esta skill diz AskUserQuestion, use a ferramenta de perguntas com opções do seu agente (AskUserQuestion no Claude Code). Se não houver uma (Codex, por exemplo), pergunte em texto com as opções numeradas, a recomendada primeiro, e espere a resposta.

A narração é gerada **só no Voice Studio** (https://voicestudio.sh), o app gratuito de voz que roda **neste PC**, o mesmo onde os vídeos são montados. O Claude gera o áudio sozinho pela **API local** do app (`http://localhost:3900`, compatível com o `/v1/audio/speech` da OpenAI), sem precisar do usuário.

Regras fixas:
- Nunca gere voz de outro jeito: nada de API de TTS na nuvem (Gemini, ElevenLabs, OpenAI…), nada de TTS do sistema, nada de outro script de síntese. Só o Voice Studio deste PC.
- A **voz é escolha do usuário**. Na primeira vez, liste as vozes (`voz.mjs vozes`), mostre e pergunte qual usar; grave no `canal.md` (`- Voz (Voice Studio): <id>` e, se quiser, `- Estilo da voz: <instrução>` e `- Engine da voz: <engine>`). Depois disso, use sempre a do `canal.md` sem perguntar de novo.
- Nunca mude a voz depois de gerada (sem filtro, sem mudar velocidade ou tom). Para ajustar o ritmo, gere de novo com outro `--estilo` ou `--velocidade`.
- Não use computer use (cliques na tela) para o Voice Studio: a API faz o mesmo sem pedir aprovação a cada sessão e sem depender da tela. Só se a API não funcionar, explique o problema ao usuário.

## Ferramenta (`tools/voz.mjs`)

Ache a pasta desta skill (a que contém este `SKILL.md`). Precisa de Node 18+, ffmpeg/ffprobe e do **app Voice Studio aberto** (a API só existe com ele aberto).

- `node <skill>/tools/voz.mjs saude`: confere se o Voice Studio está respondendo.
- `node <skill>/tools/voz.mjs vozes`: lista as vozes e os perfis (clonados/criados) com os ids.
- `node <skill>/tools/voz.mjs gerar <texto.txt> <saida.wav> --voz <id> [--idioma pt] [--estilo "<instrução>"] [--modelo <engine>] [--velocidade 1]`: gera a narração. Texto longo é dividido no fim de frases (a API aceita até 4.096 caracteres por pedido) e as partes são juntadas em ordem. Depois, o Whisper local (skill `video-animado`) acha o fim de cada frase e abre o silêncio até a pausa: `--pausa` (padrão 0,35 s) depois do ponto, +0,1 s no fim da linha, o dobro entre parágrafos; só entra silêncio, a voz não muda. Sem isso o Voice Studio emenda uma frase na outra (reclamação do usuário em 20/12/2026). `--pausa 0` desliga. O canal pode fixar a pausa com `- Pausa entre frases: 0.35` no `canal.md` (o `lote.mjs narrar` passa adiante).
- `node <skill>/tools/voz.mjs pausas <voz.wav> <texto.txt> [<saida.wav>] [--pausa 0.35]`: abre as pausas numa voz que já existe, sem gerar de novo. Compara a duração com a estimativa (~2,8 palavras/s) e avisa se passou de 20 %.

A skill `video-animado` usa este `voz.mjs` para todas as falas dos seus 4 modos (uma chamada por fala) e tira o tempo de cada palavra pelo Whisper local.

Endereço diferente (porta mudada no app, `OMNIVOICE_PORT`): defina `VOICESTUDIO_URL`. Código de saída 4 = Voice Studio fechado: tente abrir o app (procure o atalho "Voice Studio" no Menu Iniciar ou o executável em `%LOCALAPPDATA%\Programs`) e, se não conseguir, peça ao usuário para abrir.

## 1. Preparar o texto

Salve o texto falado em `narracao.txt` (na pasta do projeto, ou em `work/narracao.txt` nas skills de vídeo):
- Só o que vai ser falado: sem títulos, rubricas, `#`, `*asteriscos*`, emojis ou marcações.
- Números, datas, siglas e símbolos por extenso ("dois mil e vinte e seis", não "2026"; "por cento", não "%").
- Sem tags como `<laugh>` ou `[pausa]`: o Voice Studio pode lê-las em voz alta. A pontuação cria as pausas (vírgula = curta, ponto = média, parágrafo = longa); a pausa do ponto e da quebra de linha é garantida pelo `voz.mjs`, então uma frase por linha na narração.
- Não mude palavras de um roteiro já aprovado: as skills de vídeo alinham o roteiro à voz.
- **Grafia falada** (regra que veio de narrações reprovadas): palavra estrangeira escrita como se lê ("Clód" para Claude, "Chat gepetê", "Gúgol"); sigla nunca letra por letra separada ("Chat Gê Pê Tê" sai picado, com pausas). A grafia real fica só na tela: as skills de vídeo têm um campo para isso (`fonetica`, `fala`, `falado`, `legenda`).
- **Escreva como conversa:** frases inteiras ligadas. Frase picada de 2 ou 3 palavras com ponto ("Uma foto. E pronto.") e "?!" viram locutor robótico com pausas.
- **Palavra de destaque em minúsculas** no texto falado (a do CTA, por exemplo): maiúscula sem acento é lida errado ("MISSAO" saiu "missal"); maiúsculas só na tela.

## 2. Gerar

1. `voz.mjs saude`. Se o app estiver fechado, veja acima.
2. Voz: a do `canal.md`. Se não houver, `voz.mjs vozes`, mostre a lista e pergunte (AskUserQuestion com 3-4 opções que combinam com o tom, mais "outra"). Grave a escolha no `canal.md`. Fora de um canal, pergunte uma vez na conversa.
3. Estilo: se o `canal.md` tem `Estilo da voz`, use; senão, escreva uma instrução curta que combine com o roteiro (ex.: `narrador firme e caloroso, ritmo animado`). Nem toda engine usa o estilo: tudo bem.
4. `voz.mjs gerar work/narracao.txt voice.wav --voz <id> --estilo "<estilo>"` na pasta do projeto.

## 3. Conferir

- Leia a saída do `gerar`: duração e o aviso de 20 %. Se a voz ficou muito mais longa ou mais curta que a estimativa, gere de novo com `--velocidade` (0,9-1,15) ou outro estilo; se ainda assim não couber, sugira enxugar o roteiro.
- **Pronúncia (Whisper local):** com a skill `video-animado` preparada (Python com o Whisper em `~/.video-skills`), confira se a voz leu o que estava escrito: `<PY> <video-animado>/comum/vozlocal.py conferir voice.wav work/narracao.txt` (`<PY>` = `%USERPROFILE%\.video-skills\venv\Scripts\python.exe`). Nome, sigla ou palavra do CTA trocada: ajuste a grafia falada e gere de novo. Número por extenso que volta em algarismo é normal.
- Diga em uma linha o arquivo final, a voz e a duração. Não mande o áudio a menos que o usuário peça.

## Áudio enviado pelo usuário

Se o usuário preferir gravar ou mandar um áudio pronto: confira com `ffprobe`, deixe como `voice.wav` (WAV: copie; outro formato: `ffmpeg -y -i "<arquivo>" voice.wav`; várias partes: `ffmpeg -f concat`), sem mudar a voz, e compare a duração com a estimativa como acima.
