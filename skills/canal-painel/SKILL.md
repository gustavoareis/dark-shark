---
name: canal-painel
description: Dark Shark, a central dos canais (app local com botões, abas Estilos, Ideias, Canais, Produção e Painel) e relatório da semana dos canais dark do YouTube. O app caça ideias com outlier, edita o perfil do canal, mostra a produção com o andamento de cada vídeo, deixa revisar e aprovar roteiros, produz o lote sozinho (voz, cenas, render, título, capa e calendário, um vídeo por vez), edita SEO e capa, sobe no YouTube com contador de envios do dia e mostra views, tempo de exibição, inscritos e receita estimada por canal. Também verifica a configuração do PC (verificar.mjs) e gera o relatório semanal por canal, que atualiza views e Analytics e diz o que repetir no próximo lote. Use quando o usuário pedir o app, o Dark Shark, a central, painel, dashboard, visão geral dos canais, o que está agendado, relatório da semana, como foram os vídeos, que gancho funciona, "o que falta configurar", verificar a instalação, ou agendar o relatório toda semana.
---

# Dark Shark (a central dos canais), verificador e relatório da semana

Fecha o ciclo **ideia → roteiro aprovado → vídeo no ar → números → próximo lote melhor**. Lê o que as outras skills gravam (`canal.md`, `pauta.md`, `lotes/*/serie.json`, `historico.json`, `out/qa.json`) e chama as ferramentas delas. Precisa de Node 20+ e das skills `canal-producao`, `canal-pesquisa` e `canal-publicacao` na pasta vizinha (o `instalar.ps1` do repositório já deixa assim).

## Dark Shark (app local)

`node <skill>/tools/app.mjs [<pastaDosCanais>] [--porta 3901]` abre `http://127.0.0.1:3901` no navegador. Roda só neste PC (escuta em 127.0.0.1 e exige o código da sessão, gerado a cada início); fecha com Ctrl+C. Quando o usuário pedir "abre o app/a central", rode em background e passe o endereço. O atalho **Dark Shark** na área de trabalho faz o mesmo (`tools/atalho.mjs`, criado pelo `instalar.ps1`).

| Aba | O que tem |
|---|---|
| **Estilos** | Galeria com 99 prévias da Lemo-Opuscar. Filtre, baixe os arquivos ou abra um lote com o estilo escolhido. O modo automático sugere um estilo pelo tema de cada vídeo. |
| **Ideias** | "Caçar" roda `yt.mjs buscar` e mostra cartões com a miniatura, o **outlier** (views ÷ inscritos; 5x ou mais em azul), views, views/dia, duração e idade. "Pôr na pauta" grava uma linha na `pauta.md` com o vídeo de referência como padrão de origem (o título é do usuário, nunca o da referência). "Pesquisar tendências" chama o Claude com a `canal-pesquisa`. |
| **Canais** | Um cartão por canal (foto, inscritos, YouTube conectado, voz). Editar o perfil (`canal.md`, com a lista de vozes do Voice Studio), novo canal, conectar o YouTube (`youtube.mjs login`), atualizar números, relatório da semana, abrir a pasta. Embaixo, **Configuração deste PC**: o resultado do `verificar.mjs`, com o que falta e como resolver. Se falta algo obrigatório, uma faixa vermelha aparece no topo de todas as abas. |
| **Produção** | **Produção**: os lotes com o andamento de cada vídeo e o botão **Produzir**. **Revisar roteiros**: ler, editar, escolher o molde do gancho e aprovar (grava `"roteiroAprovado": true`). **Fila de upload**: capa, título, "Programado · sai sex 18/12 às 18h", Editar SEO (título com as alternativas, descrição, tags, data, capa A/B/C; salva e roda o `validar.mjs`) e **Subir** (`lote.mjs enviar --ids`). **Agendados**: o que vai ao ar e o que foi ao ar nos últimos 14 dias. "Etapas à mão" (Narrar, Renderizar, QA, Calendário) fica num menu do lote, para consertar um passo. No topo, o contador de envios do dia (~6 por dia por projeto do Google, somando os canais; zera à meia-noite do Pacífico). |
| **Painel** | Período de 7, 28, 90 ou 365 dias. Totais de todos os canais e um cartão por canal com views, tempo de exibição, saldo de inscritos e **receita estimada** (AdSense, em R$), comparados com o período anterior, o gráfico diário e os moldes de gancho que seguram. Lê `pesquisa/canal-diario.json` (`youtube.mjs diario`). |

### Produção automática (botão Produzir)

Cada vídeo de roteiro aprovado passa por três etapas, e o app escolhe a etapa pelo status em disco (então "Produzir" de novo, depois de fechar o app ou de um erro, continua de onde parou):

