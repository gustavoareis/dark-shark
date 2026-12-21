---
name: canal-publicacao
description: Prepara um vídeo pronto para publicar no YouTube (Shorts ou vídeo longo 16:9, com capítulos) - título (com alternativas para teste A/B), descrição, hashtags, tags, comentário, metadados (categoria, conteúdo para crianças, conteúdo sintético) e a capa/thumbnail gerada a partir de um frame do vídeo com texto grande, nos formatos vertical e horizontal. Valida tudo contra os limites do YouTube, entrega um publicacao.md pronto para copiar, sobe e agenda o vídeo no YouTube pela API (login OAuth do canal) e puxa as métricas do YouTube Analytics (retenção, % assistido, views engajadas, fonte de tráfego, CTR). Use quando o usuário pedir título, descrição, hashtags, thumbnail, capa, metadados, "deixar pronto para postar", subir/agendar no YouTube, conectar o canal ou ver retenção/desempenho dos vídeos.
---

# Publicação: título, descrição, capa e metadados

> **Perguntas ao usuário:** onde esta skill diz AskUserQuestion, use a ferramenta de perguntas com opções do seu agente (AskUserQuestion no Claude Code). Se não houver uma (Codex, por exemplo), pergunte em texto com as opções numeradas, a recomendada primeiro, e espere a resposta.

Entrada: a pasta de um projeto das skills de vídeo (tem `out/<titulo>.mp4`, `work/script.txt` e, se o render foi local, `frames/`). Projetos da `video-animado` têm outro desenho: o MP4 em `out/` (no lote) ou `renders/final.mp4`, o roteiro no `voice/script.json`, `lines.json`, `roteiro.txt` ou `roteiro.json` do modo; a capa sai de `--imagem` (um quadro limpo do motor do modo) ou `--segundo` (quadro do MP4). Saída, em `<projeto>/publicacao/`:

```
publicacao.json        tudo em formato de máquina (o youtube.mjs enviar lê daqui)
publicacao.md          tudo pronto para copiar e colar no YouTube Studio (se precisar subir à mão)
capa-vertical-A.jpg    1080x1920 (capa do Short), mais as variações -B, -C
capa-horizontal-A.jpg  1280x720 (reserva para playlist e vídeo longo)
candidatos.jpg         folha com os frames limpos candidatos a capa
previa.jpg             as variações como aparecem no YouTube
youtube.json           id, link e data de estreia depois do upload (youtube.mjs enviar)
```

Upload e agendamento automáticos pelo `youtube.mjs` (seção *YouTube: upload e métricas*); o botão Subir do Dark Shark e o `lote.mjs enviar` usam ele.

## Regras

- Título, descrição e capa cumprem o que o vídeo entrega. Curiosidade sim, mentira não: nada de prometer algo que não está no vídeo, nada de "REAL", "PROVA" ou chocante sobre coisa inventada.
- Nunca copie título ou capa de outro canal; use os **padrões** da pesquisa (`pesquisa/*-sintese.md`), não as frases.
- **Conteúdo para crianças** (YouTube, exigência legal/COPPA) é decisão do usuário: leia do `canal.md`. Se não estiver lá, pergunte uma vez com AskUserQuestion e salve no `canal.md`. Visual de desenho animado não torna o vídeo "para crianças" por si só: o que conta é o público-alvo. Nunca presuma.
- **Conteúdo alterado ou sintético** (YouTube): `false` para animação estilizada (cartoon, low-poly) e narração por voz sintética; `true` só se houver cena realista que possa ser confundida com pessoa, lugar ou evento real.
- Mantenha o usuário informado com a lista de tarefas.

## Ferramentas

Ache a pasta desta skill (`find / -name SKILL.md -path "*canal-publicacao*" 2>/dev/null` se precisar). Precisam de Node 18+, ffmpeg/ffprobe e do Playwright que o `setup.mjs` do kit de vídeo já instalou no projeto.

