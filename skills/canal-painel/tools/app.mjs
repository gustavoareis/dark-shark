// Dark Shark: app local (só neste PC) com abas Ideias, Canais, Produção e Painel. Os botões rodam as
// ferramentas das outras skills numa fila de tarefas; o que pede criatividade (roteiros, cenas, publicação, pesquisa)
// vai para o Claude Code em modo não interativo (claude -p). Você só aprova os roteiros e clica em Subir.
//
// Produção automática ("Produzir"): cada vídeo de roteiro aprovado passa por
//   montar (Claude: narração, timing, cenas, stills → "stills-ok") → render (lote.mjs) → publicar (Claude: título,
//   descrição, capas → "publicacao-ok"), e no fim o calendário (lote.mjs calendario, horários do canal.md).
// O Claude trabalha um vídeo por vez e o render roda em paralelo (o vídeo 1 renderiza enquanto o 2 é montado).
// Se o app fechar no meio, "Produzir" de novo continua de onde cada vídeo parou (o estado vem dos arquivos).
//
//   node app.mjs [<pastaDosCanais>] [--porta 3901] [--nao-abrir]
//
// Padrão: ~/canais. Abre http://127.0.0.1:3901 no navegador. Feche com Ctrl+C (as tarefas em andamento param).
// Configuração opcional em <pastaDosCanais>/.painel/config.json:
//   { "porta": 3901, "limiteUploads": 6, "cotaDiaria": 10000, "claude": "claude", "voiceStudio": "http://localhost:3900" }
//   (cotaDiaria: unidades por dia do projeto do Google; mude só se o Google aumentou a sua)
// Os logs das tarefas ficam em <pastaDosCanais>/.painel/tarefas/.
//
// Segurança: escuta só em 127.0.0.1, confere o Host e exige o código da sessão (gerado a cada início) em toda
// chamada; não serve arquivo fora da pasta dos canais. Nada é enviado ao YouTube sem você clicar em "Subir".
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { AQUI, canaisEm, lerCanal, lerJSON, hoje } from './dados.mjs';
import { verificar } from './verificar.mjs';
import { criarLeitor, textoNegadas } from './claude-saida.mjs';
import { lerCota, diaPacifico, zeraEm, CUSTO_ENVIO } from './cota.mjs';

const args = process.argv.slice(2), opts = {}, pos = [];
for (let i = 0; i < args.length; i++) { const a = args[i]; if (!a.startsWith('--')) pos.push(a); else if (a === '--nao-abrir') opts.naoAbrir = true; else opts[a.slice(2)] = args[++i]; }
if (pos[0] === 'ajuda' || opts.ajuda !== undefined) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\nimport')[0]); process.exit(0); }

const RAIZ = path.resolve(pos[0] || path.join(os.homedir(), 'canais'));
fs.mkdirSync(RAIZ, { recursive: true });
const PAINEL = path.join(RAIZ, '.painel'), TAREFAS = path.join(PAINEL, 'tarefas');
fs.mkdirSync(TAREFAS, { recursive: true });
const CFG = { porta: 3901, limiteUploads: 6, claude: 'claude', voiceStudio: process.env.VOICESTUDIO_URL || `http://localhost:${process.env.OMNIVOICE_PORT || 3900}`, ...lerJSON(path.join(PAINEL, 'config.json'), {}) };
CFG.voiceStudio = String(CFG.voiceStudio).replace(/\/$/, '');
process.env.VOICESTUDIO_URL = CFG.voiceStudio;
const COTA = path.join(PAINEL, 'cota.json');
process.env.DARK_SHARK_COTA = COTA; // pesquisa e envio rodados pelo app anotam o gasto da cota do Google aqui // o mesmo endereço para o app, o verificador e as tarefas (voz.mjs e scripts da video-animado herdam)
const PORTA = +(opts.porta || CFG.porta);
const WIN = process.platform === 'win32';
const CODIGO = crypto.randomBytes(18).toString('hex');
const UI = path.resolve(AQUI, '../app');

const SK = path.resolve(AQUI, '../..');
const ferramenta = (s, f) => path.join(SK, s, 'tools', f);
const LOTE = ferramenta('canal-producao', 'lote.mjs'), YT = ferramenta('canal-pesquisa', 'yt.mjs'), YTA = ferramenta('canal-publicacao', 'youtube.mjs');
const VALIDAR = ferramenta('canal-publicacao', 'validar.mjs'), SEMANA = ferramenta('canal-painel', 'semana.mjs');
const { moldeDaFrase, primeiraFrase, MOLDES } = await import(new URL('../../canal-producao/tools/moldes.mjs', import.meta.url))
  .catch(() => ({ moldeDaFrase: () => null, primeiraFrase: (s) => String(s || '').split(/(?<=[.!?])\s/)[0], MOLDES: {} }));

const temClaude = path.isAbsolute(CFG.claude) ? fs.existsSync(CFG.claude) : spawnSync(WIN ? 'where' : 'which', [CFG.claude], { encoding: 'utf8' }).status === 0; // "claude" no PATH ou o caminho completo no config.json

// ---------- utilidades ----------
const ler = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const gravarJSON = (f, o, ind = 2) => { // escreve ao lado e troca: quem lê ao mesmo tempo (render, Claude) nunca vê o arquivo pela metade
  const tmp = `${f}.${process.pid}.tmp`, txt = JSON.stringify(o, null, ind) + '\n';
  fs.writeFileSync(tmp, txt);
  try { fs.renameSync(tmp, f); } catch { fs.writeFileSync(f, txt); fs.rmSync(tmp, { force: true }); }
};
const falado = (t) => String(t || '').split('\n').filter((l) => l.trim() && !l.trim().startsWith('#')).join(' '); // roteiro sem as linhas de comentário
const rel = (de, f) => path.relative(de, f).split(path.sep).join('/');
const dentro = (base, f) => { const r = path.relative(base, f); return r && !r.startsWith('..') && !path.isAbsolute(r); };
const sem = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const slug = (s) => sem(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
class Erro extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }

function pastaCanal(c) {
  const p = path.resolve(RAIZ, String(c || ''));
  if (!c || path.dirname(p) !== RAIZ || !fs.existsSync(p)) throw new Erro(`Canal "${c}" não existe em ${RAIZ}`, 404);
  return p;
}
function pastaLote(canal, lote) {
  const p = path.join(canal, 'lotes', String(lote || ''));
  if (!lote || path.dirname(p) !== path.join(canal, 'lotes') || !fs.existsSync(path.join(p, 'serie.json'))) throw new Erro(`Lote "${lote}" não existe`, 404);
  return p;
}
function abrirNoSistema(alvo) {
  const [c, a] = WIN ? ['cmd', ['/c', 'start', '""', alvo]] : process.platform === 'darwin' ? ['open', [alvo]] : ['xdg-open', [alvo]];
  try { spawn(c, a, { detached: true, stdio: 'ignore', windowsVerbatimArguments: WIN }).unref(); } catch {}
}
function abrirPasta(p) {
  if (WIN) { try { spawn('explorer.exe', [p], { detached: true, stdio: 'ignore' }).unref(); } catch {} } else abrirNoSistema(p);
}

// ---------- canal.md (perfil) ----------
const CAMPOS = ['Nicho', 'Público', 'Formato', 'Persona', 'Voz (Voice Studio)', 'Estilo da voz', 'Tom', 'Frequência', 'Horários', 'Fuso',
  'Conteúdo para crianças (YouTube)', 'Hashtags fixas', 'Palavras-chave do nicho', 'Concorrentes de referência', 'Evitar'];
