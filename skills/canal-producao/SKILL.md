---
name: canal-producao
description: Produz vários vídeos de uma vez para um canal dark do YouTube (por exemplo, uma semana de Shorts; também vídeo longo 16:9) - escolhe as ideias da pauta, escreve todos os roteiros, gera as narrações no Voice Studio deste PC, monta os vídeos com as skills de vídeo (video-cartoon, video-low-poly, video-animado), renderiza a fila, prepara título, descrição e capa de cada um (skill canal-publicacao), monta o calendário pelos horários do canal, sobe e agenda tudo no YouTube e limpa o disco depois de postar. Também produz um vídeo só de um lote (modo vídeo a vídeo, usado pelo botão Produzir do Dark Shark), retoma um lote parado e mantém o histórico do canal (todo vídeo feito, com links, views e os MP4 finais numa pasta só). Use quando o usuário pedir vários vídeos, um lote, uma semana/mês de conteúdo, produção em série, calendário de postagem, "continuar o lote", histórico de vídeos, subir/agendar no YouTube, limpar espaço ou marcar um vídeo como postado.
---

# Produção em série: pauta → N vídeos agendados no YouTube

Orquestra as outras skills; não substitui nenhuma. O trabalho criativo de cada vídeo (roteiro, plano, `story.js`, som) segue **exatamente** as regras da skill de vídeo daquele formato; leia o `SKILL.md` dela antes de começar. O que esta skill muda é a **ordem**: o usuário interage duas vezes (aprova os roteiros e clica em Subir); voz, cenas, render, publicação e calendário rodam sem ele.

## Regras

- Tudo das skills de vídeo vale aqui: ideias originais, legenda sempre, nunca alterar a voz, a voz só vem do Voice Studio deste PC (skill `voz`).
- Subir vídeo é publicar: só envie o que o usuário aprovou (roteiros no passo 2, títulos e capas no passo 7, ou o clique em Subir no app).
- **Variedade de verdade** dentro do lote: temas diferentes, ganchos com moldes diferentes, cenários diferentes. Canal que posta o mesmo vídeo com troca de palavra cai em "conteúdo repetitivo" e perde monetização.
- O estado vive em disco (`serie.json`, `status.md`): atualize a cada etapa para poder retomar.
- Mantenha o usuário informado com a lista de tarefas (uma linha por etapa, não por vídeo).

## Estrutura

Na pasta do canal (padrão `~/canais/<canal>/`, com `canal.md` e `pauta.md`; convenção da skill `canal-pesquisa`):

```
historico.md / .json    todos os vídeos do canal, de todos os lotes (gerado pelo lote.mjs; não edite à mão)
videos/                 só os finais: <lote>_<id>-<slug>.mp4 + .jpg (capa principal)
lotes/<AAAA-MM-DD>/
  serie.json            manifesto do lote (fonte da verdade)
  status.md             tabela gerada por lote.mjs status
  pendencias.md         dúvidas que o Claude deixou quando rodou sozinho pelo app
  calendario.md         datas e horários de postagem
  audios/               01.wav, 02.wav… gerados pelo lote.mjs narrar
  lote.log              log de narração, render, QA e envio
  01-<slug>/            projeto do vídeo 01: work/script.txt (roteiro), kit de vídeo, out/ (MP4), publicacao/
  02-<slug>/ …
```

**O roteiro de cada vídeo fica sempre em `<id>-<slug>/work/script.txt`**, em todos os formatos: é de lá que o app mostra, edita e aprova. Linhas que começam com `#` são comentário (não são faladas).

`serie.json`:

```json
{
  "canal": "Nome do canal",
  "criado": "2026-12-14",
  "videos": [
    { "id": "01", "slug": "geladeira-francesa", "skill": "video-low-poly", "titulo": "A geladeira que fala francês", "pauta": 3, "molde": "erro-comum", "roteiroAprovado": true, "status": "roteiro" }
  ]
}
```

**`molde`** = o tipo do gancho (1ª frase falada): `pergunta`, `numero` (número exato), `e-se`, `erro-comum` (a maioria erra), `segredo` (ninguém te conta), `contraste` (parece X, mas é Y), `historia` (história real), `afirmacao` (fato absurdo). Lista e exemplos em `core/producao/moldes.mjs`. O relatório da semana (skill `canal-painel`) compara os moldes pela retenção. Sem o campo, o molde é adivinhado pela frase.

**`roteiroAprovado`**: `true` quando o usuário aprovou o texto (na conversa ou no app). Só vídeos aprovados seguem para a narração.