- `node <skill>/tools/capa.mjs <projeto> --candidatos [--n 12]`: renderiza com o motor do projeto N frames **limpos** (sem legenda, rótulos nem onomatopeias) espaçados pelo vídeo e monta `publicacao/candidatos.jpg` (c01, c02… da esquerda para a direita, linha de cima e depois a de baixo), imprimindo o número do frame de cada um.
- `node <skill>/tools/capa.mjs <projeto> --frame <n|cNN> --texto "LINHA 1|LINHA 2" --nome A [opções]`: renderiza o frame limpo e gera `capa-vertical-A.jpg` (1080x1920) e `capa-horizontal-A.jpg` (1280x720). Opções: `--cam "x,y,z|tx,ty,tz|fov"` (câmera feita só para a capa, por exemplo um close no rosto; use as coordenadas do `story.js`), `--com-overlays` (mantém rótulos e onomatopeias), `--destaque "PALAVRA"`, `--estilo faixa|contorno` (padrão `faixa`), `--posicao topo|meio|base`, `--zoom 1.3 --foco 0.5,0.35`, `--cor "#FFD400"` (padrão: a cor principal da marca do canal, `<canal>/marca/cores.json`, a mesma dos vídeos desenhados; sem marca, amarelo; `--sem-marca` ignora). Sem `--destaque`, a última linha sai na cor de destaque. Sem o motor do kit (projetos da `video-animado`): `--imagem <arquivo>` (quadro limpo, sem legenda: `still.mjs` do modo) ou `--segundo <s>` (quadro do MP4, com legenda). Base 16:9 vira capa horizontal de tela cheia e a vertical é um recorte dela.
- `node <skill>/tools/capa.mjs <projeto> --previa`: monta `publicacao/previa.jpg` com todas as `capa-vertical-*.jpg` lado a lado, como aparecem de verdade: na aba Shorts do canal do YouTube (com o título) e bem pequenas (busca e sugeridos).
- A legenda **nunca** entra na capa. Projetos criados com uma versão antiga do kit (o `tools/render.mjs` não tem `RENDER_OPTS`) caem no frame do MP4, que tem legenda: copie `tools/render.mjs` e `web/main.js` do kit atual para o projeto antes de gerar a capa.
- `node <skill>/tools/validar.mjs <projeto>`: confere `publicacao.json` contra os limites do YouTube (título ≤ 100, sem `<` `>`, descrição ≤ 5000 bytes, ≤ 15 hashtags, tags ≤ 500 caracteres, capas ≤ 2 MB; Short: duração ≤ 180 s e vídeo vertical; vídeo longo: capa horizontal e capítulos válidos) e gera o `publicacao.md`. Sai com erro se algo seria recusado.

## Fluxo

### 1. Contexto

Leia `work/script.txt` (o roteiro é a fonte da verdade do conteúdo), o `canal.md` e a síntese mais recente em `pesquisa/` (procure na pasta do canal, normalmente `~/canais/<canal>/`; no modo lote é `../../` a partir do projeto). Sem `canal.md`, pergunte o mínimo: nome do canal, hashtags fixas, conteúdo para crianças.

**Vídeo longo (16:9, mais de 3 min)** — o `validar.mjs` reconhece pelo formato do MP4 (ou `"formato": "longo"`):
- Título até ~70 caracteres, a promessa clara nos primeiros ~50 (busca e sugeridos). Sem `#Shorts`.
- **A capa horizontal 1280x720 é obrigatória** e é ela que vende: base de tela cheia de um quadro forte do vídeo (`capa.mjs <projeto> --imagem <quadro.png>` ou `--segundo <s>`), 2 a 4 palavras do lado esquerdo, legível em miniatura de 160 px.
- **Capítulos** na descrição: cole o `capitulos.txt` do projeto (`00:00 Introdução` ...). O primeiro é 00:00, pelo menos 3, cada um com 10 s ou mais; o validar confere.
- Descrição: 2 ou 3 frases sobre o vídeo no topo (aparecem na busca), os capítulos, depois links e 3 hashtags.
- Mais de 15 min só sobe com o canal verificado por telefone.

### 2. Título

Escreva **5 opções** e escolha uma (as outras vão em `titulosAlternativos`, para o "Testar e comparar" do YouTube):

