// Verificador: confere tudo o que as skills precisam neste PC e diz como resolver o que falta.
//
//   node verificar.mjs [<pastaDosCanais>] [--json]
//
// Padrão: ~/canais. Sai com código 1 se faltar algo obrigatório. O app (Dark Shark) mostra o mesmo
// resultado na aba Canais, em "Configuração".
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { escolherMotor, MOTORES } from './motor.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SKILLS = path.resolve(AQUI, '../..'); // a pasta skills/ do repositório (ou ~/.claude/skills / ~/.agents/skills, se copiada)
const WIN = process.platform === 'win32';
const VELHAS = ['free-voice', 'cartoon-short', 'low-poly-short-generico', 'low-poly-short-mago', 'videos-animados', 'pesquisa-tendencias', 'publicacao', 'producao-em-serie'];

const ler = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const real = (p) => { try { return fs.realpathSync.native(p); } catch { return null; } };
const tem = (cmd) => (path.isAbsolute(cmd) ? fs.existsSync(cmd) : spawnSync(WIN ? 'where' : 'which', [cmd], { encoding: 'utf8' }).status === 0);
const versao = (cmd, a = ['-version']) => { const r = spawnSync(cmd, a, { encoding: 'utf8' }); return r.status === 0 ? (r.stdout || r.stderr).split('\n')[0].trim() : null; };

