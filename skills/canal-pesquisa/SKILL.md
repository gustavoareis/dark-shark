---
name: canal-pesquisa
description: Pesquisa de nicho e tendências para canal dark de Shorts no YouTube, com dados reais da YouTube Data API (views, views por dia, outliers, canais concorrentes, palavras dos títulos, autocomplete). Avalia se um nicho vale a pena, analisa concorrentes e transforma o que está funcionando em uma pauta priorizada de ideias para as skills de vídeo. Use quando o usuário pedir pesquisa de nicho, tendências, o que está viralizando, análise de concorrente, ideias baseadas em dados ou pauta para o canal.
---

# Pesquisa de nicho e tendências → pauta do canal

> **Perguntas ao usuário:** onde esta skill diz AskUserQuestion, use a ferramenta de perguntas com opções do seu agente (AskUserQuestion no Claude Code). Se não houver uma (Codex, por exemplo), pergunte em texto com as opções numeradas, a recomendada primeiro, e espere a resposta.

Transforma dados do YouTube em decisões: **qual nicho**, **que formato e tema estão estourando agora** e **quais vídeos produzir**, numa `pauta.md` que as skills de vídeo e a `canal-producao` consomem.

## Regras

- Dados antes de opinião: toda recomendação cita os números do relatório (views/dia, outliers, mediana). Se não houver dados (sem chave), diga que a análise é qualitativa.
- Inspire-se no **padrão** (tema, gancho, estrutura, duração), nunca copie vídeo, roteiro, título, personagem ou bordão de outro canal. As ideias da pauta são originais.
- Nada de nichos com conteúdo enganoso, sensacionalismo sobre gente real, saúde/finanças com promessas, ou temas que violem as políticas do YouTube. Avise quando um nicho tem baixa monetização ou risco de "conteúdo reutilizado/repetitivo" (canais que só repostam ou fazem o mesmo vídeo em série costumam ser desmonetizados: a pauta precisa ter variação real).
- Mantenha o usuário informado com a lista de tarefas.

## Pasta do canal

Tudo do canal fica numa pasta só, por padrão `~/canais/<nome-do-canal>/` (pergunte o nome na primeira vez e reutilize):

```
canal.md              perfil do canal (abaixo)
pauta.md              ideias priorizadas, com status
pesquisa/             relatórios desta skill (.md + .json)
lotes/<data>/         produção em série (skill canal-producao)
historico.md / .json  tudo o que o canal já produziu e postou, com links e views (gerado pela canal-producao)
videos/               MP4 finais + capas de todos os lotes
```

Se `canal.md` não existe, crie a partir do que o usuário disser (pergunte só o que faltar, numa AskUserQuestion):

```markdown
# <Nome do canal>
- Nicho: <tema central em uma frase>
- Público: <quem assiste, idade aproximada>
- Formato: video-cartoon | video-low-poly | video-animado/<modo> (desenhado, estilos, 3d, avatarzinho); pode ser mais de um
- Persona: <só no video-low-poly: mago, outra de personas/ ou nenhuma>
- Voz (Voice Studio): <id; a skill voz preenche na primeira narração>
- Estilo da voz: <opcional, ex.: narrador firme e caloroso, ritmo animado>
- Tom: <ex.: curioso e engraçado, sério e misterioso>
- Frequência: <ex.: 1 por dia, ou 2 por dia>
- Horários: <hh:mm, ou vários: 12:00, 18:00> (horário de Brasília; o calendário da canal-producao usa)
- Conteúdo para crianças (YouTube): <sim/não — decisão do usuário, nunca presuma>
- Hashtags fixas: <2-3>
- Palavras-chave do nicho: <5-10>
- Concorrentes de referência: <@handles>
- Evitar: <temas, palavras>
```

## Configuração (uma vez)

Ache a pasta desta skill (a que contém este `SKILL.md`; se precisar, `find / -name SKILL.md -path "*canal-pesquisa*" 2>/dev/null`). Precisa de Node 18+ e de uma **chave da YouTube Data API v3** (gratuita, só leitura, sem OAuth). Se `node <skill>/tools/yt.mjs buscar teste` disser que falta a chave, passe este passo a passo ao usuário e espere:

1. Entre em https://console.cloud.google.com/ e crie um projeto (ex.: "pesquisa-canal").
2. Em **APIs e serviços → Biblioteca**, ative **YouTube Data API v3**.
3. Em **APIs e serviços → Credenciais → Criar credenciais → Chave de API**. Recomendado: em "Restringir chave", limite à YouTube Data API v3.
4. Salve a chave em `<skill>/key.txt` (ou na variável de ambiente `YOUTUBE_API_KEY`). Esse arquivo nunca vai para o git.