1. **Montar** (Claude, `claude -p`): só aquele vídeo, pela seção "Vídeo a vídeo" da `canal-producao`: projeto do formato, narração no Voice Studio, timing, cenas, som e stills; termina gravando `"status": "stills-ok"`.
2. **Renderizar** (`lote.mjs render --ids <id>`, sem Claude): frames, mixagem, MP4 e QA.
3. **Publicação** (Claude): título, descrição, tags, capas e `validar.mjs`, até `publicacao-ok`.

No fim, `lote.mjs calendario --prontos` dá data aos vídeos prontos (horários e frequência do `canal.md`, a partir do dia seguinte ao último agendado). O Claude monta um vídeo por vez e o render roda em paralelo (o 1 renderiza enquanto o 2 é montado). Um vídeo que trava (Claude não chegou a `stills-ok`, render falhou) fica como "parou" com o motivo, e os outros seguem. "Parar produção" interrompe as tarefas do lote. **Subir é sempre um clique do usuário.**

**Cota do Google**: a YouTube Data API dá 10.000 unidades por dia por projeto do Google Cloud, somando a pesquisa (chave) e o envio (OAuth), e zera à meia-noite do Pacífico. O `yt.mjs` e o `youtube.mjs` anotam o que gastam em `<pastaDosCanais>/.painel/cota.json` (`integrations/youtube/cota.mjs`; busca 100, envio 1.600, capa/playlist/comentário 50, o resto 1). O app mostra o gasto do dia e quantos envios ainda cabem, e o **Subir** recusa o envio que não cabe. É estimativa: o Google não informa o saldo.

**Tarefas**: cada botão vira uma tarefa numa fila (Claude, render/produção, rede, envio e rápidas andam em filas separadas), com log ao vivo na gaveta "Tarefas" e botão de parar. Logs em `<pastaDosCanais>/.painel/tarefas/`.

**Claude pelo app**: o log de cada tarefa do Claude é ao vivo (`--output-format stream-json`: o que ele escreve, cada ferramenta e cada erro; o JSON bruto fica em `<id>.jsonl` ao lado do log). Comandos que ele quis rodar e não tinha permissão vão para o `pendencias.md` do lote. Ele roda com `DARK_SHARK_SEM_ENVIO=1`: `lote.mjs enviar/postado` e `youtube.mjs enviar/comentar` recusam (código 5). "+ Novo lote" (roteiros e para), "Produzir" (montar e publicação de cada vídeo), "Preparar publicação" e "Pesquisar tendências" rodam `claude -p` na pasta do canal, sem ninguém olhando, com as ferramentas limitadas (ler e escrever arquivos, skills, node, python, ffmpeg) e as regras: não usar AskUserQuestion (a dúvida vai para `pendencias.md` do lote, que aparece no app), nunca enviar nem marcar como postado. Sem o comando `claude`, o app mostra o pedido pronto para colar.

**Codex pelo app**: com `"motor": "codex"` no `config.json` (ou sem o Claude Code instalado e com o Codex), os mesmos botões rodam `codex exec --json` com o pedido pela entrada padrão, sandbox `workspace-write` com rede, escrevendo só na pasta dos canais, nas skills, em `~/.video-skills` e em `~/Documents/Mascote` (`"codexSandbox": "livre"` tira a sandbox). O log ao vivo sai do `codex-saida.mjs`, comandos recusados vão para o `pendencias.md` e a trava `DARK_SHARK_SEM_ENVIO=1` vale igual. Comando, modelo e opções em `app/backend/motor.mjs`.

**Quando rodar em modo `-p` pelo app** (o pedido termina com "Regras desta execução"): siga as regras do pedido acima das da skill que for usar; no lugar de cada pergunta ao usuário, escolha a opção mais segura e anote a pergunta e a escolha em `pendencias.md`.

Configuração opcional em `<pastaDosCanais>/.painel/config.json`: `{"porta": 3901, "limiteUploads": 6, "cotaDiaria": 10000, "claude": "claude", "voiceStudio": "http://localhost:3900"}` (`claude` aceita o caminho completo do executável; `voiceStudio` vale para o app, o verificador e a narração do lote).

**Receita (AdSense)**: precisa da permissão `yt-analytics-monetary.readonly` no login; canais conectados antes dela aparecem "sem receita" até "Reconectar (ver receita)". Canal não monetizado também fica sem. O Analytics fecha os números com 2 a 3 dias de atraso.

## Ferramentas de linha de comando (`tools/`)

