// YouTube com login OAuth do próprio canal: upload/agendamento e métricas do YouTube Analytics.
//
//   node youtube.mjs login    <pastaDoCanal>                        abre o navegador para autorizar o canal (uma vez por canal)
//   node youtube.mjs quem     <pastaDoCanal>                        mostra o canal conectado
//   node youtube.mjs enviar   <projeto> [--canal <pasta>] [--privacidade private|unlisted|public] [--forcar]
//                                                                   sobe out/*.mp4 com os dados de publicacao/publicacao.json
//   node youtube.mjs comentar <projeto> [--canal <pasta>]           publica o comentário (para vídeos já públicos)
//   node youtube.mjs metricas <pastaDoCanal> [--dias 90] [--sem-retencao]
//                                                                   Analytics dos vídeos do historico.json → pesquisa/<data>-metricas.md
//   node youtube.mjs diario   <pastaDoCanal> [--dias 730]           série diária do canal (views, tempo de exibição, inscritos e,
//                                                                   se o canal tem a permissão, receita estimada do AdSense em R$)
//                                                                   → pesquisa/canal-diario.json (o app do canal-painel lê daqui)
//
// Credenciais (fora do git):
//   - cliente OAuth "App para computador" do Google Cloud: client_secret.json na pasta desta skill,
//     em <canal>/.youtube/client_secret.json ou no caminho da variável YOUTUBE_CLIENT_SECRET;
//   - token do canal: <canal>/.youtube/token.json (gerado pelo login; um por canal).
// Sem o --canal, o enviar procura a pasta do canal subindo a partir do projeto (a que tem canal.md).
// Upload: sai "private" com publishAt = agendamento.youtube do publicacao.json, se for no futuro; sem
// agendamento, usa --privacidade (padrão private). Grava publicacao/youtube.json com o id e o link.
import { lerJSON, gravarJSON } from '../../core/arquivos.mjs';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SKILL = fileURLToPath(new URL('../../skills/canal-publicacao/', import.meta.url));
const args = process.argv.slice(2), cmd = args[0];
const FLAGS = new Set(['forcar', 'sem-retencao']);
const opts = {}, pos = [];
for (let i = 1; i < args.length; i++) { const a = args[i]; if (!a.startsWith('--')) { pos.push(a); continue; } const k = a.slice(2); opts[k] = FLAGS.has(k) ? true : args[++i]; }
// yt-analytics-monetary.readonly = receita estimada (AdSense) no diario; logins feitos antes dela continuam valendo, só sem receita
const ESCOPOS = ['https://www.googleapis.com/auth/youtube.upload', 'https://www.googleapis.com/auth/youtube.force-ssl', 'https://www.googleapis.com/auth/yt-analytics.readonly', 'https://www.googleapis.com/auth/yt-analytics-monetary.readonly'];
const gravar = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); gravarJSON(f, o); };
const hoje = () => new Date().toISOString().slice(0, 10);
const sair = (msg, code = 1) => { console.error(msg); process.exit(code); };
// anota o gasto na conta de cota do dia (canal-painel/tools/cota.mjs); a YouTube Analytics API tem cota própria e não entra
const { registrarCota, custoDe } = await import(new URL('./cota.mjs', import.meta.url)).catch(() => ({ registrarCota: () => {}, custoDe: () => 1 }));
const anotar = (canal, op) => registrarCota(op, { canal, unidades: custoDe(op) });

// ---------- pastas e credenciais ----------
function acharCanal(de) {
  if (opts.canal) return path.resolve(opts.canal);
  let d = path.resolve(de);
  for (let i = 0; i < 6; i++) { if (fs.existsSync(path.join(d, 'canal.md'))) return d; const p = path.dirname(d); if (p === d) break; d = p; }
  sair(`Não achei a pasta do canal (com canal.md) acima de ${de}. Passe --canal <pasta>.`);
}
const pastaYT = (canal) => path.join(canal, '.youtube');

function cliente(canal) {
  const cands = [process.env.YOUTUBE_CLIENT_SECRET, path.join(pastaYT(canal), 'client_secret.json'), path.join(SKILL, 'client_secret.json')].filter(Boolean);
  const f = cands.find((c) => fs.existsSync(c));
  if (!f) sair(`Sem cliente OAuth. Baixe o JSON do cliente "App para computador" do Google Cloud e salve em ${path.join(SKILL, 'client_secret.json')} (passo a passo na skill canal-publicacao).`, 3);
  const j = lerJSON(f, {}), c = j.installed || j.web;
  if (!c?.client_id) sair(`${f} não parece um cliente OAuth (falta client_id).`, 3);
  return { id: c.client_id, segredo: c.client_secret };
}

