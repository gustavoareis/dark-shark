// Gera narração pela API local do Voice Studio (http://localhost:3900, só com o app aberto neste PC).
//
//   node voz.mjs saude                                           o Voice Studio está respondendo?
//   node voz.mjs vozes                                           lista vozes e perfis (o usuário escolhe uma vez; vai no canal.md)
//   node voz.mjs gerar <texto.txt> <saida.wav> [--voz <id>] [--idioma pt] [--estilo "<instrução>"] [--modelo <engine>] [--velocidade 1] [--pausa 0.35]
//
// Endereço: variável VOICESTUDIO_URL (padrão http://localhost:3900; o app usa a porta de OMNIVOICE_PORT se ela foi mudada).
// O texto vai em blocos de até ~700 caracteres (--bloco), cortados no fim de frases e juntados em ordem, sem mexer na voz:
// um pedido grande demais passa do limite de 5 min de processamento do Voice Studio e volta 503.
// Depois, o Whisper local acha o fim de cada frase e abre o silêncio até a pausa (--pausa s depois do ponto, +0,1 s no fim
// da linha, o dobro entre parágrafos), para a voz não emendar uma frase na outra. --pausa 0 = sem pausas extras.
//   node voz.mjs pausas <voz.wav> <texto.txt> [<saida.wav>] [--pausa 0.35]   abre as pausas numa voz que já existe
// Sai com código 4 se o Voice Studio não estiver aberto.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const BASE = (process.env.VOICESTUDIO_URL || `http://localhost:${process.env.OMNIVOICE_PORT || 3900}`).replace(/\/$/, '');
const args = process.argv.slice(2), cmd = args[0], opts = {}, pos = [];
for (let i = 1; i < args.length; i++) { if (args[i].startsWith('--')) opts[args[i].slice(2)] = args[++i]; else pos.push(args[i]); }
const sair = (m, c = 1) => { console.error(m); process.exit(c); };
const FECHADO = `O Voice Studio não respondeu em ${BASE}. Abra o app neste PC (a API local só funciona com ele aberto) e rode de novo.`;

async function req(rota, init = {}, ms = 15e3) {
  try { return await fetch(BASE + rota, { ...init, signal: AbortSignal.timeout(ms) }); }
  catch (e) { if (/abort|timeout/i.test(e.name + e.message) && ms > 60e3) throw new Error(`a geração passou de ${Math.round(ms / 60e3)} min`); sair(FECHADO, 4); }
}

async function saude() {
  const r = await req('/v1/audio/voices');
  console.log(r.ok ? `Voice Studio respondendo em ${BASE}` : `Voice Studio respondeu ${r.status} em ${BASE}`);
  if (!r.ok) process.exit(1);
}

async function vozes() {
  for (const [titulo, rota] of [['Vozes', '/v1/audio/voices'], ['Perfis (clonadas/criadas)', '/profiles']]) {
    const r = await req(rota); if (!r.ok) { console.log(`${titulo}: ${r.status}`); continue; }
    const j = await r.json().catch(() => null), lista = Array.isArray(j) ? j : j?.voices || j?.profiles || j?.data || j?.items || [];
    console.log(`\n## ${titulo} (${lista.length})`);
    for (const v of lista) console.log(`- ${v.id ?? v.profile_id ?? v.name}${v.name && v.id ? ` — ${v.name}` : ''}${v.language || v.lang ? ` (${v.language || v.lang})` : ''}${v.engine ? ` [${v.engine}]` : ''}`);
  }
}

function partes(texto, max = +(opts.bloco || 700)) { // blocos pequenos: pedido grande demais passa de 5 min no Voice Studio e é abandonado (503)
  const out = []; let atual = '';
  for (const frase of texto.match(/[^.!?…\n]+[.!?…]*\s*|\n+/g) || [texto]) {
    if ((atual + frase).length > max && atual.trim()) { out.push(atual.trim()); atual = ''; }
    atual += frase;
  }
  if (atual.trim()) out.push(atual.trim());
  return out;
}

async function audioDaResposta(r) { // a doc não fixa o formato da resposta: aceita bytes de áudio ou JSON com base64/url/caminho
  const tipo = r.headers.get('content-type') || '';
  if (!/json/.test(tipo)) return Buffer.from(await r.arrayBuffer());
  const j = await r.json();
  const b64 = j.audio || j.data || j.audio_base64 || j.b64_json;
  if (typeof b64 === 'string' && b64.length > 100) return Buffer.from(b64.replace(/^data:[^,]+,/, ''), 'base64');
  const url = j.url || j.audio_url, arq = j.path || j.file || j.output_path;
  if (url) { const a = await req(url.startsWith('http') ? url.slice(BASE.length) : url, {}, 120e3); return Buffer.from(await a.arrayBuffer()); }
  if (arq && fs.existsSync(arq)) return fs.readFileSync(arq);
  throw new Error('resposta do Voice Studio em formato desconhecido: ' + JSON.stringify(j).slice(0, 300));
}

