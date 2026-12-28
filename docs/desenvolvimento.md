# Guia do código

O app e as ferramentas de linha de comando usam módulos ES do Node.js. Os instaladores [Windows](../instalar.ps1) e [macOS/Linux](../instalar.sh) criam links para cada subpasta de [skills](../skills/) que contém `SKILL.md`. O Node resolve esses links para o repositório, onde os módulos compartilhados permanecem acessíveis.

## Onde alterar

| Área | Arquivos de entrada |
|---|---|
| Interface da Central | [HTML, CSS e JavaScript](../app/frontend/) |
| Servidor, rotas e filas | [app.mjs](../app/backend/app.mjs) |
| Leitura dos lotes e resumo do canal | [lotes.mjs](../app/backend/lotes.mjs) e [dados.mjs](../app/backend/dados.mjs) |
| Produção e histórico | [lote.mjs](../core/producao/lote.mjs) |
| Agendamento e análise de MP4 | [calendario.mjs](../core/producao/calendario.mjs) e [qa.mjs](../core/producao/qa.mjs) |
| Pesquisa, publicação e cota | [yt.mjs](../integrations/youtube/yt.mjs), [youtube.mjs](../integrations/youtube/youtube.mjs) e [cota.mjs](../integrations/youtube/cota.mjs) |
| Narração | [voz.mjs](../integrations/voice-studio/voz.mjs) |
| Leitura e gravação de arquivos | [arquivos.mjs](../core/arquivos.mjs) |
| Montagem dos kits cartoon e low-poly | [setup-video.mjs](../engines/comum/setup-video.mjs) e [kit compartilhado](../engines/comum/kit/) |
| Animações com Python | [video-animado](../skills/video-animado/SKILL.md) e [dependências](../engines/animado/requirements.txt) |

Mantenha o repositório inteiro ao mover a instalação. Os comandos em `skills/` encaminham para a implementação, inclusive pelos links do Claude Code e do Codex. As chaves locais continuam nas pastas de cada skill.

## Recursos externos

- A [integração Lemo-Opuscar](../integrations/lemo-opuscar/) usa `~/lemo-opuscar` ou `LEMO_OPUSCAR_HOME`. A [galeria](../app/frontend/estilos.js) lê o catálogo traduzido. O servidor entrega os cartazes locais e serializa as instalações para evitar operações Git simultâneas. O instalador reutiliza a versão local sem descartar alterações. Para atualizar a biblioteca, revise as mudanças do projeto externo antes de atualizar seu clone.
- A escolha fica no campo `estiloLemo` de cada vídeo do `serie.json`. O valor pode ser `auto` ou um identificador do [catálogo](../integrations/lemo-opuscar/catalogo.json). O campo `estiloVoz` permanece exclusivo da narração.
- O [carregador de recursos](../core/recursos.mjs) recupera a versão adaptada do Animate de um commit fixo do Dark Shark. Usa o histórico Git local, com download do commit para instalações por ZIP ou clones rasos. Requer Git e tar. A extração em `~/.video-skills/recursos/` pode ser redirecionada com `DARK_SHARK_CACHE`.
- `npm run recursos -- animate` prepara o motor de desenho. `npm run recursos -- exemplos` e `npm run recursos -- mascote` recuperam exemplos opcionais. Cada comando imprime o caminho local. O mascote de demonstração serve apenas para testes.

## Diagnóstico da galeria

Para conferir a biblioteca sem alterar a versão local, execute `sh integrations/lemo-opuscar/setup.sh` pelo Git Bash, macOS ou Linux. O argumento `previas` recupera cartazes, `deps` prepara o núcleo e `demo whiteboard` baixa o exemplo de quadro branco. Os recursos locais permitem consultar prévias sem rede. Novos downloads exigem conexão.

## Execução da IA

O [motor](../app/backend/motor.mjs) lê `<pasta dos canais>/.painel/config.json`. Os campos `claude` e `codex` permitem indicar o caminho do executável. O comando recebe o pedido pela entrada padrão. Os leitores de [Claude](../app/backend/claude-saida.mjs) e [Codex](../app/backend/codex-saida.mjs) convertem eventos JSON em logs.

Por padrão, o Codex pode escrever nas pastas de trabalho configuradas e acessar a rede para pesquisa e narração. A opção `"codexSandbox": "livre"` desativa o isolamento e as aprovações do Codex. As tarefas de IA recebem `DARK_SHARK_SEM_ENVIO=1` para que as ferramentas de publicação recusem envios automáticos.

## Kits de vídeo

O projeto gerado recebe uma cópia do Three.js, da licença e das ferramentas de renderização. Cada formato fornece as próprias cenas, áudio e temporização. O cartoon gera `web/toon.js` a partir de `toonbase.js` e `castx.js`. Depois de editar essas fontes, rode `node tools/build-toon.mjs` dentro do projeto.

Para conferir a montagem sem baixar fontes, Playwright ou Chromium, escolha uma pasta de destino nova. Por exemplo, para testar a persona do mago, execute na raiz do repositório

```bash
node skills/video-low-poly/kit/tools/setup.mjs ../teste-mago --persona mago --somente-copiar
```

Sem `--somente-copiar`, o setup também prepara o ambiente de renderização. Ao repetir o comando, as ferramentas e as cenas já existentes são preservadas. Para validar uma mudança no kit, gere um projeto novo.

## Verificações

- `npm run check` verifica a sintaxe dos módulos Node e do JavaScript da Central.
- `npm test` usa canais temporários e simula Claude Code e Codex. Para executar o teste de MP4, instale `ffmpeg` e `ffprobe` no PATH.
- `npm run verificar` consulta a configuração real deste computador. Use esse comando para diagnosticar a instalação.

O [workflow de testes](../.github/workflows/testes.yml) executa a verificação de sintaxe e os testes em pushes na `main` e em pull requests.