async function postForm(url, corpo) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(corpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${url}: ${j.error_description || j.error || r.status}`);
  return j;
}

async function token(canal) {
  const ft = path.join(pastaYT(canal), 'token.json'), t = lerJSON(ft, null);
  if (!t?.refresh_token) sair(`Canal sem login no YouTube. Rode: node "${fileURLToPath(import.meta.url)}" login "${canal}"`, 3);
  if (t.access_token && t.expira > Date.now() + 60e3) return t.access_token;
  const c = cliente(canal);
  try {
    const n = await postForm('https://oauth2.googleapis.com/token', { client_id: c.id, client_secret: c.segredo, refresh_token: t.refresh_token, grant_type: 'refresh_token' });
    Object.assign(t, { access_token: n.access_token, expira: Date.now() + n.expires_in * 1000 });
    gravar(ft, t);
    return t.access_token;
  } catch (e) {
    if (/invalid_grant/.test(e.message)) sair('O login do YouTube expirou ou foi revogado. Rode o login de novo. Se isso se repetir a cada 7 dias, o app OAuth está em modo "Teste": publique-o (Público-alvo → Publicar app).', 3);
    throw e;
  }
}

async function api(canal, url, { method = 'GET', corpo, params } = {}) {
  const u = new URL(url);
  for (const [k, v] of Object.entries(params || {})) if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, v);
  const r = await fetch(u, { method, headers: { authorization: 'Bearer ' + await token(canal), ...(corpo ? { 'content-type': 'application/json' } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined });
  const j = await r.json().catch(() => ({}));
  const rec = /\/youtube\/v3\/(\w+)/.exec(u.pathname)?.[1];
  if (r.ok && rec) anotar(canal, `${rec}.${{ GET: 'list', POST: 'insert', PUT: 'update', DELETE: 'delete' }[method] || 'list'}`);
  if (!r.ok) {
    const motivo = j?.error?.errors?.[0]?.reason || j?.error?.status || r.status;
    const e = new Error(`${u.pathname}: ${j?.error?.message || motivo}`); e.motivo = motivo; e.status = r.status; throw e;
  }
  return j;
}
const YT = 'https://www.googleapis.com/youtube/v3/';

// ---------- login ----------
function abrir(url) {
  const [c, a] = process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try { spawn(c, a, { detached: true, stdio: 'ignore' }).unref(); } catch { /* o link também é impresso */ }
}

async function login() {
  const canal = path.resolve(pos[0] || sair('Uso: login <pastaDoCanal>'));
  const c = cliente(canal);
  const verificador = crypto.randomBytes(48).toString('base64url');
  const desafio = crypto.createHash('sha256').update(verificador).digest('base64url');
  const estado = crypto.randomBytes(12).toString('hex');
  const { codigo, redirect } = await new Promise((res, rej) => {
    const srv = http.createServer((req, resp) => {
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname !== '/') { resp.writeHead(404); return resp.end(); }
      const ok = u.searchParams.get('code') && u.searchParams.get('state') === estado;
      resp.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      resp.end(ok ? '<h2>Canal autorizado. Pode fechar esta aba.</h2>' : `<h2>Falhou: ${u.searchParams.get('error') || 'resposta inválida'}</h2>`);
      srv.close(); clearTimeout(tempo);
      ok ? res({ codigo: u.searchParams.get('code'), redirect: `http://127.0.0.1:${srv.address()?.port || porta}` }) : rej(new Error(u.searchParams.get('error') || 'resposta inválida'));
    });
    let porta;
    const tempo = setTimeout(() => { srv.close(); rej(new Error('tempo esgotado (10 min) esperando a autorização')); }, 600e3);
    srv.listen(0, '127.0.0.1', () => {
      porta = srv.address().port;
      const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
        client_id: c.id, redirect_uri: `http://127.0.0.1:${porta}`, response_type: 'code', scope: ESCOPOS.join(' '),
        access_type: 'offline', prompt: 'consent', state: estado, code_challenge: desafio, code_challenge_method: 'S256',
      });
      console.log('Abra este link, entre com a conta do canal e escolha o canal certo (se a conta tiver vários):\n\n' + url + '\n\nEsperando a autorização...');
      abrir(url);
    });
  });
  const t = await postForm('https://oauth2.googleapis.com/token', { client_id: c.id, client_secret: c.segredo, code: codigo, code_verifier: verificador, grant_type: 'authorization_code', redirect_uri: redirect });
  if (!t.refresh_token) sair('O Google não devolveu refresh_token. Remova o acesso do app em myaccount.google.com/permissions e rode o login de novo.');
  gravar(path.join(pastaYT(canal), 'token.json'), { refresh_token: t.refresh_token, access_token: t.access_token, expira: Date.now() + t.expires_in * 1000, escopos: t.scope, em: new Date().toISOString() });
  await quem(canal);
}