// ---------- pausas entre frases ----------
// O Voice Studio lê o texto inteiro de uma vez (rápido e natural), mas costuma emendar uma frase na outra. Aqui o Whisper
// local (skill video-animado) acha onde cada palavra termina e, no fim de cada frase, o silêncio é aberto até a pausa
// pedida: --pausa s depois do ponto, +0,1 s no fim da linha, o dobro entre parágrafos. Só entra silêncio; a voz fica igual.
const norm = (w) => w.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');
function alvosDePausa(texto, pausa) { // uma entrada por palavra falada: pausa desejada depois dela (0 = nenhuma)
  const out = [], pars = texto.split(/\n\s*\n/);
  pars.forEach((par, ip) => {
    const linhas = par.split('\n').map((l) => l.trim()).filter(Boolean);
    linhas.forEach((linha, il) => {
      const ws = linha.replace(/\[[^\]]*\]/g, ' ').replace(/[*#<>_]/g, '').split(/\s+/).filter(norm);
      ws.forEach((w, iw) => {
        let p = /[.!?…:]["”']?$/.test(w) ? pausa : 0;
        if (iw === ws.length - 1) p = il === linhas.length - 1 && ip < pars.length - 1 ? pausa * 2 : pausa + 0.1;
        out.push(p);
      });
    });
  });
  if (out.length) out[out.length - 1] = 0;
  return out;
}
function whisper() {
  const home = os.homedir(), win = process.platform === 'win32';
  const py = process.env.VIDEO_SKILLS_PY || path.join(home, '.video-skills', 'venv', ...(win ? ['Scripts', 'python.exe'] : ['bin', 'python']));
  const dirs = [process.env.VIDEOS_ANIMADOS_DIR, path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '../../engines/animado'), ...['.claude', '.agents'].map((a) => path.join(home, a, 'skills', 'video-animado'))].filter(Boolean); // Claude Code ou Codex
  const vl = dirs.map((d) => path.join(d, 'comum', 'vozlocal.py')).find((f) => fs.existsSync(f));
  return fs.existsSync(py) && vl ? { py, vl } : null;
}
function duracao(f) { return +spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim(); }
const ff = (a) => spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { encoding: 'utf8', maxBuffer: 64e6 });