Quando o usuário colar a chave no chat, grave você mesmo em `<skill>/key.txt` e não repita a chave nas respostas.

**Cota:** 10.000 unidades por dia, de graça. Cada página de `buscar` (50 vídeos) custa ~100; `canal`, `alta` e detalhes custam 1-3. Uma pesquisa completa de nicho (5-8 buscas + 3 canais) fica em ~1.000. O relatório mostra a cota usada.

## Ferramenta (`tools/yt.mjs`)

Rode dentro da pasta do canal (os relatórios vão para `./pesquisa/`):

| Comando | Para quê |
|---|---|
| `node <skill>/tools/yt.mjs buscar "<termos>" [--dias 30] [--max 50] [--ordem viewCount\|relevance\|date] [--longos]` | Shorts (≤ 3 min) publicados no período, com views, views/dia, views/inscrito, duração, canais dominantes e palavras dos títulos pesadas por views. |
| `node <skill>/tools/yt.mjs canal <@handle\|UC...\|url> [--max 50]` | Raio-X de um concorrente: frequência de postagem, mediana, vídeos acima de 3x a mediana (o que funcionou para ele). |
| `node <skill>/tools/yt.mjs alta [--categoria <id>]` | Lista "Em alta" do Brasil (contexto geral do momento; tem poucos shorts). |
| `node <skill>/tools/yt.mjs sugestoes "<termo>" [--expandir]` | Autocomplete do YouTube (o que as pessoas digitam). `--expandir` testa termo + a…z. Não usa a chave nem cota. |
| `node <skill>/tools/yt.mjs meus <pastaDoCanal>` | Views, likes e views/dia dos **vídeos do próprio canal** que já têm link no `historico.json`, mediana por formato e os que passaram de 2x a mediana. Grava as métricas no histórico (depois rode `lote.mjs historico <canal>` para o `historico.md`). Custa ~2 unidades. |

Opções comuns: `--regiao BR`, `--idioma pt`, `--saida <pasta>`. Cada comando imprime o relatório e salva `.md` + `.json`.

**Ganchos das referências (`tools/ganchos.mjs`, Whisper local, sem API):** `node <skill>/tools/ganchos.mjs <pastaDoCanal>` transcreve os vídeos que estão em `<canal>/pesquisa/referencias/` e grava `pesquisa/<data>-ganchos.md` com, para cada um: palavras por segundo, quando a 1ª fala entra, quantas palavras cabem nos 3 primeiros segundos, a maior pausa, se o gancho tem pergunta ou número, a 1ª frase, os 3 e os 15 primeiros segundos e o fecho (CTA). Com 2 ou mais, a mediana. Precisa da `video-animado` preparada (o Python com o Whisper em `~/.video-skills`). A ferramenta não baixa nada: os arquivos são os que o usuário já tem (vídeo próprio, baixado pelo app oficial ou com direito de uso); peça que ele salve lá os outliers que quiser estudar. Use o resultado como padrão (ritmo, tamanho do gancho, tipo de fecho), nunca o texto.

Como ler os números:
- **Views/dia** mede o que está quente *agora* (normaliza idade). É o principal para tendência.
- **Views/inscrito** alto (> 5-10) = o vídeo estourou além da base do canal: o **tema/gancho** é que puxou, não o tamanho do canal. São os melhores sinais para copiar o *padrão*.
- **Canais pequenos que estouraram** (< 10 mil inscritos e 100 mil+ views): quanto mais, mais aberto o nicho para canal novo. Se o topo é só de 3-4 canais gigantes, o nicho está saturado.
- Duração mediana dos vencedores = alvo de duração do roteiro.

## Fluxo

### 1. Objetivo

Se o canal já tem `historico.md` com vídeos postados, comece por ele: leia o relatório da semana mais recente (`pesquisa/*-semana.md`, skill `canal-painel`; se tiver mais de 10 dias, rode `semana.mjs <canal>` antes, que atualiza `meus` e as métricas do YouTube Analytics de uma vez). Use os resultados do próprio canal como o dado mais forte da pesquisa, acima dos números de outros canais: **a retenção em ~3 s por molde de gancho** diz que tipo de abertura segura (repita o molde, troque o tema); views engajadas/dia e formato dizem o que o algoritmo empurrou. Na pauta, o gancho de cada ideia deve usar os moldes que seguram (lista em `canal-producao/tools/moldes.mjs`).