- 30-60 caracteres; a ideia central cabe nos primeiros ~40 (é o que aparece no feed de Shorts).
- Palavra-chave do nicho no começo, se couber natural.
- Abre uma lacuna de curiosidade que o vídeo fecha: pergunta, número ridículo e exato, contraste ("parece X, mas é Y"), "e se…", consequência absurda.
- Conversa com o gancho falado nos primeiros 2 segundos, sem repetir palavra por palavra.
- Sem CAIXA ALTA inteira (no máximo 1-2 palavras), no máximo 1 emoji, sem hashtag no título.
- Varie os moldes entre as 5 opções (pergunta, afirmação, número, "e se", "por que").

### 3. Capa

O que importa (pesquisa de referências, dez/2026):
- No Shorts, a capa **não aparece no feed de deslizar**. Ela aparece na aba Shorts do canal, na busca e nos sugeridos. Ou seja, ela vende o vídeo para quem já está curioso: precisa ser legível **pequena**.
- Título e capa são **um pacote**: pense nos dois juntos, como o time do MrBeast, que faz dezenas de conceitos de título + capa antes de escolher. A capa não repete o título, ela completa.
- Rosto ou objeto com **expressão forte e em close** chama mais atenção. Pouca coisa na cena e alto contraste entre o texto e o fundo.
- **2-5 palavras** no máximo. Acima disso, ninguém lê no tamanho do celular.
- **Zona segura**: miniaturas recortadas e a interface do app cobrem as bordas, o rodapé e a lateral direita. O gerador já mantém o texto no centro 3:4 do quadro; o assunto também precisa estar nele.
- Formato: o YouTube recomenda 9:16 para capa de Shorts (até 2 MB). A horizontal 1280x720 é de reserva no Short e **a capa principal no vídeo longo** (o `youtube.mjs enviar` aplica a horizontal quando o MP4 é deitado).

Passo a passo:
1. `capa.mjs <projeto> --candidatos` e olhe `publicacao/candidatos.jpg` (Read).
2. Faça **3 variações com conceitos diferentes** (`--nome A`, `B`, `C`), por exemplo:
   - **A, a cena do gancho**: o frame que mostra o absurdo inteiro (personagem + objeto).
   - **B, o close na emoção**: um rosto ou objeto com expressão forte ocupando o quadro. Se nenhum frame tiver esse close, crie com `--cam` (aproxime a câmera do rosto, fov 25-35, olhando para o personagem do `story.js`).
   - **C, outro texto ou estilo**: outro ângulo da promessa, ou `--estilo contorno`.
3. Texto de cada uma: **2-5 palavras** em 1-3 linhas que completam o título. Ex.: título "Por que a geladeira começou a falar francês?" → capa "ELA FALA|FRANCÊS". Destaque a palavra mais forte em amarelo. Padrão da casa: **`faixa` no `topo`** (tarjas branca/amarela, legíveis até na miniatura de busca). Se o rosto do frame está no topo e a faixa o cobre, não troque a posição: refaça com `--cam` mirando um pouco acima da cabeça, para o rosto descer para o meio do quadro, e confira na prévia. Use `contorno`, `meio` ou `base` só numa variante de teste.
4. `capa.mjs <projeto> --previa` e olhe `publicacao/previa.jpg` (Read). Corte as variações que falham em algum ponto: o texto tapa o rosto, fica ilegível no tamanho pequeno, o assunto some no recorte ou duas variações ficaram parecidas demais. Refaça e gere a prévia de novo.
5. Escolha a melhor como capa principal (vai em `capa.vertical`/`capa.horizontal` do JSON) e guarde as outras em `capa.variantes`, para o "Testar e comparar" do YouTube quando ele estiver disponível para Shorts no canal.
6. A API do YouTube às vezes recusa capa em Shorts e o YouTube escolhe um frame: por isso o frame 0 do vídeo (a imagem do gancho) também precisa funcionar como capa.

### 4. Descrição, hashtags, tags

- **Descrição YouTube**: linha 1 = o gancho + palavra-chave (é o que aparece no preview); 1-3 linhas expandindo sem dar o final; uma linha de CTA do canal ("Segue o canal pra mais ___"); por fim **3-5 hashtags** (as fixas do `canal.md` + 1-2 do tema). Sem links externos sem o usuário pedir.
- **Tags YouTube**: 8-15, do específico ao geral, termos que as pessoas buscam (use o `sugestoes` da pesquisa se houver). Peso baixo no algoritmo, mas ajudam em erros de digitação e variações.
- **Categoria**: 24 Entretenimento (padrão), 27 Educação (explicador/curiosidade), 1 Filmes e animação, 23 Comédia.
- **Comentário**: uma pergunta ou enquete ligada ao vídeo, para puxar respostas (o `youtube.mjs` publica quando o vídeo vai ao ar; a API não fixa, o usuário fixa no Studio se quiser).

