# Problemas comuns

Primeiro passo para qualquer problema: rode o verificador (ou veja **Canais → Configuração** no app).

```powershell
node $HOME\.claude\skills\canal-painel\tools\verificar.mjs
```

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| O Claude ou o Codex parece usar uma versão antiga das skills | as skills em `~/.claude/skills` ou `~/.agents/skills` são cópias, não links | rode `.\instalar.ps1` (ou `bash instalar.sh`) de novo; o verificador mostra "Skills no Claude Code" e "Skills no Codex" |
| "Voice Studio fechado" / narração para com código 4 | o app de voz não está aberto | abra o Voice Studio e clique em **Produzir** de novo (ou rode o `narrar` de novo) |
| "Falta a voz" | o `canal.md` não tem `- Voz (Voice Studio): <id>` | **Canais → Editar perfil** e escolha a voz (com o Voice Studio aberto) |
| Produção automática: vídeo "parou" na montagem | o Claude não conseguiu chegar às cenas aprovadas | passe o mouse em "parou" para ver o motivo, leia o `pendencias.md` do lote e o log da tarefa em **Tarefas**; resolva e clique em **Produzir** |
| Vídeo "parou" no render / status "erro" | erro no `story.js` ou falta de voz/timing | veja o fim do `lote.log` do lote; clique em **Produzir** (o Claude corrige e marca de novo) |
| QA falhou | tela preta, sem áudio, resolução errada ou Short com mais de 3 min | veja a falha no aviso do QA, corrija e rode **QA** em "Etapas à mão" |
| Botão Produzir só mostra um texto para colar | nem `claude` nem `codex` estão no PATH | instale o Claude Code (`npm i -g @anthropic-ai/claude-code`) ou o Codex (`npm i -g @openai/codex`) e abra a Central de novo |
| Com o Codex, um vídeo para com erro de permissão no log | a sandbox do Codex não deixou escrever numa pasta | ponha `"codexSandbox": "livre"` no `~/canais/.painel/config.json` e clique em Produzir de novo |
| "Sem chave da YouTube Data API" | falta `skills\canal-pesquisa\key.txt` | passo 3 de [primeiro-uso.md](primeiro-uso.md) |
| "Sem cliente OAuth" ao subir ou conectar | falta `skills\canal-publicacao\client_secret.json` | passo 4 de [primeiro-uso.md](primeiro-uso.md) |
| Vídeo subiu e ficou travado como privado | o projeto do Google não passou na auditoria da YouTube API | peça a auditoria (passo 4.3); até lá, suba pelo YouTube Studio e registre com `lote.mjs postado` |
| O login do YouTube pede para entrar toda semana | o app OAuth está em modo "Teste" | Google Cloud → Público-alvo → **Publicar app** e conecte de novo |
| "Limite de envios de hoje" | a cota diária do projeto do Google (~6 uploads) acabou | espere zerar (o contador mostra a hora); os outros sobem no dia seguinte |
| Painel sem receita | o canal foi conectado antes da permissão de receita, ou ainda não é monetizado | **Canais → Reconectar (ver receita)** |
| A porta 3901 já está em uso | a Central já está aberta | o atalho só abre o navegador de novo; para outra porta: `app.mjs --porta 3902` |
| Render lento ou "playwright não encontrado" | o Playwright não foi instalado na pasta dos canais | `cd $HOME\canais; npm i playwright; npx playwright install chromium-headless-shell` |
| "AVISO: 2 vídeo(s) por dia, mas só 1 horário(s)" no calendário | a frequência do `canal.md` pede mais vídeos por dia do que horários | ponha um horário por vídeo em **Horários** (ex.: `12:00, 18:00`); até lá, o calendário usa um vídeo por horário e nunca repete a hora |
| Tarefa do Claude termina com "Recusado: enviar" (código 5) | o Claude pelo app tentou subir ou marcar postado, o que é travado de propósito | nada a corrigir: suba pelo botão **Subir** |
| "A cota do Google de hoje está em ... unidades" ao subir | pesquisa e envios do dia já gastaram a cota do projeto (10.000 unidades; cada vídeo com capa ~1.650) | suba menos vídeos agora ou espere zerar (a hora aparece no aviso); peça mais cota no formulário da auditoria |
| Vídeo "parou" e o `pendencias.md` diz "O Claude tentou e não teve permissão" | pelo app o Claude só pode rodar comandos de uma lista (node, python, ffmpeg...); o comando listado ficou de fora | se o comando era necessário, rode você mesmo (ou peça pelo chat do Claude Code) e clique em **Produzir** de novo |
| Disco cheio | frames dos vídeos já postados | `lote.mjs limpar <canal>` e depois `--apagar` (veja [como-usar.md](como-usar.md)) |

## Onde olhar

- **Log de uma tarefa do app**: gaveta **Tarefas** → clique na tarefa (arquivos em `~/canais/.painel/tarefas/`).
- **Log do lote**: `~/canais/<canal>/lotes/<data>/lote.log`.
- **Estado de cada vídeo**: `~/canais/<canal>/lotes/<data>/status.md` (ou "Atualizar" na aba Produção).
- **Dúvidas que o Claude deixou**: `~/canais/<canal>/lotes/<data>/pendencias.md` (aparecem no lote, no app).