Pergunte (AskUserQuestion, se não estiver claro) o que o usuário quer agora:
- **Escolher um nicho** (canal novo, ainda sem tema): vá para 2.
- **Achar o que está em alta no meu nicho** (canal já existe): leia `canal.md` e vá para 3.
- **Analisar um concorrente**: rode `canal` e vá para 4.

### 2. Escolher nicho

1. Proponha 6-8 nichos candidatos que combinem com os formatos das skills de vídeo (animação narrada: curiosidades, histórias reais curiosas, "e se…", ciência absurda, história, animais, psicologia do dia a dia, mistérios leves, tutoriais absurdos). Se o usuário já tem ideias, use as dele.
2. Para cada um, `sugestoes "<nicho>"` (grátis) e um `buscar "<termo principal>" --dias 30`.
3. Monte uma tabela comparando: mediana de views/dia, nº de canais pequenos que estouraram, concentração (top 3 canais = % das views), duração mediana, dificuldade de produzir no formato animado, potencial de monetização (RPM típico do tema, em faixa qualitativa) e risco de política.
4. Recomende 1-2 nichos com o porquê em números e crie o `canal.md`.

### 3. Tendências do nicho

1. Rode 4-8 `buscar` cobrindo as palavras-chave do `canal.md` e os sub-temas (`--dias 30`; repita com `--dias 7` nos 2 melhores para ver o que é quente esta semana). Use `sugestoes --expandir` no termo principal para achar sub-temas que as pessoas procuram.
2. Rode `canal` nos 2-3 concorrentes que mais aparecem (ou os do `canal.md`).
3. Leia os relatórios e extraia **padrões**, não vídeos:
   - **Temas** que se repetem entre os outliers.
   - **Ganchos**: como os títulos e primeiros segundos prometem (pergunta, número, "ninguém te conta", "e se", contraste).
   - **Moldes de título** (ex.: "O que acontece se você ___", "Por que ___ é proibido").
   - **Duração** e **frequência** dos canais que crescem.
   - **Lacunas**: buscas com muita sugestão de autocomplete e pouca oferta boa nos resultados.
4. Se o usuário salvou vídeos dos outliers em `pesquisa/referencias/`, rode o `ganchos.mjs` e use os números (palavras/s, palavras nos 3 s, 1ª fala) na síntese e nas regras de gancho da pauta.
5. Escreva `pesquisa/<data>-sintese.md` com: 5-8 achados (cada um com o número que o sustenta e o link do relatório), padrões de título e gancho, duração-alvo e as lacunas.

### 4. Pauta

Atualize `pauta.md` (crie se não existir) com 10-20 ideias **originais** derivadas dos padrões, priorizadas:

```markdown
| # | Ideia (título provisório) | Gancho (1ª frase) | Formato | Padrão de origem (dado) | Prioridade | Status |
|---|---|---|---|---|---|---|
| 1 | ... | ... | video-low-poly | outlier 12x em "curiosidades geladeira" | alta | ideia |
```

- **Formato** = qual skill de vídeo faz melhor: video-cartoon para história/curiosidade real, low-poly para tutorial absurdo/explicador, `video-animado/desenhado` para explicador em papel recortado/caderno, `video-animado/estilos` para quadro branco, giz, keynote e vídeo longo 16:9, `video-animado/avatarzinho` para canal com mascote fixo. Respeite o formato do `canal.md`.
- **Prioridade**: alta = padrão com vários outliers recentes (views/dia alto em `--dias 7`); média = padrão consistente; baixa = aposta/lacuna.
- **Status**: ideia → em produção → publicado (a `canal-producao` e as skills de vídeo atualizam).
- Não repita ideias já feitas: confira o `historico.md` (títulos de todos os lotes) além da própria pauta. Misture temas para o canal não ficar repetitivo; repetir um **padrão** que deu certo no canal (mesmo tipo de gancho, outro tema) é bom.

Responda com a síntese em poucas linhas (os 3 achados mais fortes, com números), a pauta e a pergunta do próximo passo (AskUserQuestion): **Produzir em série** (skill `canal-producao`), **Fazer um vídeo agora** (a skill do formato, começando pela ideia escolhida) ou **Pesquisar mais**.

## Repetir

Tendência muda rápido: refaça o passo 3 a cada 1-2 semanas (ou antes de cada lote), junto com `meus <canal>` se já houver vídeos postados. Compare com a síntese anterior e marque na pauta o que esfriou.