**Escolha de estilo da Central.** Quando o pedido indicar `estiloLemo`, mantenha esse campo em cada vídeo do `serie.json` com `"skill":"video-animado"` e `"modo":"estilos"`. Use o identificador recebido ou `auto` até o painel resolver a escolha pelo tema. Os guias de produção ficam em `engines/animado/<modo>/MODO.md`. Na etapa de montagem, siga o estilo escolhido, grave os comandos de renderização e preserve o roteiro aprovado.

**Vídeos da skill `video-animado`** (desenhado, estilos de cinema, 3D, avatarzinho; inclusive vídeo longo 16:9): `"skill": "video-animado"`, `"modo": "desenhado|estilos|3d|avatarzinho"` e `"projeto"` = a pasta do projeto do modo (relativa ao lote ou absoluta; com `MASCOTE_PASTA` = pasta do canal ela fica em `desenhados/`, `estilos/`, `3d/` ou `reels/` do canal). O `narrar` e o `render` do lote chamam os scripts do próprio modo e copiam o final para `<id>-<slug>/out/<id>-<slug>.mp4`; daí em diante QA, publicação, calendário, envio e histórico são iguais. Opcionais: `"voz"` e `"estiloVoz"` (senão os do `canal.md`), `"formatos": "9:16,16:9"` (desenhado em mais de um formato). **Estilos de cinema** não têm um comando de render fixo: grave `"render": ["<comando 1>", "<comando 2>"]` (os do `estilos/MODO.md`, passo 4, rodados na pasta do projeto) e `"final": "<mp4, relativo ao projeto>"`; o mesmo par serve para qualquer modo fora do padrão.

```json
{ "id": "04", "slug": "porque-o-ceu-e-azul", "skill": "video-animado", "modo": "desenhado", "projeto": "../../desenhados/04-ceu-azul", "roteiroAprovado": true, "status": "stills-ok" }
```

O `status` é recalculado pelo disco: `ideia → roteiro → aguardando-voz → voz-ok → timing-ok → stills-ok → renderizando → frames-ok → pronto → publicacao-ok → agendado → postado` (`erro` se o render falhar; `enviado-privado` se subiu sem agendamento). Você marca à mão só `stills-ok` (as cenas estão aprovadas para o render).

## Ferramenta (`tools/lote.mjs`)

Ache a pasta desta skill (a pasta deste `SKILL.md`: `~/.claude/skills/canal-producao` no Claude Code, `~/.agents/skills/canal-producao` no Codex). Os comandos recebem o `serie.json` ou a pasta do lote:

- `status <lote>`: recalcula o estado de cada vídeo pelos arquivos (voz real vs estimada, frames, MP4, QA, agendamento) e grava `status.md`.
- `narrar <lote> [--ids 01,02] [--voz <id>] [--estilo "..."]`: gera a voz de cada vídeo que tem `work/narracao.txt` e ainda não tem voz, no Voice Studio deste PC (`voz/tools/voz.mjs`), em `audios/<id>.wav`, e já põe o `voice.wav` em cada projeto. Vídeos `video-animado`: chama o script de voz do modo. A voz vem do `canal.md` (`- Voz (Voice Studio): <id>`, `- Estilo da voz: ...`). `--ids` refaz. **Código 4 = Voice Studio fechado.**
- `vozes <lote> <pasta>`: usa áudios que o usuário mandou (`01.wav`, `01-parte2.wav`… ou com o slug no nome) como `voice.wav` de cada projeto, sem mexer na voz.
- `timing <lote> [--ids]`: roda o `tools/timing.mjs` de cada projeto (com o Whisper local, as palavras saem no tempo exato da voz).
- `render <lote> [--ids]`: fila sequencial dos vídeos `stills-ok` (ou dos `--ids`): frames (`RESUME=1`, continua se cair) → `audio.mjs` → `mix.mjs` → `finish.mjs`; vídeos `video-animado` pelos scripts do modo. Cada final passa pelo `qa`. Demora: rode com `run_in_background`.
- `qa <lote> [--ids]`: confere o MP4 final (`out/qa.json` e coluna QA). **Falha** (trava o envio): sem áudio, tela preta ≥ 0,5 s no meio, resolução fora de 1080x1920 / 1920x1080 / 1280x720, Short com mais de 3 min. **Aviso**: imagem parada ≥ 4 s, silêncio ≥ 2 s, volume longe de −14 LUFS, pico acima de −0,5 dBTP.
- `calendario <lote> [--prontos] [--inicio AAAA-MM-DD] [--yt 18:00] [--por-dia 1] [--pular sab,dom] [--fuso -03:00 | America/Sao_Paulo]`: dá data e hora a cada vídeo ainda não enviado e grava em `serie.json`, no `publicacao.json` e em `calendario.md`. **Sem opções**, usa o `canal.md` (`- Horários: 18:00` ou `12:00, 18:00`; `- Frequência: 2 por dia`; `- Fuso: America/Sao_Paulo`, padrão `-03:00`) e começa no dia seguinte ao último vídeo já agendado do canal (nunca antes de amanhã). `--prontos`: só os vídeos prontos (MP4 + publicação) ainda sem data futura. O que já subiu mantém a data do YouTube. Nunca põe dois vídeos no mesmo dia e hora: com mais vídeos por dia do que horários, avisa e usa um vídeo por horário. O fuso aceita um offset fixo (`-03:00`, `UTC+5:30`) ou um nome (`Europe/Lisbon`), que acompanha o horário de verão na data de cada vídeo.
- `enviar <lote> [--ids] [--forcar]`: sobe no YouTube cada vídeo em `publicacao-ok` com QA ok, **agendado** para a data do calendário (`canal-publicacao/tools/youtube.mjs enviar`; precisa do login do canal). Vídeo sem data, ou com a data já passada, ganha o próximo horário livre do canal antes de subir. Registra o link no `serie.json` e no histórico. Rodar de novo é seguro: o que já subiu não sobe de novo, e os comentários que esperavam o vídeo ir ao ar são publicados. Para no primeiro erro de login, cota ou limite. `--forcar` só depois de conferir o vídeo com QA falho e o usuário aceitar.
- `postado <lote> <id> --yt <url> [--data AAAA-MM-DD]`: registra um vídeo que o usuário subiu à mão pelo YouTube Studio. Sem `--yt` o comando recusa: só marque depois que o usuário mandar o link (um vídeo sem link nunca aparece como agendado ou no ar).
- `limpar <lote | pastaDoCanal> [--apagar] [--incluir-agendados]`: libera disco dos vídeos **já no ar** cujo MP4 está guardado (mesmo tamanho) em `<canal>/videos/`: apaga `frames/`, `stills/`, `node_modules/` e áudios intermediários. Mantém roteiro, voz, `story.js`, `publicacao/` e o MP4. Sem `--apagar` só mostra quanto libera.
- `historico <pastaDoCanal>`: refaz o histórico a partir de todos os lotes (primeira vez, depois de mover lotes, ou para atualizar as views no `historico.md`).

