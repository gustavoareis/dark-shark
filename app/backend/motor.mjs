// Qual IA o app chama nos botões que pedem criatividade (roteiros, cenas, publicação, pesquisa): o Claude Code
// (claude -p) ou o Codex (codex exec). As skills são as mesmas para os dois; muda só o comando e a leitura do log.
//
// No <pastaDosCanais>/.painel/config.json:
//   "motor": "auto" | "claude" | "codex"   auto (padrão): o Claude Code se estiver instalado, senão o Codex
//   "claude": "claude", "codex": "codex"    o comando ou o caminho completo de cada um
//   "modelo": "..."                         opcional: o modelo (claude --model / codex -m)
//   "codexSandbox": "livre"                 opcional: tira a sandbox do Codex (veja argsCodex)
//   "codexArgs": ["..."]                    opcional: argumentos a mais para o codex exec
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { criarLeitor as leitorClaude } from './claude-saida.mjs';
import { criarLeitor as leitorCodex } from './codex-saida.mjs';

export const MOTORES = {
  claude: { id: 'claude', nome: 'Claude', programa: 'Claude Code', instalar: 'npm i -g @anthropic-ai/claude-code' },
  codex: { id: 'codex', nome: 'Codex', programa: 'Codex', instalar: 'npm i -g @openai/codex' },
};

function comandoDisponivel(cmd) {
  if (path.isAbsolute(cmd)) return fs.existsSync(cmd);
  const buscar = process.platform === 'win32' ? 'where' : 'which';
  return spawnSync(buscar, [cmd], { stdio: 'ignore' }).status === 0;
}

// escolhe o motor pelo config.json; achar(cmd) diz se o comando existe (no PATH ou caminho completo)
export function escolherMotor(cfg = {}, achar = comandoDisponivel) {
  const exe = (id) => String(cfg[id] || id);
  const tem = { claude: achar(exe('claude')), codex: achar(exe('codex')) };
  const pedido = String(cfg.motor || 'auto').toLowerCase();
  const id = MOTORES[pedido] ? pedido : tem.claude || !tem.codex ? 'claude' : 'codex';
  return { ...MOTORES[id], exe: exe(id), achado: tem[id], instalados: Object.keys(tem).filter((k) => tem[k]) };
}

// O npm usa lançadores .cmd no Windows. Executáveis nativos recebem os argumentos diretamente.
export function iniciarMotor(exe, args, opcoes) {
  if (process.platform !== 'win32' || /\.exe$/i.test(exe)) return spawn(exe, args, opcoes);

  // Passa os valores pelo ambiente para preservar espaços e caracteres como % e &.
  const env = { ...opcoes.env };
  const comando = [exe, ...args].map((valor, i) => {
    const chave = `DARK_SHARK_ARG_${i}`;
    env[chave] = valor.replace(/"/g, '\\"');
    return `"%${chave}%"`;
  }).join(' ');
  return spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/v:off', '/s', '/c', `"${comando}"`], {
    ...opcoes, env, windowsVerbatimArguments: true,
  });
}

// ---------- Claude Code ----------
// acceptEdits + lista de ferramentas: o que estiver fora da lista é negado e vai para o pendencias.md
export const FERRAMENTAS_CLAUDE = ['Read', 'Write', 'Edit', 'Glob', 'Grep', 'Skill', 'TodoWrite',
  ...['node', 'npm', 'npx', 'py', 'python', 'python3', 'ffmpeg', 'ffprobe', 'git', 'sh', 'bash', 'ls', 'mkdir', 'cp', 'mv', 'cat', 'find', 'cd', 'grep', 'head', 'tail', 'wc', 'echo', 'du', 'sed -n'].map((c) => `Bash(${c}:*)`)];
export function argsClaude(cfg = {}) {
  return ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits',
    ...(cfg.modelo ? ['--model', String(cfg.modelo)] : []), '--allowedTools', ...FERRAMENTAS_CLAUDE];
}

// ---------- Codex ----------
// O pedido vai pela entrada padrão ("-"). Sandbox workspace-write com rede (Voice Studio local, pesquisa no YouTube):
// escreve na pasta do canal (cwd) e nas pastas que os vídeos usam (canais, skills, ~/.video-skills, ~/Documents/Mascote).
// "codexSandbox": "livre" roda sem sandbox, como o Claude pelo app (que roda node e python sem restrição de pasta):
// use se algum passo falhar por permissão de escrita. Nos dois casos o envio ao YouTube continua travado pelos
// próprios scripts (DARK_SHARK_SEM_ENVIO).
export function pastasCodex({ raiz, skills, home = os.homedir(), existe = fs.existsSync } = {}) {
  const ps = [raiz, skills, path.join(home, '.video-skills'), path.join(home, 'Documents', 'Mascote')].filter(Boolean);
  return [...new Set(ps.map((p) => path.resolve(p)))].filter((p) => existe(p));
}
export function argsCodex(cfg = {}, pastas = []) {
  const sandbox = cfg.codexSandbox === 'livre' ? ['--dangerously-bypass-approvals-and-sandbox']
    : ['--sandbox', 'workspace-write', '-c', 'sandbox_workspace_write.network_access=true', ...pastas.flatMap((p) => ['--add-dir', p])];
  return ['exec', '--json', '--skip-git-repo-check', ...sandbox, ...(cfg.modelo ? ['-m', String(cfg.modelo)] : []),
    ...(Array.isArray(cfg.codexArgs) ? cfg.codexArgs.map(String) : []), '-'];
}

export const argsMotor = (motor, cfg, pastas) => (motor.id === 'codex' ? argsCodex(cfg, pastas) : argsClaude(cfg));
export const criarLeitorMotor = (id) => (id === 'codex' ? leitorCodex() : leitorClaude());

// regras que vão no fim de todo pedido feito pelo app (ninguém está olhando a conversa)
export function regrasSemDono(motor, skills) {
  const comum = [
    `- As skills estão em ${skills} (uma pasta por skill, com o SKILL.md): leia o SKILL.md da skill citada antes de começar. A raiz do Dark Shark é ${path.dirname(skills)} e os motores ficam em engines/ nessa raiz.`,
    '- Se o Voice Studio estiver fechado (o narrar sai com código 4), anote em pendencias.md "abra o Voice Studio e clique em Produzir de novo" e pare.',
    '- Nunca envie nada para o YouTube ou qualquer rede, e não marque vídeo como postado: o envio é feito pelo usuário no app.',
    '- No fim, rode "node <skill canal-producao>/tools/lote.mjs status <lote>" nos lotes que mexeu e escreva um resumo curto do que fez e do que ficou pendente.',
  ];
  const pergunta = '- Não pergunte nada ao usuário (ninguém vai responder). Quando precisar de uma decisão dele, siga a opção mais segura, anote a pergunta (e o que escolheu) em pendencias.md na pasta do lote (ou na pasta do canal, se não houver lote) e continue.';
  const proprias = motor.id === 'codex'
    ? ['- Se um comando falhar por permissão (sandbox), anote em pendencias.md o comando e o erro e siga com o resto.']
    : ['- Não use AskUserQuestion.',
      '- Cada chamada de Bash é um comando só, com caminho completo: sem ";", "&&", "|", laços "for" ou variáveis ("P=..."), que o app bloqueia. Não use PowerShell. Para ler, listar e procurar arquivos prefira Read, Glob e Grep.'];
  return `\n\nRegras desta execução: você foi chamado pelo app Dark Shark (${motor.id === 'codex' ? 'codex exec' : 'claude -p'}), sem ninguém acompanhando.\n${[pergunta, ...proprias, ...comum].join('\n')}`;
}