async function quem(canalArg) {
  const canal = path.resolve(canalArg || pos[0] || sair('Uso: quem <pastaDoCanal>'));
  const j = await api(canal, YT + 'channels', { params: { part: 'snippet,statistics', mine: 'true' } });
  const ch = j.items?.[0]; if (!ch) sair('A conta autorizada não tem canal do YouTube.');
  const info = { id: ch.id, titulo: ch.snippet.title, handle: ch.snippet.customUrl || '', inscritos: ch.statistics.subscriberCount, videos: ch.statistics.videoCount,
    views: ch.statistics.viewCount, foto: ch.snippet.thumbnails?.medium?.url || ch.snippet.thumbnails?.default?.url || '', em: new Date().toISOString() };
  gravar(path.join(pastaYT(canal), 'canal.json'), info);
  console.log(`Conectado: ${info.titulo} ${info.handle} (${info.id}) · ${info.inscritos} inscritos · ${info.videos} vídeos`);
  const cm = path.join(canal, 'canal.md'), nome = (/^#\s*(.+)/m.exec(fs.existsSync(cm) ? fs.readFileSync(cm, 'utf8') : '') || [])[1]?.trim();
  if (nome && nome.toLowerCase() !== info.titulo.toLowerCase()) console.log(`ATENÇÃO: o canal.md diz "${nome}". Confira se autorizou o canal certo.`);
}

// ---------- upload ----------
async function enviarArquivo(canal, arquivo, meta) {
  const tam = fs.statSync(arquivo).size;
  const ini = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + await token(canal), 'content-type': 'application/json; charset=UTF-8', 'x-upload-content-length': String(tam), 'x-upload-content-type': 'video/mp4' },
    body: JSON.stringify(meta),
  });
  if (!ini.ok) {
    const j = await ini.json().catch(() => ({})), motivo = j?.error?.errors?.[0]?.reason;
    const dica = { uploadLimitExceeded: 'limite de uploads do canal no dia', quotaExceeded: 'cota diária da API esgotada (volta à meia-noite do Pacífico)', youtubeSignupRequired: 'a conta não tem canal', invalidTitle: 'título inválido', invalidDescription: 'descrição inválida', invalidTags: 'tags inválidas', invalidCategoryId: 'categoria inválida', invalidPublishAt: 'data de agendamento inválida (precisa ser no futuro, em ISO 8601)' }[motivo];
    throw new Error(`upload recusado: ${dica || j?.error?.message || ini.status}`);
  }
  const sessao = ini.headers.get('location'), fd = fs.openSync(arquivo, 'r'), BLOCO = 32 * 256 * 1024;
  let feito = 0, falhas = 0;
  try {
    while (true) {
      const n = Math.min(BLOCO, tam - feito), buf = Buffer.alloc(n);
      fs.readSync(fd, buf, 0, n, feito);
      let r;
      try {
        r = await fetch(sessao, { method: 'PUT', headers: { authorization: 'Bearer ' + await token(canal), 'content-length': String(n), 'content-range': `bytes ${feito}-${feito + n - 1}/${tam}` }, body: buf });
      } catch (e) { r = null; }
      if (r && (r.status === 200 || r.status === 201)) { process.stdout.write('\n'); return r.json(); }
      if (r && r.status === 308) { const g = /bytes=0-(\d+)/.exec(r.headers.get('range') || ''); feito = g ? +g[1] + 1 : 0; falhas = 0; process.stdout.write(`\r  enviado ${Math.round((100 * feito) / tam)} %`); continue; }
      if (r && r.status < 500 && r.status !== 429) { const j = await r.json().catch(() => ({})); throw new Error(`upload falhou: ${j?.error?.message || r.status}`); }
      if (++falhas > 6) throw new Error('upload falhou: rede instável, tente de novo (o envio recomeça do zero)');
      await new Promise((ok) => setTimeout(ok, 2 ** falhas * 1000));
      const q = await fetch(sessao, { method: 'PUT', headers: { authorization: 'Bearer ' + await token(canal), 'content-range': `bytes */${tam}` } }).catch(() => null);
      if (q?.status === 308) { const g = /bytes=0-(\d+)/.exec(q.headers.get('range') || ''); feito = g ? +g[1] + 1 : 0; }
      else if (q && (q.status === 200 || q.status === 201)) { process.stdout.write('\n'); return q.json(); }
    }
  } finally { fs.closeSync(fd); }
}

