# Como usar

Dois caminhos levam ao mesmo resultado: **clicar no Dark Shark** (recomendado) ou **pedir no chat** do Claude Code. Os dois leem e gravam os mesmos arquivos em `~/canais`, então dá para começar num e terminar no outro.

Antes de narrar ou produzir, deixe o **Voice Studio aberto**.

## Pelo Dark Shark

Abra pelo atalho da área de trabalho (ou `node $HOME\.claude\skills\canal-painel\tools\app.mjs`). Ela abre em `http://127.0.0.1:3901`. A janelinha do Node na barra de tarefas é o app: fechar essa janela fecha a Central.

### Estilos de vídeo

1. Abra **Estilos**. A primeira visita baixa os cartazes da Lemo-Opuscar. A busca aceita nomes em português e inglês, como *quadro branco* e *whiteboard*.
2. Clique numa prévia para ampliá-la. **Baixar arquivos** guarda o material de referência no computador. O filtro **Baixados** mostra os estilos que já têm os arquivos locais. Fontes extras, imagens próprias e dependências específicas podem ser necessárias.
3. Clique em **Usar no novo lote**, selecione o canal e as ideias e confirme. Se preferir, abra **Produção → Novo lote** e escolha o estilo no formulário. A opção padrão preserva os formatos da pauta e do canal.
4. Em **Roteiros para revisar**, ajuste o estilo de um vídeo antes da aprovação. Em **Produzir**, o painel baixa o que faltar para montar as cenas. Mantenha o Voice Studio aberto para a narração.

**Escolher pelo tema** usa palavras do título, do identificador do vídeo e do nicho. Por exemplo, um vídeo sobre fronteiras recebe o estilo Mapa 3D. Sem uma correspondência, a escolha é Quadro branco. O painel apresenta 99 estilos porque a pasta `_template` da biblioteca é um molde para autores.

Para fazer um primeiro teste, selecione **Quadro branco**, crie um lote de um vídeo e escreva no pedido extra “Short de 30 segundos explicando como funciona o GPS”. Revise o roteiro antes de produzir. O envio ao YouTube é manual.

### 1. Ideias
- Escreva um tema do nicho e clique em **Caçar**: aparecem os vídeos do período, ordenados por **outlier** (views ÷ inscritos do canal; 5x ou mais = o tema puxou, não o tamanho do canal).
- **Pôr na pauta** num vídeo que inspira: escreva um título seu com o mesmo padrão (nunca copie o da referência).
- **Pesquisar tendências** chama o Claude para fazer a pesquisa completa e encher a `pauta.md`.

### 2. Novo lote
**Produção → + Novo lote**: escolha o canal, quantos vídeos e, se quiser, quais ideias da pauta. O Claude escreve os roteiros e para.

### 3. Revisar roteiros
**Produção → Revisar roteiros**: leia, edite, escolha o molde do gancho (ou deixe automático) e clique em **Aprovar** (ou **Aprovar todos**). Mudou o texto depois de aprovar? Ele volta a pedir aprovação.

### 4. Produzir
Clique em **Produzir** no lote. Cada vídeo aprovado passa sozinho por:

| Etapa | Quem faz | Termina em |
|---|---|---|
| montar: narração no Voice Studio, timing, cenas, som e stills | Claude | "Cenas ok" |
| renderizar: frames, mixagem, MP4 e QA | script | "MP4 pronto" |
| publicação: título, descrição, tags, capas A/B/C | Claude | "Pronto para subir" |
| calendário: data e hora de cada vídeo pronto, pelos horários do canal | script | data na Fila de upload |

O Claude monta um vídeo por vez, e o render do anterior roda junto. A faixa azul do lote mostra a etapa de cada vídeo; a gaveta **Tarefas** mostra o log ao vivo. Se um vídeo trava, ele fica marcado "parou" com o motivo e os outros seguem. Dúvidas que o Claude não pôde perguntar aparecem em **pendências** no lote. Fechou o app ou deu erro? Resolva o problema e clique em **Produzir** de novo: ele continua de onde cada vídeo parou.

"Etapas à mão" (Narrar, Renderizar, QA, Calendário) servem para refazer um passo sozinho.

### 5. Fila de upload e Subir
**Produção → Fila de upload**: cada vídeo pronto com a capa, o título e "Programado · sai sex 18/12 às 18h".
- **Editar SEO**: título (com as alternativas a um clique), descrição, tags, data e qual capa usar. Salvar já valida contra os limites do YouTube.
- **Subir**: envia para o YouTube como **privado com estreia agendada** para a data mostrada. Se a data já passou, ele pega o próximo horário livre do canal. O contador no topo mostra os envios do dia (~6 por dia no projeto do Google; zera de madrugada).

### 6. Agendados e Painel
- **Agendados**: o que vai ao ar e o que foi ao ar nos últimos 14 dias, com o link.
- **Painel**: views, tempo de exibição, inscritos e receita estimada por canal, com o gráfico diário e os **moldes de gancho que seguram** (retenção nos primeiros ~3 s). Clique em **Atualizar números** no canal para buscar os dados novos.
- **Canais → Relatório da semana**: grava `pesquisa/<data>-semana.md` com o que repetir no próximo lote. O próximo **+ Novo lote** já lê esse relatório.

## Pelo chat do Claude Code ou Codex

Exemplos do que pedir (o Claude escolhe a skill certa):

| Pedido | O que acontece |
|---|---|
| "pesquisa tendências pro canal mago-teste" | `canal-pesquisa`: buscas, concorrentes, síntese e `pauta.md` |
| "faz um lote de 7 vídeos pro mago-teste" | `canal-producao`: roteiros para você aprovar no chat, depois voz, cenas, render, publicação e calendário |
| "continua o lote" | retoma o lote mais recente de onde parou |
| "sobe os vídeos prontos" | `lote.mjs enviar`: sobe e agenda |
| "faz um vídeo low-poly sobre geladeiras" | só um vídeo, fora de lote, pela skill do formato |
| "como foram os vídeos da semana?" | `canal-painel`: relatório com números e recomendações |
| "o que falta configurar?" | roda o verificador |
| "abre a central" | abre o app |

## Arquivos que valem a pena conhecer

| Arquivo | O que é |
|---|---|
| `~/canais/<canal>/canal.md` | o perfil do canal (nicho, formato, voz, horários). Edite pelo app ou à mão. |
| `~/canais/<canal>/pauta.md` | ideias priorizadas, com status |
| `~/canais/<canal>/lotes/<data>/serie.json` | o lote: vídeos, molde, aprovação, status e data |
| `~/canais/<canal>/lotes/<data>/<id>-<slug>/work/script.txt` | o roteiro de cada vídeo |
| `~/canais/<canal>/lotes/<data>/pendencias.md` | dúvidas que o Claude deixou quando rodou sozinho |
| `~/canais/<canal>/lotes/<data>/lote.log` | log de narração, render, QA e envio |
| `~/canais/<canal>/historico.md` | todos os vídeos do canal, com link e views (gerado; não edite) |
| `~/canais/<canal>/videos/` | os MP4 finais e as capas |

## Limpar o disco

Os frames de cada vídeo ocupam bastante espaço. Depois que os vídeos estão no ar, peça "limpa o disco do canal X", ou rode:

```powershell
node $HOME\.claude\skills\canal-producao\tools\lote.mjs limpar $HOME\canais\<canal>
```

Esse comando só mostra o que sairia. Para apagar de fato, rode de novo com `--apagar`. O MP4, o roteiro e a voz ficam.