- `node <skill>/tools/verificar.mjs [<pastaDosCanais>] [--json]`: confere Node, ffmpeg, Claude Code ou Codex, Whisper local, se as skills em `~/.claude/skills` (Claude Code) e `~/.agents/skills` (Codex) são links para o repositório (e não cópias velhas), Voice Studio aberto, chave da YouTube Data API, cliente OAuth, Playwright, e o perfil e o login de cada canal. Cada falta vem com o "como resolver". Sai com código 1 se falta algo obrigatório. Rode quando o usuário perguntar o que falta configurar ou quando algo falhar sem motivo claro.
- `node <skill>/tools/semana.mjs [<pastaDosCanais | pastaDoCanal>] [--sem-rede] [--dias 90]`: para cada canal, `lote.mjs historico` → `yt.mjs meus` (views; precisa da chave) → `youtube.mjs metricas` e `diario` (só com login) → grava `pesquisa/<data>-semana.md` e `.json`. Falta de chave, login ou internet vira aviso no relatório, sem parar. `--sem-rede` usa só os números salvos (rápido; serve para "o que está agendado").
- `tools/app.mjs` inicia a Central. A interface fica em `app/frontend/` e o servidor em `app/backend/`. `tools/atalho.mjs [<pastaDosCanais>] [--remover]`: o atalho na área de trabalho. `app/backend/dados.mjs`: a leitura e as contas que o app e o relatório usam (moldes, formatos, vídeos que morreram, pendências, disco).

## Moldes de gancho

Cada vídeo tem um **molde**, o tipo da 1ª frase falada: `pergunta`, `numero` (número exato), `e-se`, `erro-comum` (a maioria erra), `segredo` (ninguém te conta), `contraste` (parece X, mas é Y), `historia` (história real) e `afirmacao` (fato absurdo). Lista e exemplos em `core/producao/moldes.mjs`. A `canal-producao` grava o molde no `serie.json`; vídeos sem ele têm o molde adivinhado pela frase (marcado com `*`). Comparar por molde, e não por frase, permite somar vídeos diferentes ("Pergunta segura 75 % em ~3 s, Fato absurdo 50 %"). Com menos de 2 vídeos num molde, o número aparece como "pouco para concluir".

## Fluxo

### "Abre a central" / "quero clicar em vez de pedir"
1. `node <skill>/tools/app.mjs` em background (com a pasta dos canais, se não for `~/canais`). Passe o endereço `http://127.0.0.1:3901`.
2. Na primeira vez, diga o caminho: **Canais** (perfil, voz, conectar YouTube; veja "Configuração") → **Ideias** (caçar e pôr na pauta) → **Produção**: + Novo lote → Revisar roteiros → **Produzir** → Fila de upload → Subir → **Painel**.

### "O que falta configurar?" / algo não funciona
`node <skill>/tools/verificar.mjs` e responda com os itens que faltam e o "como resolver" de cada um. O passo a passo das chaves do Google está em `docs/primeiro-uso.md` do repositório e nas skills `canal-pesquisa` (chave) e `canal-publicacao` (login).

### "O que tenho agendado?"
`node <skill>/tools/semana.mjs --sem-rede` e leia a seção Pendências do `pesquisa/<data>-semana.md` de cada canal: o que vai ao ar nos próximos 14 dias (e se já subiu), lotes parados, QA falhando. Responda em 3 ou 4 linhas.

### Relatório da semana ("como foram os vídeos")
1. `node <skill>/tools/semana.mjs` (com rede; 1 a 3 min por canal).
2. Leia o `pesquisa/<data>-semana.md` de cada canal e responda com: as recomendações para o próximo lote, o melhor e o pior molde (com números), os vídeos que morreram e as pendências. Dados antes de opinião.
3. Avisos (sem chave, sem login) viram o próximo passo, com o passo a passo da `canal-pesquisa` ou da `canal-publicacao`.
4. Ofereça o próximo lote (skill `canal-producao`), que lê o relatório mais recente no planejamento.

### Rodar o relatório sozinho toda semana (Agendador de Tarefas do Windows)
Quando o usuário pedir, crie a tarefa no PowerShell (sem administrador; roda com o usuário logado):

```powershell
$sk = "$HOME\.claude\skills\canal-painel"   # no Codex: "$HOME\.agents\skills\canal-painel"
$a = New-ScheduledTaskAction -Execute (Get-Command node).Source -Argument "`"$sk\tools\semana.mjs`" `"$HOME\canais`""
$t = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday -At 8:47am
$c = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 2)
Register-ScheduledTask -TaskName "Canais - relatorio da semana" -Action $a -Trigger $t -Settings $c -Force
```

- `-StartWhenAvailable`: se o PC estava desligado no horário, roda assim que ligar. Testar: `Start-ScheduledTask -TaskName "Canais - relatorio da semana"`. Remover: `Unregister-ScheduledTask -TaskName "Canais - relatorio da semana" -Confirm:$false`.
- O token do YouTube se renova sozinho. Se o app OAuth estiver em modo "Teste" no Google Cloud, o login expira a cada 7 dias e o relatório avisa.