function porPausas(wav, texto, pausa, tmp) { // abre as pausas em wav (no lugar); devolve um resumo ou o motivo de não ter mexido
  const w = whisper(); if (!w) return 'Whisper local não encontrado (skill video-animado); a voz ficou sem as pausas extras';
  const tx = path.join(tmp, 'texto.txt'), js = path.join(tmp, 'palavras.json');
  fs.writeFileSync(tx, texto);
  const r = spawnSync(w.py, [w.vl, 'palavras', wav, '--texto', tx, '--saida', js], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
  if (r.status || !fs.existsSync(js)) return 'Whisper falhou; a voz ficou sem as pausas extras ' + (r.stderr || '').trim().split('\n').slice(-1)[0];
  const ws = JSON.parse(fs.readFileSync(js, 'utf8')), alvo = alvosDePausa(texto, pausa);
  if (ws.length !== alvo.length) return `Whisper alinhou ${ws.length} de ${alvo.length} palavras; a voz ficou sem as pausas extras`;
  const total = duracao(wav), cortes = [];
  for (let i = 0; i < ws.length - 1; i++) {
    if (!alvo[i]) continue;
    const vao = Math.max(0, ws[i + 1].s - ws[i].e), falta = alvo[i] - vao;
    if (falta < 0.04) continue;
    cortes.push({ t: vao > 0.02 ? (ws[i].e + ws[i + 1].s) / 2 : ws[i].e, add: falta });
  }
  if (!cortes.length) return 'as pausas já estavam no tamanho certo';
  const pts = [0, ...cortes.map((c) => c.t), total], n = pts.length - 1, F = 0.008;
  let fil = `[0:a]asplit=${n}${Array.from({ length: n }, (_, i) => `[s${i}]`).join('')};`;
  for (let i = 0; i < n; i++) {
    const d = pts[i + 1] - pts[i], add = cortes[i]?.add || 0;
    fil += `[s${i}]atrim=start=${pts[i].toFixed(4)}:end=${pts[i + 1].toFixed(4)},asetpts=PTS-STARTPTS`
      + (i ? `,afade=t=in:d=${F}` : '') + (add ? `,afade=t=out:st=${Math.max(0, d - F).toFixed(4)}:d=${F},apad=pad_dur=${add.toFixed(3)}` : '') + `[a${i}];`;
  }
  fil += Array.from({ length: n }, (_, i) => `[a${i}]`).join('') + `concat=n=${n}:v=0:a=1[out]`;
  const saida = path.join(tmp, 'com-pausas.wav');
  const f = ff(['-i', wav, '-filter_complex', fil, '-map', '[out]', '-c:a', 'pcm_s16le', saida]);
  if (f.status) return 'ffmpeg falhou ao abrir as pausas; a voz ficou sem elas: ' + f.stderr.slice(0, 300);
  fs.copyFileSync(saida, wav);
  return `${cortes.length} pausas abertas (+${cortes.reduce((a, c) => a + c.add, 0).toFixed(1)} s)`;
}

async function gerar() {
  const [entrada, saida] = pos;
  if (!entrada || !saida) sair('Uso: gerar <texto.txt> <saida.wav> [--voz <id>] [--idioma pt] [--estilo "..."] [--pausa 0.35]');
  const texto = fs.readFileSync(entrada, 'utf8').trim();
  if (!texto) sair(`${entrada} está vazio.`);
  if (/[#*<>\[\]]/.test(texto)) console.log('AVISO: o texto tem #, *, <, > ou colchetes; o Voice Studio pode ler isso em voz alta.');
  const pausa = opts.pausa === undefined ? 0.35 : +opts.pausa;
  if (!(pausa >= 0)) sair('--pausa precisa ser um número de segundos (ex.: 0.35; 0 = sem pausas extras).');
  await saude();
  const blocos = partes(texto), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'voz-')), arqs = [];
  for (const [i, b] of blocos.entries()) {
    const corpo = { model: opts.modelo || 'omnivoice', input: b, voice: opts.voz || 'default', response_format: 'wav', language: opts.idioma || 'pt' };
    if (opts.estilo) corpo.instruct = opts.estilo;
    if (opts.velocidade) corpo.speed = +opts.velocidade;
    process.stdout.write(`  parte ${i + 1}/${blocos.length} (${b.length} caracteres)... `);
    const t0 = Date.now();
    const r = await req('/v1/audio/speech', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer local' }, body: JSON.stringify(corpo) }, 30 * 60e3);
    if (!r.ok) { const e = await r.text().catch(() => ''); sair(`\nVoice Studio recusou (${r.status}): ${e.slice(0, 400)}`); }
    const f = path.join(tmp, `p${String(i).padStart(3, '0')}.wav`);
    fs.writeFileSync(f, await audioDaResposta(r)); arqs.push(f);
    console.log(`ok em ${Math.round((Date.now() - t0) / 1000)} s`);
  }
  fs.mkdirSync(path.dirname(path.resolve(saida)), { recursive: true });
  let r;
  if (arqs.length === 1) r = ff(['-i', arqs[0], '-c:a', 'pcm_s16le', saida]); // normaliza o contêiner (mp3/ogg disfarçado vira wav), sem filtro
  else {
    const lista = path.join(tmp, 'lista.txt');
    fs.writeFileSync(lista, arqs.map((a) => `file '${a.replace(/\\/g, '/')}'`).join('\n'));
    r = ff(['-f', 'concat', '-safe', '0', '-i', lista, '-c:a', 'pcm_s16le', saida]);
  }
  if (r.status) sair('ffmpeg falhou: ' + r.stderr);
  if (pausa > 0) console.log('  pausas: ' + porPausas(saida, texto, pausa, tmp));
  fs.rmSync(tmp, { recursive: true, force: true });
  const d = duracao(saida);
  const palavras = texto.split(/\s+/).length, est = palavras / 2.8;
  console.log(`${saida}: ${d.toFixed(1)} s (estimado ${est.toFixed(0)} s para ${palavras} palavras)${d > est * 1.2 ? ' · ATENÇÃO: mais de 20 % mais longa' : d < est * 0.8 ? ' · ATENÇÃO: mais de 20 % mais curta' : ''}`);
}

async function pausas() { // abre as pausas numa voz já gerada (sem chamar o Voice Studio)
  const [wav, entrada, saida] = pos;
  if (!wav || !entrada) sair('Uso: pausas <voz.wav> <texto.txt> [<saida.wav>] [--pausa 0.35]');
  const destino = saida || wav; if (destino !== wav) fs.copyFileSync(wav, destino);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'voz-'));
  console.log('pausas: ' + porPausas(destino, fs.readFileSync(entrada, 'utf8').trim(), opts.pausa === undefined ? 0.35 : +opts.pausa, tmp));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`${destino}: ${duracao(destino).toFixed(1)} s`);
}

const cmds = { saude, vozes, gerar, pausas };
if (!cmds[cmd]) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\nimport')[0]); process.exit(cmd ? 1 : 0); }
cmds[cmd]().catch((e) => sair(e.message));