### 5. JSON + validação

Grave `<projeto>/publicacao/publicacao.json` (caminhos relativos ao projeto):

```json
{
  "titulo": "Título escolhido",
  "titulosAlternativos": ["Opção 2", "Opção 3", "Opção 4", "Opção 5"],
  "video": "out/Titulo.mp4",
  "capa": { "vertical": "publicacao/capa-vertical-A.jpg", "horizontal": "publicacao/capa-horizontal-A.jpg", "frame": 412, "texto": "ELA FALA|FRANCÊS", "variantes": ["publicacao/capa-vertical-B.jpg", "publicacao/capa-vertical-C.jpg"] },
  "youtube": {
    "titulo": "Título escolhido",
    "descricao": "Linha 1...\n\nSegue o canal...\n\n#tag1 #tag2 #tag3",
    "tags": ["tag 1", "tag 2"],
    "categoriaId": "24",
    "idioma": "pt-BR",
    "paraCriancas": false,
    "conteudoSintetico": false,
    "comentarioFixado": "Pergunta?",
    "playlist": ""
  },
  "agendamento": { "youtube": "2026-12-15T18:00:00-03:00" }
}
```

`agendamento` é opcional: a `canal-producao` preenche pelo calendário (horários do `canal.md`). Rode `validar.mjs <projeto>` e corrija até sair sem ERRO; trate os avisos quando fizer sentido.

### 6. Entrega

Mande as duas capas com SendUserFile e, no texto: o título escolhido (+ as alternativas numa linha), a descrição num bloco copiável e o caminho do `publicacao.md`. Se existir `pauta.md`, marque a ideia como "pronto para publicar". Pergunte se quer ajustar algo (título, capa) antes de dar como fechado. Se o vídeo é de um lote, o MP4 e a capa principal também vão para `<canal>/videos/` e o envio é pelo `lote.mjs enviar` (ou o botão Subir do app); se o usuário subir à mão, registre o link com `lote.mjs postado`.

**Modo lote** (chamado pela `canal-producao` ou pelo app): faça os passos 1-5 para cada vídeo sem perguntar nada (só a pergunta de "conteúdo para crianças", uma vez, se faltar; pelo app, anote em `pendencias.md`), escolha você os títulos e frames, e no fim mostre uma tabela única (vídeo, título, texto da capa) e a `previa.jpg` de cada vídeo (pode ser só a variação principal de cada um, para caber numa folha), para o usuário aprovar tudo de uma vez.

## YouTube: upload e métricas (`tools/youtube.mjs`)

Usa o login OAuth **do próprio canal** (diferente da chave só de leitura da `canal-pesquisa`). O token fica em `<canal>/.youtube/token.json`, um por canal; nunca vai para o git.