Todo comando também atualiza `<canal>/historico.json` e `historico.md` (um registro por vídeo: lote, título, formato, molde, status, data, link, views) e copia o MP4 final e a capa para `<canal>/videos/`. As pastas dos lotes são de produção (pesadas) e podem ser limpas depois de postar sem perder o histórico. Correções vão no `serie.json`, nunca no `historico.md`.

## Fluxo completo (na conversa)

### 0. Retomar ou começar
Se o usuário pediu para continuar um lote, ache o `serie.json` mais recente em `lotes/`, rode `status` e siga da etapa em que os vídeos estão. Senão, comece na 1.

### 1. Planejar o lote
Leia `canal.md` e `pauta.md` (se não existirem, ofereça rodar a `canal-pesquisa` primeiro; sem pesquisa, use as 10 ideias da skill do formato). Pergunte só o que faltar: **quantos vídeos** (padrão: uma semana na frequência do `canal.md`).

**Relatório da semana:** se existe `pesquisa/*-semana.md` (skill `canal-painel`), leia o mais recente e siga "Para o próximo lote": repita os moldes que seguram, evite o que perde gente, ponha 1 ou 2 vídeos num molde sem dados e prefira o formato que o algoritmo mais empurrou. Se o relatório tem mais de 10 dias e o canal tem vídeos no ar, rode antes `node <canal-painel>/tools/semana.mjs <canal>`. Pendências dele (QA falhando, lote parado) você menciona em uma linha.

Escolha as ideias (prioridade alta primeiro, variando tema e formato), crie `lotes/<hoje>/serie.json` e marque essas ideias na `pauta.md` como "em produção (lote <data>)".

### 2. Roteiros (uma aprovação)
Escreva todos os roteiros seguindo a Etapa 3 da skill de cada formato e grave cada um em `<id>-<slug>/work/script.txt`. Escolha o **molde do gancho** de cada um e grave em `"molde"`. Variedade: no máximo 2 vídeos com o mesmo molde a cada 7 (até 3 se o relatório mostra um molde muito acima), e a 1ª frase precisa mesmo ser daquele tipo. Mostre tudo numa resposta: para cada vídeo, título, molde, roteiro num bloco, palavras e duração estimada. Ajuste só o que o usuário pedir. Quando aprovar, grave `"roteiroAprovado": true` em cada vídeo.

### 3 a 5. Cada vídeo até as cenas aprovadas
Para cada vídeo aprovado, um de cada vez, siga **Vídeo a vídeo** (abaixo). Depois do último, mande as folhas de stills juntas (SendUserFile) com uma linha por vídeo e comece o render sem esperar; o usuário pode interromper.