function lerPerfil(canal) {
  const t = ler(path.join(canal, 'canal.md')), campos = {};
  for (const l of t.split('\n')) { const m = /^-\s*([^:]+?):\s*(.*)$/.exec(l); if (m) campos[m[1].trim()] = m[2].trim(); }
  return { nome: (/^#\s*(.+)/m.exec(t) || [])[1]?.trim() || path.basename(canal), campos };
}
function gravarPerfil(canal, nome, campos) {
  const f = path.join(canal, 'canal.md');
  let linhas = ler(f).split('\n');
  if (!linhas.some((l) => /^#\s/.test(l))) linhas = [`# ${nome || path.basename(canal)}`, ...linhas.filter(Boolean)];
  if (nome) linhas = linhas.map((l) => (/^#\s/.test(l) ? `# ${String(nome).replace(/\n/g, ' ').trim()}` : l));
  for (const [k, v0] of Object.entries(campos || {})) {
    const v = String(v0 ?? '').replace(/\s*\n\s*/g, ' ').trim(), i = linhas.findIndex((l) => new RegExp(`^-\\s*${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:`).test(l));
    if (i >= 0) linhas[i] = `- ${k}: ${v}`;
    else if (v) { // campo novo: depois do último "- Campo:", ou logo abaixo do título
      let j = -1; linhas.forEach((l, x) => { if (/^-\s*[^:]+:/.test(l)) j = x; });
      if (j < 0) j = linhas.findIndex((l) => /^#\s/.test(l));
      linhas.splice(j + 1, 0, `- ${k}: ${v}`);
    }
  }
  fs.writeFileSync(f, linhas.join('\n').replace(/\n*$/, '\n'));
}

// ---------- pauta.md ----------
const CAB_PAUTA = ['| # | Ideia (título provisório) | Gancho (1ª frase) | Formato | Padrão de origem (dado) | Prioridade | Status |', '|---|---|---|---|---|---|---|'];
function lerPautaLinhas(canal) {
  const linhas = ler(path.join(canal, 'pauta.md')).split('\n'), cab = linhas.find((l) => l.trim().startsWith('|') && /prioridade/i.test(l));
  if (!cab) return [];
  const cols = cab.split('|').map(sem), col = (c, nome) => c[cols.findIndex((x) => x.startsWith(nome))]?.trim() || '';
  return linhas.filter((l) => /^\|\s*\d+\s*\|/.test(l)).map((l) => { const c = l.split('|'); return { n: +c[1], ideia: col(c, 'ideia'), gancho: col(c, 'gancho'), formato: col(c, 'formato'), prioridade: col(c, 'prioridade'), status: col(c, 'status') || 'ideia' }; });
}
function adicionarPauta(canal, b) {
  const f = path.join(canal, 'pauta.md'), cel = (s) => String(s ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
  if (!cel(b.ideia)) throw new Erro('Escreva a ideia (um título seu, não o do vídeo de referência).');
  let linhas = ler(f).split('\n');
  if (!linhas.some((l) => /prioridade/i.test(l) && l.trim().startsWith('|'))) linhas = [`# Pauta — ${lerPerfil(canal).nome}`, '', ...CAB_PAUTA, ...(linhas.join('').trim() ? ['', ...linhas] : [])];
  const nums = lerPautaLinhas(canal).map((x) => x.n), n = (nums.length ? Math.max(...nums) : 0) + 1;
  const ini = linhas.findIndex((l) => l.trim().startsWith('|') && /prioridade/i.test(l));
  let fim = ini; while (fim + 1 < linhas.length && linhas[fim + 1].trim().startsWith('|')) fim++;
  linhas.splice(fim + 1, 0, `| ${n} | ${cel(b.ideia)} | ${cel(b.gancho)} | ${cel(b.formato)} | ${cel(b.origem)} | ${cel(b.prioridade || 'média')} | ideia |`);
  fs.writeFileSync(f, linhas.join('\n').replace(/\n*$/, '\n'));
  return n;
}

// ---------- produção: lotes e vídeos ----------
const PROD = ['ideia', 'roteiro', 'aguardando-voz', 'voz-ok', 'timing-ok', 'stills-ok', 'renderizando', 'frames-ok', 'erro'];
const PROGRESSO = { ideia: 0, roteiro: 12, 'aguardando-voz': 22, 'voz-ok': 32, 'timing-ok': 42, 'stills-ok': 55, renderizando: 65, 'frames-ok': 85, pronto: 90, 'publicacao-ok': 96, 'enviado-privado': 100, agendado: 100, postado: 100, erro: 0 };
function roteiroDe(dirV, projeto) {
  const cands = [path.join(dirV, 'work', 'script.txt'), ...(projeto ? [path.join(projeto, 'roteiro.txt'), path.join(projeto, 'roteiro.md')] : [])];
  const f = cands.find((x) => fs.existsSync(x));
  if (f) return { arquivo: f, texto: ler(f), editavel: true };
  if (projeto) { // modos da video-animado que guardam as falas em JSON: mostra, mas edição é no projeto
    for (const j of ['voice/script.json', 'lines.json', 'roteiro.json']) {
      const d = lerJSON(path.join(projeto, j), null); if (!d) continue;
      const falas = (Array.isArray(d) ? d : d.falas || d.lines || d.linhas || d.cenas || []).map((x) => (typeof x === 'string' ? x : x.texto || x.text || x.fala || '')).filter(Boolean);
      if (falas.length) return { arquivo: path.join(projeto, j), texto: falas.join('\n'), editavel: false };
    }
  }
  return null;
}
function videosDoLote(canal, loteDir) {
  const serie = lerJSON(path.join(loteDir, 'serie.json'), { videos: [] }), lote = path.basename(loteDir);
  const pend = ler(path.join(loteDir, 'pendencias.md')).trim();
  return { lote, canal: path.basename(canal), titulo: serie.canal || '', pendencias: pend, videos: (serie.videos || []).map((v) => {
    const d = path.join(loteDir, `${v.id}-${v.slug}`), proj = v.projeto ? path.resolve(loteDir, v.projeto) : null;
    const pub = lerJSON(path.join(d, 'publicacao', 'publicacao.json'), null), yt = lerJSON(path.join(d, 'publicacao', 'youtube.json'), null);
    const qa = lerJSON(path.join(d, 'out', 'qa.json'), null);
    const mp4 = fs.existsSync(path.join(d, 'out')) ? fs.readdirSync(path.join(d, 'out')).find((f) => f.endsWith('.mp4')) : null;
    const pubDir = path.join(d, 'publicacao'), capas = fs.existsSync(pubDir) ? fs.readdirSync(pubDir).filter((f) => /^capa-vertical.*\.(jpg|png)$/i.test(f)).sort() : [];
    let capa = pub?.capa?.vertical ? path.join(d, pub.capa.vertical) : capas[0] ? path.join(pubDir, capas[0]) : null;
    if (!capa) { const c = path.join(d, 'publicacao', 'candidatos.jpg'); if (fs.existsSync(c)) capa = c; }
    const rt = roteiroDe(d, proj), frase = rt ? primeiraFrase(falado(rt.texto)) : '';
    const total = +(/TOTAL = (\d+)/.exec(ler(path.join(d, 'web', 'timing.js'))) || [])[1] || null;
    const frames = fs.existsSync(path.join(d, 'frames')) ? fs.readdirSync(path.join(d, 'frames')).filter((f) => /^f\d{4}\.jpg$/.test(f)).length : 0;
    const status = v.status || 'ideia';
    let progresso = PROGRESSO[status] ?? 0;
    if (status === 'renderizando' && total) progresso = 55 + Math.round(30 * Math.min(frames / total, 1));
    return {
      id: v.id, slug: v.slug, titulo: pub?.titulo || v.titulo || v.slug, formato: v.modo ? `${v.skill}/${v.modo}` : v.skill, status, progresso,
      molde: v.molde || moldeDaFrase(frase) || null, moldeAuto: !v.molde, gancho: frase, roteiroAprovado: !!v.roteiroAprovado,
      roteiro: rt ? { arquivo: rel(canal, rt.arquivo), texto: rt.texto, editavel: rt.editavel, palavras: rt.texto.split('\n').filter((l) => !l.startsWith('#')).join(' ').split(/\s+/).filter(Boolean).length } : null,
      pasta: rel(canal, d), capa: capa && fs.existsSync(capa) ? rel(canal, capa) : null, capas: capas.map((f) => rel(canal, path.join(pubDir, f))),
      mp4: mp4 ? rel(canal, path.join(d, 'out', mp4)) : null, frames: total ? { n: frames, total } : null,
      qa: qa ? { ok: qa.ok, avisos: qa.avisos || [], falhas: qa.falhas || [] } : null,
      pub: pub ? { titulo: pub.youtube?.titulo || pub.titulo || '', descricao: pub.youtube?.descricao || '', tags: pub.youtube?.tags || [], alternativos: pub.titulosAlternativos || [] } : null,
      agendamento: v.agendamento || pub?.agendamento || null, postado: v.postado || null,
      youtube: yt?.id ? { id: yt.id, url: yt.url, publicaEm: yt.publicaEm || null, enviadoEm: yt.enviadoEm || null } : null,
    };
  }) };
}
function lotesDe(canal) {
  const pl = path.join(canal, 'lotes');
  if (!fs.existsSync(pl)) return [];
  return fs.readdirSync(pl).filter((d) => fs.existsSync(path.join(pl, d, 'serie.json'))).sort().reverse().slice(0, 20).map((d) => videosDoLote(canal, path.join(pl, d)));
}

// uploads de hoje: a cota de envio é do projeto do Google Cloud (todos os canais juntos) e zera à meia-noite do Pacífico
function uploadsHoje(canais) {
  const hojePT = diaPacifico();
  let n = 0;
  for (const c of canais) { // só o youtube.json de cada vídeo (barato: não lê frames nem capas)
    const pl = path.join(c, 'lotes'); if (!fs.existsSync(pl)) continue;
    for (const l of fs.readdirSync(pl).sort().reverse().slice(0, 20)) {
      for (const v of lerJSON(path.join(pl, l, 'serie.json'), { videos: [] }).videos || []) {
        const em = lerJSON(path.join(pl, l, `${v.id}-${v.slug}`, 'publicacao', 'youtube.json'), null)?.enviadoEm;
        if (em && diaPacifico(new Date(em)) === hojePT) n++;
      }
    }
  }
  const cota = lerCota(COTA), limite = +CFG.cotaDiaria || cota.limite;
  // unidades da YouTube Data API gastas hoje (estimativa anotada pela pesquisa e pelo envio) e quantos envios ainda cabem
  return { n, limite: CFG.limiteUploads, zeraEm: zeraEm(), unidades: cota.unidades, limiteUnidades: limite, porTipo: cota.porTipo, cabem: Math.max(0, Math.floor((limite - cota.unidades) / CUSTO_ENVIO)) };
}

// ---------- ideias (caçadas do yt.mjs buscar) ----------
function cacadas(canal) {
  const p = path.join(canal, 'pesquisa');
  if (!fs.existsSync(p)) return [];
  return fs.readdirSync(p).filter((f) => /-buscar-.*\.json$/.test(f)).sort().reverse().slice(0, 30).map((f) => {
    const j = lerJSON(path.join(p, f), {}), videos = j.videos || [];
    return { arquivo: f, termos: j.params?.termos || f.replace(/^\d{4}-\d{2}-\d{2}-buscar-|\.json$/g, '').replace(/-/g, ' '), data: f.slice(0, 10), dias: j.params?.['últimos dias'] || null, longos: j.params?.formato === 'todos',
      videos: videos.map((v) => ({ id: v.id, url: v.url, titulo: v.titulo, canal: v.canal, publicado: v.publicado, dias: v.dias, duracaoS: v.duracaoS, views: v.views, inscritos: v.inscritos, viewsDia: v.viewsDia, outlier: v.viewsPorInscrito ?? null })) };
  });
}

// ---------- tarefas (fila) ----------
const tarefas = [];
let seq = 0;
const ANSI = /\x1b\[[0-9;?]*[A-Za-z]/g;
function novaTarefa(t) {
  const id = `${Date.now().toString(36)}-${++seq}`;
  const tf = { id, fila: t.fila || 'producao', titulo: t.titulo, canal: t.canal || null, lote: t.lote || null, ids: t.ids || null, tipo: t.tipo,
    estado: 'na-fila', criada: new Date().toISOString(), inicio: null, fim: null, ultima: '', log: path.join(TAREFAS, id + '.log'), exe: t.exe, args: t.args, cwd: t.cwd, entrada: t.entrada || null, env: t.env || null, claude: !!t.claude, depois: t.depois || null };
  tarefas.push(tf);
  if (tarefas.length > 200) tarefas.splice(0, tarefas.length - 200);
  proxima();
  return tf;
}
const publica = (t) => ({ id: t.id, fila: t.fila, titulo: t.titulo, canal: t.canal, lote: t.lote, ids: t.ids, tipo: t.tipo, estado: t.estado, criada: t.criada, inicio: t.inicio, fim: t.fim, ultima: t.ultima });
function proxima() {
  for (const fila of new Set(tarefas.map((t) => t.fila))) {
    if (tarefas.some((t) => t.fila === fila && t.estado === 'rodando')) continue;
    const t = tarefas.find((x) => x.fila === fila && x.estado === 'na-fila');
    if (t) rodarTarefa(t);
  }
}
function rodarTarefa(t) {
  t.estado = 'rodando'; t.inicio = new Date().toISOString();
  const out = fs.createWriteStream(t.log, { flags: 'a' });
  out.write(`$ ${path.basename(t.exe)} ${t.args.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' ')}\n(em ${t.cwd})\n\n`);
  const usaShell = WIN && t.exe === CFG.claude;
  const a = usaShell ? t.args.map((x) => `"${x.replace(/"/g, '\\"')}"`) : t.args;
  let p;
  try { p = spawn(t.exe, a, { cwd: t.cwd, shell: usaShell, env: { ...process.env, FORCE_COLOR: '0', ...(t.env || {}) }, stdio: [t.entrada ? 'pipe' : 'ignore', 'pipe', 'pipe'] }); }
  catch (e) { out.end(String(e)); t.estado = 'falhou'; t.ultima = String(e.message); t.fim = new Date().toISOString(); proxima(); return; }
  t.proc = p;
  if (t.entrada) { p.stdin.on('error', () => {}); p.stdin.end(t.entrada); }
  const dados = (b) => { out.write(b); const s = b.toString().replace(ANSI, '').split(/[\r\n]+/).map((x) => x.trim()).filter(Boolean); if (s.length) t.ultima = s.at(-1).slice(0, 200); };
  if (t.claude) { // stream-json: o log mostra ao vivo o que o Claude faz; o JSON bruto fica ao lado (<id>.jsonl)
    const bruto = fs.createWriteStream(t.log.replace(/\.log$/, '.jsonl'));
    t.leitor = criarLeitor();
    const texto = (ls) => { if (ls.length) dados(Buffer.from(ls.join('\n') + '\n')); };
    p.stdout.on('data', (b) => { bruto.write(b); texto(t.leitor.ler(b.toString())); });
    p.stdout.on('end', () => { texto(t.leitor.fim()); bruto.end(); });
  } else p.stdout.on('data', dados);
  p.stderr.on('data', dados);
  p.on('error', (e) => { dados(Buffer.from(`\n${e.message}\n`)); });
  p.on('close', (code) => {
    const res = t.leitor?.estado.resultado;
    if (t.estado === 'rodando') t.estado = code === 0 && !res?.erro ? 'ok' : 'falhou';
    if (res?.negadas?.length) out.write(anotarNegadas(t, res.negadas));
    t.fim = new Date().toISOString(); delete t.proc;
    out.end(`\n[fim: ${t.estado}${code != null ? `, código ${code}` : ''}]\n`);
    try { t.depois?.(t); } catch {}
    proxima();
  });
}
// comandos que o Claude não pôde rodar vão para o pendencias.md do lote (ou do canal), que o app mostra no lote
function anotarNegadas(t, negadas) {
  try {
    const pasta = t.canal ? path.join(RAIZ, t.canal, ...(t.lote ? ['lotes', t.lote] : [])) : null;
    const txt = textoNegadas(t.titulo, negadas);
    if (!txt) return '';
    if (pasta && fs.existsSync(pasta)) fs.appendFileSync(path.join(pasta, 'pendencias.md'), txt);
    t.ultima = `permissão negada: ${negadas.length} comando(s) (veja pendencias.md)`;
    return `\n[permissão negada] ${txt}`;
  } catch { return ''; }
}
function pararTarefa(t) {
  if (t.estado === 'na-fila') { t.estado = 'parado'; t.fim = new Date().toISOString(); return; }
  if (t.estado !== 'rodando' || !t.proc) return;
  t.estado = 'parado';
  if (WIN) spawnSync('taskkill', ['/pid', String(t.proc.pid), '/T', '/F']); else t.proc.kill('SIGTERM');
}
// roda um "node <args>" sem travar o app (o servidor continua respondendo enquanto ele trabalha)
function rodarNode(args, cwd) {
  return new Promise((ok) => {
    let saida = '';
    const p = spawn(process.execPath, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, FORCE_COLOR: '0' } });
    p.stdout.on('data', (b) => { saida += b; }); p.stderr.on('data', (b) => { saida += b; });
    p.on('error', (e) => ok({ status: -1, saida: saida + e.message }));
    p.on('close', (status) => ok({ status, saida }));
  });
}
// "lote.mjs status" (ffprobe em cada voz, cópia dos MP4 para videos/) sem travar o app. Um por lote de cada vez: quem
// pede enquanto um roda espera o próximo, que já vê o estado mais novo (pedidos seguidos viram uma rodada só).
const statusLotes = new Map(); // pasta do lote → { rodando, esperando }
function statusDoLote(ld) {
  const s = statusLotes.get(ld);
  if (s) return (s.esperando ||= s.rodando.then(() => { statusLotes.delete(ld); return statusDoLote(ld); }));
  const st = { esperando: null };
  st.rodando = rodarNode([LOTE, 'status', ld], ld).finally(() => { if (statusLotes.get(ld) === st && !st.esperando) statusLotes.delete(ld); });
  statusLotes.set(ld, st);
  return st.rodando;
}
const tarefaNode = (o) => novaTarefa({ ...o, exe: process.execPath });

// ---------- Claude Code em modo não interativo ----------
const FERRAMENTAS_CLAUDE = ['Read', 'Write', 'Edit', 'Glob', 'Grep', 'Skill', 'TodoWrite',
  ...['node', 'npm', 'npx', 'py', 'python', 'python3', 'ffmpeg', 'ffprobe', 'git', 'sh', 'bash', 'ls', 'mkdir', 'cp', 'mv', 'cat', 'find', 'cd', 'grep', 'head', 'tail', 'wc', 'echo', 'du', 'sed -n'].map((c) => `Bash(${c}:*)`)];
const REGRAS_SEM_DONO = `

Regras desta execução: você foi chamado pelo app Dark Shark (claude -p), sem ninguém acompanhando.
- Não use AskUserQuestion. Quando precisar de uma decisão do usuário, siga a opção mais segura, anote a pergunta (e o que escolheu) em pendencias.md na pasta do lote (ou na pasta do canal, se não houver lote) e continue.
- Se o Voice Studio estiver fechado (o narrar sai com código 4), anote em pendencias.md "abra o Voice Studio e clique em Produzir de novo" e pare.
- Nunca envie nada para o YouTube ou qualquer rede, e não marque vídeo como postado: o envio é feito pelo usuário no app.
- Cada chamada de Bash é um comando só, com caminho completo: sem ";", "&&", "|", laços "for" ou variáveis ("P=..."), que o app bloqueia. Não use PowerShell. Para ler, listar e procurar arquivos prefira Read, Glob e Grep.
- No fim, rode "node <skill canal-producao>/tools/lote.mjs status <lote>" nos lotes que mexeu e escreva um resumo curto do que fez e do que ficou pendente.`;
function pedidoClaude(b, canal) {
  const perfil = lerPerfil(canal), nome = perfil.nome;
  switch (b.tipo) {
    case 'novo-lote': {
      const n = Math.min(Math.max(+b.quantidade || 7, 1), 30);
      return `Canal "${nome}" (pasta atual). Use a skill canal-producao para montar um lote novo de ${n} vídeos${b.ideias ? ` com estas ideias da pauta: ${b.ideias}` : ', a partir das ideias de prioridade alta da pauta.md (se faltar ideia, use a skill canal-pesquisa para completar a pauta antes)'}.
Leia o último relatório da semana em pesquisa/ para escolher os moldes de gancho e grave "molde" em cada vídeo do serie.json.
Faça só até os ROTEIROS (passos 1 e 2 da skill): crie lotes/<data de hoje>/serie.json e grave o roteiro de cada vídeo em lotes/<data>/<id>-<slug>/work/script.txt. Depois PARE: não narre, não gere cenas e não renderize. O usuário revisa e aprova cada roteiro no app (o app grava "roteiroAprovado": true no serie.json) e a produção segue sozinha.${b.extra ? `\nPedido do usuário: ${b.extra}` : ''}`;
    }
    case 'continuar': {
      const ld = pastaLote(canal, b.lote), s = lerJSON(path.join(ld, 'serie.json'), { videos: [] });
      const ok = s.videos.filter((v) => v.roteiroAprovado && !['pronto', 'publicacao-ok', 'enviado-privado', 'agendado', 'postado'].includes(v.status)).map((v) => v.id);
      if (!ok.length) throw new Erro('Nenhum vídeo deste lote tem roteiro aprovado e produção por fazer.');
      return `Canal "${nome}" (pasta atual). Continue a produção do lote lotes/${b.lote} com a skill canal-producao, só nos vídeos de roteiro aprovado: ${ok.join(', ')} ("roteiroAprovado": true no serie.json; não mexa no texto aprovado).
Faça a narração, as cenas, o render e o QA de cada um, depois prepare a publicação (skill canal-publicacao: título, descrição, tags, capas A/B/C, validar.mjs) e monte o calendário se ainda não houver agendamento.
Pare quando os vídeos estiverem em "publicacao-ok". NÃO rode "lote.mjs enviar": o usuário sobe pelo app.${b.extra ? `\nPedido do usuário: ${b.extra}` : ''}`;
    }
    case 'montar': {
      const ld = pastaLote(canal, b.lote), v = lerJSON(path.join(ld, 'serie.json'), { videos: [] }).videos.find((x) => x.id === b.ids);
      if (!v) throw new Erro(`Vídeo ${b.ids} não está no lote ${b.lote}`);
      return `Canal "${nome}" (pasta atual). Skill canal-producao, seção "Vídeo a vídeo": produza SÓ o vídeo ${v.id} ("${v.titulo || v.slug}", formato ${v.modo ? `${v.skill}/${v.modo}` : v.skill}) do lote lotes/${b.lote}, até as cenas aprovadas.
O roteiro aprovado está em lotes/${b.lote}/${v.id}-${v.slug}/work/script.txt: não mude o texto.
Faça: o projeto do formato, a narração (work/narracao.txt e "lote.mjs narrar lotes/${b.lote} --ids ${v.id}"), o timing ("lote.mjs timing lotes/${b.lote} --ids ${v.id}"), as cenas e o som pela skill do formato e confira as stills. Quando estiverem boas, grave "status": "stills-ok" neste vídeo no serie.json.${v.status === 'erro' ? `\nO render deste vídeo falhou antes: leia o fim de lotes/${b.lote}/lote.log e corrija a causa antes de marcar "stills-ok".` : ''}
NÃO renderize o vídeo inteiro e NÃO prepare a publicação: o app faz o render e chama a publicação depois.${b.extra ? `\nPedido do usuário: ${b.extra}` : ''}`;
    }
    case 'publicacao':
      return `Canal "${nome}" (pasta atual). Prepare a publicação (skill canal-publicacao, modo lote) dos vídeos ${b.ids || 'prontos (status "pronto")'} do lote lotes/${b.lote}: título, descrição, tags, capas A/B/C e validar.mjs até sair sem erro. Não envie nada: o usuário confere e clica em Subir no app.${b.extra ? `\nPedido do usuário: ${b.extra}` : ''}`;
    case 'pesquisa':
      return `Canal "${nome}" (pasta atual). Use a skill canal-pesquisa para ver as tendências do nicho deste canal agora e atualize a pauta.md com ideias originais priorizadas.${b.extra ? `\nPedido do usuário: ${b.extra}` : ''}`;
    case 'livre':
      if (!String(b.extra || '').trim()) throw new Erro('Escreva o pedido.');
      return `Canal "${nome}" (pasta atual). ${b.extra}`;
    default: throw new Erro('Tipo de pedido desconhecido.');
  }
}

// ---------- produção automática (vídeo a vídeo) ----------
const producoes = new Map(); // "<canal>/<lote>" → { canal, lote, videos: { id: { etapa, erro } }, inicio, fim, parado }
const FEITO = ['publicacao-ok', 'enviado-privado', 'agendado', 'postado'];
const publicaProducao = (p) => ({ canal: p.canal, lote: p.lote, inicio: p.inicio, fim: p.fim, parado: !!p.parado, videos: Object.fromEntries(Object.entries(p.videos).map(([id, x]) => [id, { etapa: x.etapa, erro: x.erro }])) });
const videoDoLote = async (ld, id) => { await statusDoLote(ld); return lerJSON(path.join(ld, 'serie.json'), { videos: [] }).videos.find((v) => v.id === id) || {}; };
function tarefaClaude(o) {
  // DARK_SHARK_SEM_ENVIO: lote.mjs e youtube.mjs recusam enviar, comentar e marcar postado (a regra não fica só no texto do pedido)
  return novaTarefa({ ...o, fila: 'claude', tipo: 'claude', claude: true, exe: CFG.claude, env: { DARK_SHARK_SEM_ENVIO: '1' },
    args: ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits', '--allowedTools', ...FERRAMENTAS_CLAUDE], cwd: o.cwd });
}
const iniciando = new Set(); // lotes entre o clique em Produzir e o começo (o status roda no meio): evita duas produções
async function produzir(canalNome, lote, so) {
  const c = pastaCanal(canalNome), ld = pastaLote(c, lote), chave = `${canalNome}/${lote}`;
  if (iniciando.has(chave) || (producoes.get(chave) && !producoes.get(chave).fim)) throw new Erro('Este lote já está em produção automática. Acompanhe em Tarefas.');
  if (!temClaude) throw new Erro('A produção automática precisa do Claude Code instalado (comando "claude"). Veja Canais → Configuração.');
  iniciando.add(chave);
  try { await statusDoLote(ld); } finally { iniciando.delete(chave); }
  const vids = lerJSON(path.join(ld, 'serie.json'), { videos: [] }).videos.filter((v) => v.roteiroAprovado && !FEITO.includes(v.status) && (!so || so.includes(v.id)));
  if (!vids.length) throw new Erro('Nenhum vídeo deste lote tem roteiro aprovado e produção por fazer.');
  const p = { canal: canalNome, lote, c, ld, inicio: new Date().toISOString(), fim: null, videos: Object.fromEntries(vids.map((v) => [v.id, { etapa: 'na fila', erro: null }])) };
  producoes.set(chave, p);
  const nome = lerPerfil(c).nome;
  const marcar = (id, etapa, erro = null) => { Object.assign(p.videos[id], { etapa, erro }); };
  const terminar = () => {
    if (Object.values(p.videos).some((x) => !['pronto para subir', 'parou', 'parado'].includes(x.etapa))) return;
    const prontos = Object.values(p.videos).some((x) => x.etapa === 'pronto para subir');
    if (prontos && !p.parado) tarefaNode({ fila: 'rapida', tipo: 'calendario', titulo: `Calendário · ${nome} · lote ${lote}`, canal: canalNome, lote, args: [LOTE, 'calendario', ld, '--prontos'], cwd: ld, depois: () => { p.fim = new Date().toISOString(); } });
    else p.fim = new Date().toISOString();
  };
  const falhar = (id, porque) => { marcar(id, 'parou', porque); terminar(); };
  const proximo = (id) => passo(id).catch((e) => falhar(id, `erro no app: ${e.message}`));
  const passo = async (id) => { // decide a etapa pelo status em disco
    if (p.parado) { marcar(id, 'parado'); return terminar(); }
    const v = await videoDoLote(ld, id);
    if (p.parado) { marcar(id, 'parado'); return terminar(); }
    if (FEITO.includes(v.status)) { marcar(id, 'pronto para subir'); return terminar(); }
    if (v.status === 'pronto') return publicar(id);
    if (['stills-ok', 'frames-ok', 'renderizando'].includes(v.status)) return render(id);
    if (v.status === 'erro' && p.videos[id].renderizou) return falhar(id, 'o render falhou (veja o lote.log do lote)');
    return montar(id, v);
  };
  const montar = (id, v) => {
    if (p.videos[id].montou) return falhar(id, `a montagem terminou com o vídeo em "${v.status}" (veja o log da tarefa e o pendencias.md)`);
    p.videos[id].montou = true; marcar(id, 'montando (Claude)');
    tarefaClaude({ titulo: `Montar vídeo ${id} · ${nome} · lote ${lote}`, canal: canalNome, lote, ids: [id], cwd: c, entrada: pedidoClaude({ tipo: 'montar', lote, ids: id }, c) + REGRAS_SEM_DONO,
      depois: (t) => (t.estado === 'parado' ? (marcar(id, 'parado'), terminar()) : proximo(id)) });
  };
  const render = (id) => {
    if (p.videos[id].renderizou) return falhar(id, 'o render falhou (veja lote.log)');
    marcar(id, 'renderizando'); p.videos[id].renderizou = true;
    tarefaNode({ fila: 'producao', tipo: 'render', titulo: `Renderizar ${id} · ${nome} · lote ${lote}`, canal: canalNome, lote, ids: [id], args: [LOTE, 'render', ld, '--ids', id], cwd: ld,
      depois: (t) => (t.estado === 'parado' ? (marcar(id, 'parado'), terminar()) : proximo(id)) });
  };
  const publicar = (id) => {
    if (p.videos[id].publicou) return falhar(id, 'a publicação não ficou pronta (veja o log da tarefa)');
    marcar(id, 'publicação (Claude)'); p.videos[id].publicou = true;
    tarefaClaude({ titulo: `Publicação ${id} · ${nome} · lote ${lote}`, canal: canalNome, lote, ids: [id], cwd: c, entrada: pedidoClaude({ tipo: 'publicacao', lote, ids: id }, c) + REGRAS_SEM_DONO,
      depois: (t) => (t.estado === 'parado' ? (marcar(id, 'parado'), terminar()) : proximo(id)) });
  };
  for (const v of vids) proximo(v.id);
  return publicaProducao(p);
}
function pararProducao(canalNome, lote) {
  const p = producoes.get(`${canalNome}/${lote}`);
  if (!p || p.fim) throw new Erro('Este lote não está em produção automática.');
  p.parado = true;
  for (const t of tarefas) if (t.canal === canalNome && t.lote === lote && (t.estado === 'rodando' || t.estado === 'na-fila')) pararTarefa(t);
  return publicaProducao(p);
}

// ---------- estado geral ----------
function estado() {
  const canais = canaisEm(RAIZ).filter((c) => c !== RAIZ);
  return {
    raiz: RAIZ, hoje: hoje(), claude: temClaude, uploads: uploadsHoje(canais), moldes: Object.fromEntries(Object.entries(MOLDES).map(([k, v]) => [k, v.nome])),
    canais: canais.map((c) => {
      const yt = lerJSON(path.join(c, '.youtube', 'canal.json'), null), diario = lerJSON(path.join(c, 'pesquisa', 'canal-diario.json'), null);
      let resumo = null; try { resumo = lerCanal(c); } catch {}
      return { canal: path.basename(c), ...lerPerfil(c), youtube: yt, logado: fs.existsSync(path.join(c, '.youtube', 'token.json')),
        diario: diario ? { em: diario.em, receita: diario.receita, moeda: diario.moeda } : null, resumo, pauta: lerPautaLinhas(c) };
    }),
    tarefas: tarefas.slice(-60).map(publica).reverse(),
    producoes: [...producoes.values()].map(publicaProducao),
  };
}

// ---------- rotas ----------
async function corpo(req) {
  let n = 0; const partes = [];
  for await (const p of req) { n += p.length; if (n > 2e6) throw new Erro('Pedido grande demais', 413); partes.push(p); }
  if (!n) return {};
  try { return JSON.parse(Buffer.concat(partes).toString('utf8')); } catch { throw new Erro('JSON inválido'); }
}
const ACOES_LOTE = new Set(['status', 'narrar', 'timing', 'render', 'qa', 'enviar', 'calendario', 'postado']);

const rotas = {
  'GET /api/estado': () => estado(),
  'GET /api/tarefas': () => ({ tarefas: tarefas.slice(-60).map(publica).reverse() }),
  'GET /api/tarefa': (q) => { const t = tarefas.find((x) => x.id === q.get('id')); if (!t) throw new Erro('Tarefa não encontrada', 404); const s = ler(t.log); return { ...publica(t), log: s.length > 60000 ? '…\n' + s.slice(-60000) : s }; },
  'POST /api/tarefa/parar': (q, b) => { const t = tarefas.find((x) => x.id === b.id); if (!t) throw new Erro('Tarefa não encontrada', 404); pararTarefa(t); return publica(t); },

  'GET /api/verificar': async () => verificar(RAIZ),
  'POST /api/produzir': (q, b) => (b.parar ? pararProducao(b.canal, b.lote) : produzir(b.canal, b.lote, b.ids ? [].concat(b.ids) : null)),

  'GET /api/diario': (q) => lerJSON(path.join(pastaCanal(q.get('canal')), 'pesquisa', 'canal-diario.json'), null),
  'GET /api/producao': (q) => ({ lotes: (q.get('canal') ? [pastaCanal(q.get('canal'))] : canaisEm(RAIZ).filter((c) => c !== RAIZ)).flatMap(lotesDe) }),
  'GET /api/ideias': (q) => ({ cacadas: cacadas(pastaCanal(q.get('canal'))) }),

  'POST /api/ideias/cacar': (q, b) => {
    const c = pastaCanal(b.canal), termos = String(b.termos || '').trim();
    if (!termos) throw new Erro('Escreva o que caçar.');
    const a = [YT, 'buscar', termos, '--dias', String(+b.dias || 30), '--max', String(Math.min(+b.max || 50, 200)), '--saida', path.join(c, 'pesquisa'), ...(b.longos ? ['--longos'] : [])];
    return publica(tarefaNode({ fila: 'rede', tipo: 'cacar', titulo: `Caçar "${termos}"`, canal: b.canal, args: a, cwd: c }));
  },
  'POST /api/pauta': (q, b) => ({ n: adicionarPauta(pastaCanal(b.canal), b) }),

  'POST /api/canal': (q, b) => {
    const nome = String(b.nome || '').trim(); if (!nome) throw new Erro('Dê um nome ao canal.');
    const s = slug(b.pasta || nome); if (!s) throw new Erro('Nome de pasta inválido.');
    const p = path.join(RAIZ, s); if (fs.existsSync(p)) throw new Erro(`Já existe a pasta ${s}.`);
    fs.mkdirSync(path.join(p, 'pesquisa'), { recursive: true });
    const v = (k) => String(b.campos?.[k] || '').replace(/\s*\n\s*/g, ' ').trim();
    fs.writeFileSync(path.join(p, 'canal.md'), [`# ${nome.replace(/\n/g, ' ')}`, ...CAMPOS.map((k) => `- ${k}: ${v(k)}`)].join('\n') + '\n');
    return { canal: s };
  },
  'PUT /api/canal': (q, b) => { const c = pastaCanal(b.canal); gravarPerfil(c, b.nome, Object.fromEntries(Object.entries(b.campos || {}).filter(([k]) => CAMPOS.includes(k)))); return lerPerfil(c); },
  'POST /api/abrir': (q, b) => { const c = pastaCanal(b.canal), alvo = path.resolve(c, b.caminho || '.'); if (alvo !== c && !dentro(c, alvo)) throw new Erro('Fora da pasta do canal', 403); abrirPasta(fs.existsSync(alvo) && fs.statSync(alvo).isFile() ? path.dirname(alvo) : alvo); return { ok: true }; },

  'GET /api/vozes': async () => {
    const pega = async (r) => { const x = await fetch(CFG.voiceStudio + r, { signal: AbortSignal.timeout(3000) }); if (!x.ok) throw new Error(`HTTP ${x.status}`); const j = await x.json(); return Array.isArray(j) ? j : j.voices || j.profiles || j.data || j.items || []; };
    try {
      const [v, p] = await Promise.allSettled([pega('/v1/audio/voices'), pega('/profiles')]);
      const lista = [...(v.value || []), ...(p.value || [])].map((x) => ({ id: String(x.id ?? x.profile_id ?? x.name), nome: x.name || x.nome || String(x.id ?? x.profile_id) }));
      if (!lista.length && v.status === 'rejected' && p.status === 'rejected') throw v.reason;
      return { ok: true, vozes: [...new Map(lista.map((x) => [x.id, x])).values()] };
    } catch (e) { return { ok: false, erro: `Voice Studio não respondeu em ${CFG.voiceStudio} (${e.message}). Abra o Voice Studio e tente de novo.`, vozes: [] }; }
  },

  'POST /api/youtube': (q, b) => {
    const c = pastaCanal(b.canal), nome = lerPerfil(c).nome;
    if (b.acao === 'login') return publica(tarefaNode({ fila: 'login', tipo: 'login', titulo: `Conectar YouTube: ${nome}`, canal: b.canal, args: [YTA, 'login', c], cwd: c }));
    if (b.acao === 'numeros') {
      const t = tarefaNode({ fila: 'rede', tipo: 'diario', titulo: `Atualizar números: ${nome}`, canal: b.canal, args: [YTA, 'diario', c], cwd: c });
      if (fs.existsSync(path.join(c, 'historico.json'))) tarefaNode({ fila: 'rede', tipo: 'meus', titulo: `Views dos vídeos: ${nome}`, canal: b.canal, args: [YT, 'meus', c], cwd: c });
      return publica(t);
    }
    if (b.acao === 'semana') return publica(tarefaNode({ fila: 'rede', tipo: 'semana', titulo: `Relatório da semana: ${nome}`, canal: b.canal, args: [SEMANA, c], cwd: c }));
    throw new Erro('Ação desconhecida');
  },

  'POST /api/lote/acao': async (q, b) => {
    const c = pastaCanal(b.canal), ld = pastaLote(c, b.lote);
    if (!ACOES_LOTE.has(b.acao)) throw new Erro('Ação desconhecida');
    const extra = [];
    if (b.ids?.length) extra.push('--ids', [].concat(b.ids).join(','));
    if (b.acao === 'calendario') { if (b.inicio && !/^\d{4}-\d{2}-\d{2}$/.test(b.inicio)) throw new Erro('Data de início inválida.'); for (const k of ['inicio', 'yt', 'por-dia', 'pular', 'fuso']) if (b[k]) extra.push('--' + k, String(b[k])); }
    if (b.acao === 'postado') { if (!b.id) throw new Erro('Falta o vídeo'); extra.length = 0; extra.push(String(b.id)); if (b.yt) extra.push('--yt', b.yt); }
    if (b.acao === 'enviar' && b.forcar) extra.push('--forcar'); // QA falhou e o usuário confirmou que conferiu o vídeo
    if (b.acao === 'enviar') {
      // quantos vão subir de fato: os pedidos (ou o lote todo) que estão prontos e ainda não estão no YouTube
      await statusDoLote(ld);
      const pedidos = new Set([].concat(b.ids || [])), u = uploadsHoje(canaisEm(RAIZ).filter((x) => x !== RAIZ));
      const n = videosDoLote(c, ld).videos.filter((v) => (!pedidos.size || pedidos.has(v.id)) && v.status === 'publicacao-ok' && !v.youtube).length;
      if (n && n > u.cabem && !b.mesmoAssim) throw new Erro(`A cota do Google de hoje está em ${u.unidades.toLocaleString('pt-BR')} de ${u.limiteUnidades.toLocaleString('pt-BR')} unidades (cada vídeo com capa gasta ~${CUSTO_ENVIO.toLocaleString('pt-BR')}): cabe${u.cabem === 1 ? '' : 'm'} ${u.cabem} envio(s), e este tem ${n}. Suba menos vídeos agora ou espere zerar às ${new Date(u.zeraEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`, 429);
      if (n && u.n + n > u.limite && !b.mesmoAssim) throw new Erro(`Limite de envios de hoje: ${u.n}/${u.limite} já enviados, e este envio tem ${n} vídeo(s). Zera às ${new Date(u.zeraEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`, 429);
    }
    const NOMES = { status: 'Atualizar status', narrar: 'Narrar', timing: 'Timing', render: 'Renderizar', qa: 'QA', enviar: 'Subir no YouTube', calendario: 'Montar calendário', postado: 'Marcar postado' };
    const rapida = ['status', 'calendario', 'postado'].includes(b.acao);
    return publica(tarefaNode({ fila: rapida ? 'rapida' : b.acao === 'enviar' ? 'envio' : 'producao', tipo: b.acao, titulo: `${NOMES[b.acao]} · ${lerPerfil(c).nome} · lote ${b.lote}${b.ids?.length ? ' #' + [].concat(b.ids).join(',') : b.id ? ' #' + b.id : ''}`,
      canal: b.canal, lote: b.lote, ids: b.ids || null, args: [LOTE, b.acao, ld, ...extra], cwd: ld,
      depois: rapida || b.acao === 'enviar' ? null : () => statusDoLote(ld) }));
  },

  'PUT /api/roteiro': (q, b) => {
    const c = pastaCanal(b.canal), ld = pastaLote(c, b.lote), f = path.resolve(c, String(b.arquivo || ''));
    if (!dentro(ld, f) || !/\.(txt|md)$/.test(f) || !fs.existsSync(f)) throw new Erro('Roteiro não editável aqui', 403);
    fs.writeFileSync(f, String(b.texto ?? '').replace(/\r\n/g, '\n'));
    const s = path.join(ld, 'serie.json'), serie = lerJSON(s, null), v = serie?.videos.find((x) => x.id === b.id);
    if (v && v.roteiroAprovado) { delete v.roteiroAprovado; gravarJSON(s, serie, 1); } // mudou o texto: precisa aprovar de novo
    return { ok: true, molde: moldeDaFrase(primeiraFrase(falado(b.texto))) };
  },
  'POST /api/roteiro/aprovar': (q, b) => {
    const c = pastaCanal(b.canal), ld = pastaLote(c, b.lote), s = path.join(ld, 'serie.json'), serie = lerJSON(s, null);
    if (!Array.isArray(serie?.videos)) throw new Erro('Não consegui ler o serie.json deste lote agora: tente de novo em alguns segundos.', 409);
    const ids = new Set([].concat(b.ids || [])); let n = 0;
    for (const v of serie.videos) if (ids.has(v.id)) { if (b.aprovado === false) delete v.roteiroAprovado; else v.roteiroAprovado = true; if (b.molde !== undefined && ids.size === 1) { if (b.molde) v.molde = b.molde; else delete v.molde; } n++; }
    gravarJSON(s, serie, 1);
    return { n };
  },
  'PUT /api/publicacao': async (q, b) => {
    const c = pastaCanal(b.canal), ld = pastaLote(c, b.lote), s = path.join(ld, 'serie.json'), serie = lerJSON(s, null);
    if (!Array.isArray(serie?.videos)) throw new Erro('Não consegui ler o serie.json deste lote agora: tente de novo em alguns segundos.', 409);
    const v = serie.videos.find((x) => x.id === b.id); if (!v) throw new Erro('Vídeo não encontrado', 404);
    const d = path.join(ld, `${v.id}-${v.slug}`), fp = path.join(d, 'publicacao', 'publicacao.json'), pub = lerJSON(fp, null);
    if (!pub) throw new Erro('Este vídeo ainda não tem publicacao.json (peça ao Claude para preparar a publicação).');
    if (lerJSON(path.join(d, 'publicacao', 'youtube.json'), null)?.id) throw new Erro('Já está no YouTube: mude título, descrição e horário no YouTube Studio.');
    if (b.titulo != null) { pub.titulo = String(b.titulo).trim(); (pub.youtube ||= {}).titulo = pub.titulo; }
    if (b.descricao != null) (pub.youtube ||= {}).descricao = String(b.descricao).replace(/\r\n/g, '\n');
    if (b.tags != null) (pub.youtube ||= {}).tags = [].concat(b.tags).map((t) => String(t).trim()).filter(Boolean);
    if (b.agendamento?.youtube) { pub.agendamento = { youtube: b.agendamento.youtube }; v.agendamento = { youtube: b.agendamento.youtube }; }
    if (b.capa) {
      const nova = path.resolve(c, b.capa); if (!dentro(path.join(d, 'publicacao'), nova) || !fs.existsSync(nova)) throw new Erro('Capa inválida');
      const todas = fs.readdirSync(path.join(d, 'publicacao')).filter((f) => /^capa-vertical.*\.(jpg|png)$/i.test(f)).map((f) => `publicacao/${f}`);
      const r = rel(d, nova), hz = r.replace('capa-vertical', 'capa-horizontal');
      pub.capa = { ...(pub.capa || {}), vertical: r, variantes: todas.filter((x) => x !== r) };
      if (fs.existsSync(path.join(d, hz))) pub.capa.horizontal = hz;
    }
    gravarJSON(fp, pub); gravarJSON(s, serie, 1);
    const val = await rodarNode([VALIDAR, d], d);
    statusDoLote(ld); // a tela não precisa esperar
    return { ok: val.status === 0, validacao: val.saida.trim().split('\n').slice(-12).join('\n') };
  },

  'POST /api/claude': (q, b) => {
    const c = pastaCanal(b.canal), pedido = pedidoClaude(b, c) + REGRAS_SEM_DONO;
    if (b.soTexto || !temClaude) return { claude: false, pedido, pasta: c };
    const ld = b.lote ? pastaLote(c, b.lote) : null;
    const NOMES = { 'novo-lote': 'Novo lote (roteiros)', continuar: 'Continuar produção', montar: 'Montar vídeo', publicacao: 'Preparar publicação', pesquisa: 'Pesquisar tendências', livre: 'Pedido ao Claude' };
    return publica(tarefaClaude({ titulo: `${NOMES[b.tipo]} · ${lerPerfil(c).nome}${b.lote ? ' · lote ' + b.lote : ''}`, canal: b.canal, lote: b.lote || null, cwd: c, entrada: pedido,
      depois: () => { if (ld) statusDoLote(ld); else for (const l of lotesDe(c).slice(0, 2)) statusDoLote(path.join(c, 'lotes', l.lote)); } }));
  },
};

// ---------- servidor ----------
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8' };
function servirArquivo(req, res, f) {
  const st = fs.statSync(f), tipo = TIPOS[path.extname(f).toLowerCase()] || 'application/octet-stream';
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
  if (m) {
    const ini = m[1] ? +m[1] : st.size - +m[2], fim = m[1] && m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
    if (ini >= st.size || ini < 0) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
    res.writeHead(206, { 'Content-Type': tipo, 'Content-Range': `bytes ${ini}-${fim}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': fim - ini + 1, 'Cache-Control': 'no-cache' });
    return fs.createReadStream(f, { start: ini, end: fim }).pipe(res);
  }
  res.writeHead(200, { 'Content-Type': tipo, 'Content-Length': st.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' });
  fs.createReadStream(f).pipe(res);
}
const HOSTS = new Set([`127.0.0.1:${PORTA}`, `localhost:${PORTA}`]);
const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORTA}`);
  const json = (s, o) => { res.writeHead(s, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
  try {
    if (!HOSTS.has(req.headers.host)) throw new Erro('Host não permitido', 403);
    if (url.pathname === '/' || url.pathname === '/index.html') {
      const html = ler(path.join(UI, 'index.html')).replace('__CODIGO__', CODIGO);
      res.writeHead(200, { 'Content-Type': TIPOS['.html'], 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'self'; img-src 'self' https://i.ytimg.com https://yt3.ggpht.com https://yt3.googleusercontent.com data:; media-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'" });
      return res.end(html);
    }
    if (/^\/(app\.js|app\.css|icone\.png|logo\.png)$/.test(url.pathname)) return servirArquivo(req, res, path.join(UI, url.pathname.slice(1)));
    if (url.pathname === '/arquivo') { // capas, MP4: só dentro da pasta dos canais
      if (url.searchParams.get('k') !== CODIGO) throw new Erro('Código da sessão inválido: recarregue a página', 403);
      const f = path.resolve(RAIZ, url.searchParams.get('f') || '');
      if (!dentro(RAIZ, f) || f.startsWith(PAINEL + path.sep) || /[\\/]\.youtube[\\/]|client_secret|key\.txt|token/i.test(f) || !fs.existsSync(f) || !fs.statSync(f).isFile()) throw new Erro('Arquivo não encontrado', 404);
      return servirArquivo(req, res, f);
    }
    if (url.pathname.startsWith('/api/')) {
      if (req.headers['x-painel'] !== CODIGO) throw new Erro('Código da sessão inválido: recarregue a página (o app foi reiniciado?)', 403);
      const r = rotas[`${req.method} ${url.pathname}`];
      if (!r) throw new Erro('Rota não existe', 404);
      const b = req.method === 'GET' ? {} : await corpo(req);
      return json(200, await r(url.searchParams, b));
    }
    throw new Erro('Não encontrado', 404);
  } catch (e) {
    if (!(e instanceof Erro)) console.error(e);
    if (!res.headersSent) json(e.status || 500, { erro: e.message });
  }
});
servidor.on('error', (e) => {
  if (e.code === 'EADDRINUSE') { console.log(`A porta ${PORTA} já está em uso: o app provavelmente já está aberto. Abrindo http://127.0.0.1:${PORTA} (se não for ele, use --porta 3902).`); if (!opts.naoAbrir) abrirNoSistema(`http://127.0.0.1:${PORTA}`); process.exit(0); }
  throw e;
});
servidor.listen(PORTA, '127.0.0.1', () => {
  const end = `http://127.0.0.1:${PORTA}`;
  console.log(`Dark Shark em ${end}\nCanais: ${RAIZ}\nClaude Code: ${temClaude ? 'achado (os botões de roteiro/publicação rodam sozinhos)' : 'não achado no PATH (o app mostra o pedido para você colar no Claude)'}\nCtrl+C para fechar.`);
  if (!opts.naoAbrir) abrirNoSistema(end);
});
const sair = () => { for (const t of tarefas) if (t.estado === 'rodando') pararTarefa(t); process.exit(0); };
process.on('SIGINT', sair); process.on('SIGTERM', sair);