// cada item: { grupo, nome, ok, obrigatorio, detalhe, como }
const INSTALADOR = process.platform === 'win32' ? 'instalar.ps1' : 'instalar.sh (bash instalar.sh)';
export async function verificar(raiz = path.join(os.homedir(), 'canais')) {
  const itens = [], add = (grupo, nome, ok, detalhe, como, obrigatorio = true) => itens.push({ grupo, nome, ok: !!ok, obrigatorio, detalhe: detalhe || '', como: ok ? '' : como || '' });

  // ---------- programas ----------
  const nodeMaior = +process.versions.node.split('.')[0];
  add('Programas', 'Node 20 ou mais novo', nodeMaior >= 20, `node ${process.versions.node}`, 'Instale o Node LTS: winget install OpenJS.NodeJS.LTS');
  const ff = versao('ffmpeg'), fp = versao('ffprobe');
  add('Programas', 'ffmpeg e ffprobe', ff && fp, ff ? ff.replace(/ Copyright.*/, '') : 'não achado no PATH', 'Instale: winget install Gyan.FFmpeg (e abra um terminal novo)');
  let cfg = {}; try { cfg = JSON.parse(fs.readFileSync(path.join(raiz, '.painel', 'config.json'), 'utf8')); } catch {} // o mesmo do app
  const motor = escolherMotor(cfg, tem), nomes = motor.instalados.map((id) => MOTORES[id].programa);
  add('Programas', 'IA dos botões do app (Claude Code ou Codex)', motor.achado,
    motor.achado ? `${nomes.join(' e ')} ${nomes.length > 1 ? 'achados' : 'achado'}; o app usa o ${motor.programa}` : (cfg.motor && cfg.motor !== 'auto' && motor.instalados.length ? `o config.json pede o ${motor.programa} (comando "${motor.exe}"), que não foi achado` : 'nem claude nem codex no PATH'),
    `Sem um deles os botões do app que escrevem roteiro e publicação só mostram o pedido para colar. Instale um: ${MOTORES.claude.instalar} (Claude Code) ou ${MOTORES.codex.instalar} (Codex). Para escolher qual o app usa, ponha "motor": "claude" ou "codex" em ${path.join(raiz, '.painel', 'config.json')}.`, false);
  const pyVenv = path.join(os.homedir(), '.video-skills', 'venv', ...(WIN ? ['Scripts', 'python.exe'] : ['bin', 'python']));
  add('Programas', 'Whisper local (~/.video-skills)', fs.existsSync(pyVenv), fs.existsSync(pyVenv) ? 'instalado' : 'não instalado',
    `Obrigatório só para a skill video-animado; nos outros formatos deixa o tempo da legenda exato. Instale: py "${path.join(SKILLS, 'video-animado', 'comum', 'preparar.py')}"`, false);

  // ---------- skills ligadas ao Claude Code (~/.claude/skills) e ao Codex (~/.agents/skills) ----------
  const destino = path.join(os.homedir(), '.claude', 'skills');
  const nossas = fs.readdirSync(SKILLS, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(SKILLS, d.name, 'SKILL.md'))).map((d) => d.name);
  const repoReal = real(SKILLS);
  const pastas = [['claude', destino, '~/.claude/skills'], ['codex', path.join(os.homedir(), '.agents', 'skills'), '~/.agents/skills']]
    .filter(([id, d]) => motor.instalados.includes(id) || fs.existsSync(d) || (id === 'claude' && !motor.instalados.length)); // só as das IAs deste PC
  for (const [id, d, mostra] of pastas) {
    const nome = `Skills no ${MOTORES[id].programa} (${mostra})`;
    if (repoReal && real(d) === repoReal) { add('Skills', nome, true, `rodando direto de ${mostra}`); continue; }
    const fora = nossas.filter((n) => real(path.join(d, n)) !== real(path.join(SKILLS, n)));
    add('Skills', nome, !fora.length, fora.length ? `${fora.length} skill(s) faltando ou copiadas (desatualizadas): ${fora.join(', ')}` : `${nossas.length} skills, sempre em dia com o repositório`,
      `Rode o ${INSTALADOR} na raiz do repositório (liga as skills no Claude Code e no Codex e troca as cópias por links).`);
  }
  const velhas = VELHAS.filter((n) => fs.existsSync(path.join(destino, n)));
  if (velhas.length) add('Skills', 'Skills de versões antigas', false, velhas.join(', '), `Rode o ${INSTALADOR}: ele tira essas pastas (guarda uma cópia em ~/.claude/skills-backup).`, false);

  // ---------- Voice Studio ----------
  const vs = String(process.env.VOICESTUDIO_URL || cfg.voiceStudio || `http://localhost:${process.env.OMNIVOICE_PORT || 3900}`).replace(/\/$/, '');
  let vsOk = false;
  try { vsOk = (await fetch(vs + '/v1/audio/voices', { signal: AbortSignal.timeout(2500) })).ok; } catch {}
  add('Voz', 'Voice Studio aberto', vsOk, vsOk ? `respondendo em ${vs}` : `não respondeu em ${vs}`, `Abra o Voice Studio (${process.platform === 'win32' ? 'Menu Iniciar' : process.platform === 'darwin' ? 'Aplicativos' : 'menu de aplicativos'}). Ele precisa estar aberto enquanto os vídeos são narrados. Download: https://voicestudio.sh/pt-BR/`);

  // ---------- YouTube ----------
  const chave = process.env.YOUTUBE_API_KEY || ler(path.join(SKILLS, 'canal-pesquisa', 'key.txt')).trim();
  add('YouTube', 'Chave da YouTube Data API (pesquisa)', chave, chave ? 'configurada' : 'faltando',
    `Crie a chave (passo a passo em docs/primeiro-uso.md) e salve em ${path.join(SKILLS, 'canal-pesquisa', 'key.txt')}`);
  const secret = [process.env.YOUTUBE_CLIENT_SECRET, path.join(SKILLS, 'canal-publicacao', 'client_secret.json')].filter(Boolean).find((f) => fs.existsSync(f));
  add('YouTube', 'Cliente OAuth (subir vídeos e métricas)', secret, secret ? 'configurado' : 'faltando',
    `Crie o cliente "App para computador" (docs/primeiro-uso.md) e salve o JSON em ${path.join(SKILLS, 'canal-publicacao', 'client_secret.json')}`);

  // ---------- canais ----------
  const canais = fs.existsSync(raiz) ? fs.readdirSync(raiz, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.') && fs.existsSync(path.join(raiz, d.name, 'canal.md'))).map((d) => d.name) : [];
  add('Canais', `Pasta dos canais (${raiz})`, canais.length, canais.length ? `${canais.length} canal(is): ${canais.join(', ')}` : 'nenhum canal ainda', 'Crie o primeiro canal no app (aba Canais → + Novo canal) ou peça ao Claude Code ou ao Codex: "cria o canal X".');
  let pw = false;
  try { createRequire(path.join(raiz, 'x.js')).resolve('playwright'); pw = true; } catch {}
  add('Canais', 'Playwright (render dos vídeos)', pw, pw ? 'instalado na pasta dos canais' : 'ainda não instalado',
    `Instala sozinho no primeiro vídeo. Para adiantar: cd "${raiz}"; npm i playwright; npx playwright install chromium-headless-shell`, false);
  for (const c of canais) {
    const t = ler(path.join(raiz, c, 'canal.md')), campo = (re) => (re.exec(t)?.[1] || '').trim();
    const nome = /^#\s*(.+)/m.exec(t)?.[1]?.trim() || c;
    const voz = campo(/^-[ \t]*Voz[^:\n]*:[ \t]*(.*)$/im), kids = campo(/^-[ \t]*Conte[uú]do para crian[cç]as[^:\n]*:[ \t]*(.*)$/im), hor = campo(/^-[ \t]*Hor[aá]rios?[^:\n]*:[ \t]*(.*)$/im);
    const faltam = [!voz && 'voz do Voice Studio', !/^(sim|n[aã]o)\b/i.test(kids) && '"conteúdo para crianças" (sim ou não)', !/\d{1,2}[:h]\d{2}/.test(hor) && 'horário de postagem'].filter(Boolean);
    add(`Canal: ${nome}`, 'Perfil (canal.md)', !faltam.length, faltam.length ? `falta ${faltam.join(', ')}` : 'completo', 'No app: Canais → Editar perfil.');
    const logado = fs.existsSync(path.join(raiz, c, '.youtube', 'token.json'));
    add(`Canal: ${nome}`, 'YouTube conectado', logado, logado ? 'conectado' : 'não conectado', 'No app: Canais → Conectar YouTube (precisa do cliente OAuth acima).', false);
  }
  return { raiz, skills: SKILLS, itens, ok: itens.every((i) => i.ok || !i.obrigatorio), faltam: itens.filter((i) => !i.ok && i.obrigatorio).length, avisos: itens.filter((i) => !i.ok && !i.obrigatorio).length };
}

// linha de comando
const real_ = (p) => { try { return fs.realpathSync(p); } catch { return p; } };
if (process.argv[1] && real_(process.argv[1]) === real_(fileURLToPath(import.meta.url))) { // rodado direto (também pelo link em ~/.claude/skills ou ~/.agents/skills)
  const args = process.argv.slice(2), raiz = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(os.homedir(), 'canais'));
  const r = await verificar(raiz);
  if (args.includes('--json')) { console.log(JSON.stringify(r, null, 1)); process.exit(r.ok ? 0 : 1); }
  let grupo = '';
  for (const i of r.itens) {
    if (i.grupo !== grupo) { grupo = i.grupo; console.log(`\n${grupo}`); }
    console.log(`  ${i.ok ? '[ok]' : i.obrigatorio ? '[FALTA]' : '[aviso]'} ${i.nome}: ${i.detalhe}`);
    if (!i.ok && i.como) console.log(`         → ${i.como}`);
  }
  console.log(`\n${r.ok ? 'Tudo pronto para produzir.' : `${r.faltam} item(ns) obrigatório(s) faltando.`}${r.avisos ? ` ${r.avisos} aviso(s).` : ''}`);
  process.exit(r.ok ? 0 : 1);
}