### 6. Render em fila
`lote.mjs render <lote>` com `run_in_background` (você é avisado quando terminar; não fique consultando). No fim, rode `status` (coluna QA), olhe o `out/qa_sheet.jpg` de cada vídeo, o resumo do review dos desenhados e o `lote.log`. Corrija os que deram `erro` ou QA `FALHOU` e rode de novo só eles com `--ids`. Avisos do QA você confere no vídeo.

### 7. Publicação
Siga a skill `canal-publicacao` em **modo lote** para cada vídeo pronto (vídeo longo 16:9: capa horizontal e capítulos): títulos, capas, descrição, `publicacao.json` validado. Uma aprovação no fim, com a tabela de títulos e a folha de capas.

### 8. Calendário e envio
1. `lote.mjs calendario <lote>` (horários e frequência do `canal.md`; passe opções só se o usuário pedir outra coisa).
2. `lote.mjs enviar <lote>` sobe e agenda todos (o usuário já aprovou títulos e capas no passo 7). Sem login do canal, passe o passo a passo da `canal-publicacao` (*Login do YouTube*) e espere. Se o projeto do Google ainda não passou na auditoria do YouTube, os vídeos ficam travados como privados: avise e não suba o lote inteiro assim.
3. Atualize a `pauta.md` (essas ideias viram "agendado") e, se nasceram personagens novos, o `universo.md`.
4. Entregue o `calendario.md` (tabela no chat) com os links do YouTube.

### 9. Depois de postar
Rode `lote.mjs enviar <lote>` de novo depois que os vídeos forem ao ar, para publicar os comentários pendentes. Uma semana depois (ou antes do próximo lote): `semana.mjs <canal>` da `canal-painel`, que atualiza views e Analytics e grava o relatório que o passo 1 do próximo lote lê. Depois, `lote.mjs limpar <canal>` (mostra) e `--apagar` para liberar o disco.

## Vídeo a vídeo (um vídeo de roteiro aprovado → `stills-ok`)

É o passo usado na conversa (passos 3 a 5) e pelo botão **Produzir** do Dark Shark, que chama o Claude uma vez por vídeo ("produza SÓ o vídeo 03…"). Nesse caso, mexa só naquele vídeo, não mude o texto aprovado, não renderize o vídeo inteiro e não prepare a publicação: o app faz o render e chama a publicação depois.

1. **Projeto do formato**, dentro de `<id>-<slug>/` (o `work/script.txt` já existe):
   - `video-low-poly` / `video-cartoon`: `node <skill-do-formato>/kit/tools/setup.mjs <lote>/<id>-<slug>` (com `--persona <nome>` se o `canal.md` tem Persona). O setup não apaga o `work/script.txt`. O Playwright fica instalado uma vez só, na pasta dos canais.
   - `video-animado`: crie o projeto pelo `MODO.md` do modo (com `MASCOTE_PASTA` = a pasta do canal: `novo.py` no desenhado, `modo3d.py novo` no 3D, a pasta `reels/NN-...` no avatarzinho, o projeto da biblioteca nos estilos) com o roteiro aprovado, e grave `"projeto"` no `serie.json`.
2. **Narração**: grave `work/narracao.txt` pelas regras da skill `voz` (sem `#` e `*`, números por extenso, grafia falada, mesmas palavras do roteiro). Se o `canal.md` não tem `- Voz (Voice Studio): <id>`, na conversa rode `voz.mjs vozes`, pergunte uma vez e grave no `canal.md`; pelo app, anote em `pendencias.md` e pare. Rode `lote.mjs narrar <lote> --ids <id>`. Código 4 = Voice Studio fechado: na conversa, peça para abrir e rode de novo; pelo app, anote em `pendencias.md` e pare. Se a voz ficou mais de 20 % mais longa que a estimativa, gere de novo com `--estilo "...ritmo mais rápido"`.
3. **Timing**: `lote.mjs timing <lote> --ids <id>` (não vale para `video-animado`, que já sai com o tempo de cada palavra).
4. **Cenas e som**: siga a Etapa 4 da skill do formato **até a checagem de stills**, incluindo o som (low-poly: `STORY.cues` e `STORY.music`; cartoon: música e cues do `tools/audio.mjs`, mais `build-toon.mjs` se mexer no elenco). `work/PLAN.md` → `web/story.js` (e `world.js`/`castx.js` no cartoon) → stills + folha → corrija. No `video-animado`, a revisão é a do modo (storyboard, prévia ou folha de quadros).
5. Quando a folha estiver boa e o som escrito, grave `"status": "stills-ok"` nesse vídeo do `serie.json` e rode `lote.mjs status <lote>`.