- `node <skill>/tools/youtube.mjs login <canal>`: abre o navegador para o usuário entrar e autorizar o canal (uma vez por canal). **Quem faz o login é o usuário**: você só roda o comando e espera; nunca digite senha nem código. Em contas com vários canais, ele escolhe o canal na tela do Google.
- `node <skill>/tools/youtube.mjs quem <canal>`: confere qual canal está conectado.
- `node <skill>/tools/youtube.mjs enviar <projeto> [--canal <pasta>] [--privacidade private|unlisted|public] [--forcar]`: sobe `out/*.mp4` com título, descrição, tags, categoria, idioma, "para crianças" e "conteúdo sintético" do `publicacao.json`. Com `agendamento.youtube` no futuro, sobe **privado com estreia agendada** (`publishAt`); sem agendamento, sobe privado (ou a `--privacidade` pedida). Tenta aplicar a capa vertical (a API às vezes recusa capa em Shorts; aí fica o frame que o YouTube escolher) e coloca na `playlist`, se houver. O comentário só pode ser publicado com o vídeo no ar: fica pendente e sai no `comentar` (o `lote.mjs enviar` faz isso sozinho). A API não fixa comentário. Grava `publicacao/youtube.json`; rodar de novo não sobe duplicado.
- `node <skill>/tools/youtube.mjs comentar <projeto>`: publica o comentário de um vídeo que já está no ar.
- `node <skill>/tools/youtube.mjs diario <canal> [--dias 730]`: série diária do canal inteiro (views, minutos assistidos, inscritos ganhos e perdidos e a **receita estimada** do AdSense em R$) em `pesquisa/canal-diario.json`, que o app da `canal-painel` usa no Painel; atualiza também o `.youtube/canal.json` (inscritos e foto). A receita precisa da permissão de receita no login: canais conectados antes dela ficam sem receita (`"receita": "sem-permissao"`) até rodar o `login` de novo; canal não monetizado fica `"indisponivel"`.
- `node <skill>/tools/youtube.mjs metricas <canal> [--dias 90]`: YouTube Analytics de todos os vídeos no ar do `historico.json`: views engajadas por dia, % assistido, duração média, retenção em ~3 s, no meio e no fim, % das views vindas do feed de Shorts, CTR da capa (se a API devolver para o canal), likes, compartilhamentos e inscritos. Cruza com o gancho (1ª frase do roteiro), o **molde do gancho** (seção "Por molde de gancho": a mediana de cada tipo de abertura) e o texto da capa, grava `pesquisa/<data>-metricas.md` e `.json` e as métricas no `historico.json`. Custa pouco: 1 consulta por vídeo para a fonte de tráfego e 1 para a retenção (`--sem-retencao` pula esta).

Upload é publicar: só suba vídeo que o usuário aprovou (título e capa). Cota: cada upload gasta bastante da cota diária da API (cerca de 1.600 de 10.000 unidades no modelo clássico), ou seja, ~6 uploads por dia por projeto; o `enviar` avisa quando a cota acaba e o lote continua no dia seguinte.

Como ler as métricas para decidir:
- Em Shorts, **% assistido e retenção em ~3 s** dizem se o gancho segura. É isso que faz o feed mostrar o vídeo para mais gente. Use para escolher os moldes de gancho do próximo lote.
- **Views engajadas** (não "views") são a base de comparação: o YouTube conta como view cada vez que um Short começa ou repete.
- **Feed Shorts** baixo = o algoritmo não empurrou.
- **CTR** só mede a capa na busca, na aba do canal e nos sugeridos (no feed de Shorts não aparece capa). Serve para comparar as variações de capa, não o gancho.
- "Viewed vs. swiped away" (quantos deslizaram) só aparece no YouTube Studio; a API não tem.

### Login do YouTube (uma vez)

Se o `youtube.mjs` disser que falta o cliente OAuth, passe este passo a passo ao usuário e espere. Pode ser o mesmo projeto do Google Cloud da chave da pesquisa.

1. https://console.cloud.google.com/ → o projeto → **APIs e serviços → Biblioteca**: ative **YouTube Data API v3** e **YouTube Analytics API**.
2. **Google Auth Platform** (ou "Tela de consentimento OAuth"): tipo **Externo**, nome do app qualquer, o e-mail do usuário. Em **Público-alvo**, clique em **Publicar app** (em produção). Se ficar em "Teste", o login expira a cada 7 dias. O Google vai mostrar "app não verificado" no login: como o app é do próprio usuário, ele clica em **Avançado → Acessar**.
3. **Clientes → Criar cliente → App para computador**. Baixe o JSON e salve como `<skill canal-publicacao>/client_secret.json` (ou mande aqui que você salva; não repita o conteúdo no chat).
4. `youtube.mjs login <canal>`: o usuário autoriza no navegador.
5. **Auditoria (importante):** vídeos enviados pela API de um projeto **não auditado** ficam **travados como privados** (regra do YouTube para projetos criados depois de 28/07/2020) e não dá para torná-los públicos depois. Para liberar, o usuário preenche o formulário de auditoria da YouTube API (https://support.google.com/youtube/contact/yt_api_form), explicando que é uma ferramenta própria para subir os vídeos do próprio canal. É gratuito, mas leva algumas semanas. Até sair, faça um teste com 1 vídeo para confirmar o estado e, se travar, continue subindo pelo YouTube Studio com o `publicacao.md`.