// o app roda o Claude com DARK_SHARK_SEM_ENVIO=1: publicar no YouTube é sempre um clique do usuário
const travarEnvio = (o) => { if (process.env.DARK_SHARK_SEM_ENVIO) sair(`Recusado: "${o}" não roda dentro de uma tarefa do Claude pelo app. Quem sobe é o usuário, no botão Subir.`, 5); };

async function enviar() {
  travarEnvio('enviar');
  const proj = path.resolve(pos[0] || sair('Uso: enviar <projeto>'));
  const canal = acharCanal(proj);
  const fp = path.join(proj, 'publicacao', 'publicacao.json'), p = lerJSON(fp, null);
  if (!p) sair(`Sem ${fp}. Rode a skill canal-publicacao (e o validar.mjs) antes.`);
  const fy = path.join(proj, 'publicacao', 'youtube.json'), ja = lerJSON(fy, null);
  if (ja?.id && !opts.forcar) { console.log(`Já enviado: ${ja.url} (${ja.status}). Use --forcar para subir de novo.`); return; }
  const video = path.join(proj, p.video || '');
  if (!p.video || !fs.existsSync(video)) sair(`Vídeo não encontrado: ${video}`);
  const y = p.youtube || {};
  const titulo = (y.titulo || p.titulo || '').trim();
  if (!titulo) sair('publicacao.json sem título.');
  if (typeof y.paraCriancas !== 'boolean') sair('publicacao.json sem youtube.paraCriancas (true/false): é decisão do usuário, leia do canal.md.');
  const quando = p.agendamento?.youtube ? new Date(p.agendamento.youtube) : null;
  const agendar = quando && !Number.isNaN(+quando) && quando.getTime() > Date.now() + 15 * 60e3;
  if (quando && !agendar) console.log(`Agendamento ${p.agendamento.youtube} já passou (ou é em menos de 15 min): sobe com privacidade "${opts.privacidade || 'private'}".`);
  const status = {
    privacyStatus: agendar ? 'private' : opts.privacidade || 'private',
    selfDeclaredMadeForKids: y.paraCriancas,
    containsSyntheticMedia: !!y.conteudoSintetico,
    embeddable: true,
    license: 'youtube',
  };
  if (agendar) status.publishAt = quando.toISOString();
  const meta = {
    snippet: { title: titulo, description: y.descricao || '', tags: y.tags || [], categoryId: String(y.categoriaId || '24'), defaultLanguage: y.idioma || 'pt-BR', defaultAudioLanguage: y.idioma || 'pt-BR' },
    status,
  };
  console.log(`Enviando "${titulo}" (${(fs.statSync(video).size / 1e6).toFixed(1)} MB) para o canal de ${path.basename(canal)}...`);
  const r = await enviarArquivo(canal, video, meta);
  anotar(canal, 'videos.insert');
  const horizontal = (() => { try { const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', video]).toString().trim().split('x').map(Number); return w > h; } catch { return false; } })();
  const url = horizontal ? `https://www.youtube.com/watch?v=${r.id}` : `https://www.youtube.com/shorts/${r.id}`;
  const reg = { id: r.id, url, status: status.privacyStatus, publicaEm: status.publishAt || (status.privacyStatus === 'public' ? new Date().toISOString() : null), enviadoEm: new Date().toISOString(), avisos: [] };
  if (r.status?.uploadStatus === 'rejected' || r.status?.rejectionReason) reg.avisos.push(`YouTube rejeitou: ${r.status.rejectionReason}`);
  gravar(fy, reg); // já está no YouTube: registra antes de qualquer outro passo, para uma queda aqui não fazer subir de novo
  console.log(`Enviado: ${url}${agendar ? ` · agendado para ${p.agendamento.youtube}` : ` · ${status.privacyStatus}`}`);
  // capa: horizontal 1280x720 no vídeo longo; vertical no Short (Shorts nem sempre aceitam capa pela API; o canal precisa ter o telefone verificado)
  const capaRel = horizontal ? p.capa?.horizontal : p.capa?.vertical;
  const capa = capaRel && path.join(proj, capaRel);
  if (capa && fs.existsSync(capa)) {
    try {
      const rc = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${r.id}`, { method: 'POST', headers: { authorization: 'Bearer ' + await token(canal), 'content-type': 'image/jpeg' }, body: fs.readFileSync(capa) });
      if (!rc.ok) { const j = await rc.json().catch(() => ({})); throw new Error(j?.error?.message || rc.status); }
      anotar(canal, 'thumbnails.set');
      console.log('Capa aplicada.');
    } catch (e) { reg.avisos.push(`capa não aplicada (${e.message}); escolha o frame no app do YouTube se quiser`); }
  }
  if (y.playlist) {
    try { await api(canal, YT + 'playlistItems', { method: 'POST', params: { part: 'snippet' }, corpo: { snippet: { playlistId: y.playlist, resourceId: { kind: 'youtube#video', videoId: r.id } } } }); console.log('Adicionado à playlist.'); }
    catch (e) { reg.avisos.push(`playlist: ${e.message}`); }
  }
  if (y.comentarioFixado) {
    if (status.privacyStatus === 'public') await comentarVideo(canal, r.id, y.comentarioFixado, reg);
    else reg.comentarioPendente = true;
  }
  gravar(fy, reg);
  for (const a of reg.avisos) console.log('AVISO: ' + a);
  if (reg.comentarioPendente) console.log('Comentário: publique depois que o vídeo estiver no ar (youtube.mjs comentar, ou o lote.mjs faz isso no enviar seguinte).');
  console.log('RESULTADO ' + JSON.stringify({ id: r.id, url, publicaEm: reg.publicaEm, status: reg.status }));
}

async function comentarVideo(canal, id, texto, reg) {
  try {
    await api(canal, YT + 'commentThreads', { method: 'POST', params: { part: 'snippet' }, corpo: { snippet: { videoId: id, topLevelComment: { snippet: { textOriginal: texto } } } } });
    reg.comentado = new Date().toISOString(); delete reg.comentarioPendente;
    console.log('Comentário publicado (a API não fixa comentário: fixe no app, se quiser).');
  } catch (e) { reg.avisos = [...(reg.avisos || []), `comentário: ${e.message}`]; }
}

async function comentar() {
  travarEnvio('comentar');
  const proj = path.resolve(pos[0] || sair('Uso: comentar <projeto>'));
  const canal = acharCanal(proj);
  const p = lerJSON(path.join(proj, 'publicacao', 'publicacao.json'), {}), fy = path.join(proj, 'publicacao', 'youtube.json'), reg = lerJSON(fy, null);
  if (!reg?.id) sair('Vídeo ainda não enviado.');
  if (reg.comentado) { console.log('Já comentado.'); return; }
  if (reg.publicaEm && Date.parse(reg.publicaEm) > Date.now()) { console.log(`Ainda não está no ar (vai ao ar em ${reg.publicaEm}).`); return; }
  if (!p.youtube?.comentarioFixado) { console.log('publicacao.json sem comentarioFixado.'); return; }
  await comentarVideo(canal, reg.id, p.youtube.comentarioFixado, reg);
  gravar(fy, reg);
}

// ---------- métricas (YouTube Analytics) ----------
const YA = 'https://youtubeanalytics.googleapis.com/v2/reports';
const linhasRel = (j) => { const cols = (j.columnHeaders || []).map((c) => c.name); return (j.rows || []).map((r) => Object.fromEntries(r.map((x, i) => [cols[i], x]))); };
const mediana = (a) => { const s = a.filter((x) => x != null && !Number.isNaN(x)).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const fmt = (n) => (n == null ? '—' : n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' mi' : n >= 1e3 ? (n / 1e3).toFixed(1).replace('.', ',') + ' mil' : String(Math.round(n)));
const pct = (x) => (x == null ? '—' : `${Math.round(x)} %`);
const cel = (s) => String(s ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();

// nomes dos moldes de gancho (canal-producao/tools/moldes.mjs); sem a skill ao lado, mostra o id
const MOLDES = await import(new URL('../../core/producao/moldes.mjs', import.meta.url)).then((m) => m.MOLDES).catch(() => ({}));
const nomeMolde = (id) => MOLDES[id]?.nome || id || '—';

function gancho(canal, e) { // 1ª frase falada do roteiro
  if (e.gancho) return e.gancho; // o lote.mjs já grava no histórico (inclusive dos vídeos da video-animado)
  try {
    const t = fs.readFileSync(path.join(canal, e.projeto, 'work', 'script.txt'), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')).join(' ');
    return (/^(.{10,140}?[.!?…])(\s|$)/.exec(t)?.[1] || t.slice(0, 120)).trim();
  } catch { return ''; }
}

async function metricas() {
  const canal = path.resolve(pos[0] || sair('Uso: metricas <pastaDoCanal>'));
  const fh = path.join(canal, 'historico.json'), h = lerJSON(fh, null);
  if (!h) sair(`Sem ${fh}. Rode "lote.mjs historico ${canal}" (skill canal-producao) primeiro.`);
  const vids = h.videos.filter((e) => e.postado?.youtubeId && !(e.postado.publicaEm && Date.parse(e.postado.publicaEm) > Date.now()));
  if (!vids.length) sair('Nenhum vídeo no ar com id do YouTube no histórico.');
  const dataPub = (e) => (e.postado.publicaEm || e.postado.data || hoje()).slice(0, 10);
  const inicio = opts.dias ? new Date(Date.now() - opts.dias * 864e5).toISOString().slice(0, 10) : vids.map(dataPub).sort()[0];
  const fim = hoje(), base = { ids: 'channel==MINE', startDate: inicio, endDate: fim };
  const porId = {};
  const METRICAS = 'engagedViews,views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,likes,comments,shares,subscribersGained';
  for (let i = 0; i < vids.length; i += 200) {
    const lote = vids.slice(i, i + 200).map((e) => e.postado.youtubeId);
    const j = await api(canal, YA, { params: { ...base, metrics: METRICAS, dimensions: 'video', filters: 'video==' + lote.join(','), sort: '-views', maxResults: 200 } });
    for (const l of linhasRel(j)) porId[l.video] = l;
  }
  let ctrOk = true; // impressões/CTR de miniatura: nem toda conta/relatório devolve; se a API recusar, segue sem
  try {
    for (let i = 0; i < vids.length; i += 200) {
      const lote = vids.slice(i, i + 200).map((e) => e.postado.youtubeId);
      const j = await api(canal, YA, { params: { ...base, metrics: 'videoThumbnailImpressions,videoThumbnailImpressionsClickRate', dimensions: 'video', filters: 'video==' + lote.join(','), sort: '-videoThumbnailImpressions', maxResults: 200 } });
      for (const l of linhasRel(j)) Object.assign((porId[l.video] ||= { video: l.video }), l);
    }
  } catch { ctrOk = false; }
  for (const e of vids) {
    const id = e.postado.youtubeId, m = (porId[id] ||= { video: id });
    try { // fonte de tráfego: % das views que vieram do feed de Shorts (deslizar)
      const fontes = linhasRel(await api(canal, YA, { params: { ...base, metrics: 'views', dimensions: 'insightTrafficSourceType', filters: 'video==' + id } }));
      const tot = fontes.reduce((s, f) => s + f.views, 0);
      m.fontes = Object.fromEntries(fontes.map((f) => [f.insightTrafficSourceType, f.views]));
      m.feedShortsPct = tot ? (100 * (m.fontes.SHORTS || 0)) / tot : null;
    } catch { /* sem dados */ }
    if (!opts['sem-retencao']) {
      try { // curva de retenção: 100 pontos; pega o início (~3 s), o meio e o fim
        const c = linhasRel(await api(canal, YA, { params: { ...base, metrics: 'audienceWatchRatio,relativeRetentionPerformance', dimensions: 'elapsedVideoTimeRatio', filters: 'video==' + id } }));
        if (c.length) {
          const em = (x) => c.reduce((a, b) => (Math.abs(b.elapsedVideoTimeRatio - x) < Math.abs(a.elapsedVideoTimeRatio - x) ? b : a));
          const r3 = e.duracaoS ? Math.min(0.5, 3 / e.duracaoS) : 0.1;
          m.retencao3s = 100 * em(r3).audienceWatchRatio; m.retencaoMeio = 100 * em(0.5).audienceWatchRatio; m.retencaoFim = 100 * em(1).audienceWatchRatio;
          m.retencaoRelativa = mediana(c.map((p) => p.relativeRetentionPerformance));
        }
      } catch { /* vídeos com poucas views não têm curva */ }
    }
  }
  const linhas = [];
  for (const e of vids) {
    const m = porId[e.postado.youtubeId] || {}, dias = Math.max(1, (Date.now() - Date.parse(dataPub(e))) / 864e5);
    const reg = {
      em: hoje(), de: inicio, views: m.views ?? 0, viewsEngajadas: m.engagedViews ?? 0, viewsEngajadasDia: Math.round((m.engagedViews ?? 0) / dias),
      duracaoMediaS: m.averageViewDuration ?? null, assistidoPct: m.averageViewPercentage ?? null, minutos: m.estimatedMinutesWatched ?? null,
      likes: m.likes ?? null, comentarios: m.comments ?? null, compartilhamentos: m.shares ?? null, inscritos: m.subscribersGained ?? null,
      impressoes: m.videoThumbnailImpressions ?? null, ctrPct: m.videoThumbnailImpressionsClickRate ?? null,
      feedShortsPct: m.feedShortsPct ?? null, fontes: m.fontes || null,
      retencao3sPct: m.retencao3s ?? null, retencaoMeioPct: m.retencaoMeio ?? null, retencaoFimPct: m.retencaoFim ?? null, retencaoRelativa: m.retencaoRelativa ?? null,
    };
    e.metricas = { ...(e.metricas || {}), youtubeAnalytics: reg };
    linhas.push({ e, m: reg, gancho: gancho(canal, e), molde: e.molde || null, capa: lerJSON(path.join(canal, e.projeto || '', 'publicacao', 'publicacao.json'), {})?.capa?.texto || '' });
  }
  gravarJSON(fh, h, 1);
  linhas.sort((a, b) => (b.m.assistidoPct ?? -1) - (a.m.assistidoPct ?? -1));
  const medPct = mediana(linhas.map((l) => l.m.assistidoPct)), medEng = mediana(linhas.map((l) => l.m.viewsEngajadasDia));
  const formatos = {};
  for (const l of linhas) (formatos[l.e.formato || '—'] ||= []).push(l);
  const moldes = {};
  for (const l of linhas) if (l.molde) (moldes[l.molde] ||= []).push(l);
  const tab = (ls) => ['| Título | Gancho (1ª frase) | Molde | Capa | Views eng./dia | % assistido | Ret. 3 s | Ret. fim | Feed Shorts | CTR | Inscr. |', '|---|---|---|---|---|---|---|---|---|---|---|',
    ...ls.map((l) => `| ${cel(l.e.titulo)} | ${cel(l.gancho)} | ${cel(nomeMolde(l.molde))} | ${cel(l.capa)} | ${fmt(l.m.viewsEngajadasDia)} | ${pct(l.m.assistidoPct)} | ${pct(l.m.retencao3sPct)} | ${pct(l.m.retencaoFimPct)} | ${pct(l.m.feedShortsPct)} | ${l.m.ctrPct == null ? '—' : l.m.ctrPct.toFixed(1).replace('.', ',') + ' %'} | ${l.m.inscritos ?? '—'} |`)].join('\n');
  const n = linhas.length;
  const md = [`# Métricas do canal (YouTube Analytics) — ${path.basename(canal)}`, '',
    `Gerado em ${new Date().toLocaleString('pt-BR')} · período ${inicio} a ${fim} · ${n} vídeo(s). O Analytics atrasa ~2-3 dias: vídeos de ontem aparecem zerados.`, '',
    '## Como ler', '',
    '- **Views engajadas/dia** é a base (o YouTube conta como "view" cada vez que um Short começa ou repete; a engajada é a contagem antiga, usada na monetização).',
    '- **% assistido** e **retenção em ~3 s** dizem se o gancho segura: é o que o feed de Shorts usa para decidir se mostra o vídeo para mais gente. Retenção acima de 100 % = gente assistindo de novo.',
    '- **Feed Shorts** = % das views que vieram de deslizar no feed (o algoritmo empurrando). Baixo = o vídeo só foi visto por quem já conhecia o canal.',
    `- **CTR** da capa vale para busca, aba do canal e sugeridos (no feed de Shorts não há capa).${ctrOk ? '' : ' A API não devolveu impressões/CTR para este canal: veja no YouTube Studio.'}`,
    '- "Deslizou para o próximo" (viewed vs. swiped away) só existe no YouTube Studio, não na API.', '',
    '## Todos os vídeos (do mais ao menos assistido em %)', '', tab(linhas), '',
    '## Por formato (medianas)', '', ...Object.entries(formatos).map(([f, ls]) => `- ${f}: ${pct(mediana(ls.map((l) => l.m.assistidoPct)))} assistido, ${pct(mediana(ls.map((l) => l.m.retencao3sPct)))} em ~3 s, ${fmt(mediana(ls.map((l) => l.m.viewsEngajadasDia)))} views eng./dia (${ls.length} vídeo(s))`), '',
    '## Por molde de gancho (medianas, do que mais segura em ~3 s)', '',
    ...(Object.keys(moldes).length ? Object.entries(moldes).sort(([, a], [, b]) => (mediana(b.map((l) => l.m.retencao3sPct)) ?? -1) - (mediana(a.map((l) => l.m.retencao3sPct)) ?? -1))
      .map(([id, ls]) => `- ${nomeMolde(id)}: ${pct(mediana(ls.map((l) => l.m.retencao3sPct)))} em ~3 s, ${pct(mediana(ls.map((l) => l.m.assistidoPct)))} assistido, ${fmt(mediana(ls.map((l) => l.m.viewsEngajadasDia)))} views eng./dia (${ls.length} vídeo(s)${ls.length < 2 ? ', pouco para concluir' : ''})`)
      : ['Sem molde no histórico: rode "lote.mjs historico <canal>" (skill canal-producao).']), '',
    `## Ganchos que seguram (acima da mediana de % assistido, ${pct(medPct)})`, '',
    ...(n < 3 ? ['Poucos vídeos para comparar (mínimo 3).'] : linhas.filter((l) => l.m.assistidoPct != null && l.m.assistidoPct > medPct).map((l) => `- "${cel(l.gancho)}" — ${pct(l.m.assistidoPct)} (${cel(l.e.titulo)})`)), '',
    `## Ganchos que perdem gente (abaixo da mediana)`, '',
    ...(n < 3 ? ['—'] : linhas.filter((l) => l.m.assistidoPct != null && l.m.assistidoPct < medPct).map((l) => `- "${cel(l.gancho)}" — ${pct(l.m.assistidoPct)}, ${pct(l.m.retencao3sPct)} em ~3 s (${cel(l.e.titulo)})`)), '',
    `Mediana do canal: ${fmt(medEng)} views engajadas/dia. historico.json atualizado (metricas.youtubeAnalytics); rode "lote.mjs historico <canal>" para refazer o historico.md.`, ''].join('\n');
  const saida = path.join(canal, 'pesquisa', `${hoje()}-metricas`);
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  fs.writeFileSync(saida + '.md', md);
  fs.writeFileSync(saida + '.json', JSON.stringify({ comando: 'metricas', inicio, fim, ctrDisponivel: ctrOk, videos: linhas.map((l) => ({ chave: l.e.chave, titulo: l.e.titulo, formato: l.e.formato, gancho: l.gancho, molde: l.molde, capa: l.capa, ...l.m })) }, null, 1));
  console.log(md);
  console.log(`Salvo em ${saida}.md e .json`);
}

// ---------- série diária do canal (painel) ----------
async function diario() {
  const canal = path.resolve(pos[0] || sair('Uso: diario <pastaDoCanal> [--dias 730]'));
  const dias = Math.min(Math.max(+(opts.dias || 730), 7), 1800);
  await quem(canal); // atualiza canal.json (inscritos, foto)
  const fim = hoje(), inicio = new Date(Date.now() - (dias - 1) * 864e5).toISOString().slice(0, 10);
  const base = { ids: 'channel==MINE', startDate: inicio, endDate: fim, dimensions: 'day', sort: 'day' };
  const M = 'views,estimatedMinutesWatched,subscribersGained,subscribersLost';
  let receita = 'ok', linhas;
  try {
    linhas = linhasRel(await api(canal, YA, { params: { ...base, metrics: M + ',estimatedRevenue', currency: 'BRL' } }));
  } catch (e) {
    if (e.status !== 403 && e.status !== 400) throw e;
    receita = e.status === 403 ? 'sem-permissao' : 'indisponivel'; // login antigo (sem a permissão de receita) ou canal sem monetização
    linhas = linhasRel(await api(canal, YA, { params: { ...base, metrics: M } }));
  }
  const serie = linhas.map((l) => ({ dia: l.day, views: l.views ?? 0, minutos: l.estimatedMinutesWatched ?? 0, ganhos: l.subscribersGained ?? 0, perdidos: l.subscribersLost ?? 0, receita: l.estimatedRevenue ?? null }));
  const f = path.join(canal, 'pesquisa', 'canal-diario.json');
  gravar(f, { em: new Date().toISOString(), inicio, fim, receita, moeda: 'BRL', serie });
  const soma = (k, n) => serie.slice(-n).reduce((s, x) => s + (x[k] || 0), 0);
  console.log(`Últimos 28 dias: ${fmt(soma('views', 28))} views, ${fmt(soma('minutos', 28) / 60)} h assistidas, ${soma('ganhos', 28) - soma('perdidos', 28)} inscritos${receita === 'ok' ? `, R$ ${soma('receita', 28).toFixed(2).replace('.', ',')} de receita estimada` : ''}.`);
  if (receita === 'sem-permissao') console.log('Sem receita: o login deste canal é de antes da permissão de receita. Para ver o AdSense, rode o login de novo.');
  if (receita === 'indisponivel') console.log('Sem receita: o YouTube não devolveu receita para este canal (canal ainda não monetizado?).');
  console.log(`Salvo em ${f}`);
}

const cmds = { login, quem: () => quem(), enviar, comentar, metricas, diario };
if (!cmds[cmd]) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\nimport')[0]); process.exit(cmd ? 1 : 0); }
cmds[cmd]().catch((e) => { console.error(e.message); process.exit(1); });
