// Pesquisa de nicho e tendências no YouTube (YouTube Data API v3, só leitura, com API key).
//
//   node yt.mjs buscar "<termos>" [--dias 30] [--max 50] [--ordem viewCount|relevance|date] [--longos]
//   node yt.mjs canal <@handle | UC... | url do canal> [--max 50]
//   node yt.mjs alta [--categoria <id>] [--max 50]
//   node yt.mjs sugestoes "<termo>" [--expandir]        (autocomplete do YouTube, não usa a chave)
//   node yt.mjs meus <pastaDoCanal>                     views dos vídeos já postados (lê e atualiza historico.json)
//
// Opções comuns: --regiao BR  --idioma pt  --saida <pasta> (padrão ./pesquisa)
// Chave: variável YOUTUBE_API_KEY ou arquivo key.txt na pasta da skill (fora do git).
// Cota diária gratuita: 10.000 unidades. buscar custa ~100 por página de 50 resultados; o resto custa 1-3.
// Grava <saida>/<data>-<comando>-<slug>.json (dados brutos + resumo) e .md (relatório) e imprime o .md.
import { gravarJSON } from '../../core/arquivos.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL = fileURLToPath(new URL('../../skills/canal-pesquisa/', import.meta.url));
const API = 'https://www.googleapis.com/youtube/v3/';
const args = process.argv.slice(2);
const cmd = args[0];
const FLAGS = new Set(['longos', 'expandir']); // opções sem valor; as outras levam um valor
const opts = {}, pos = [];
for (let i = 1; i < args.length; i++) {
  const a = args[i];
  if (!a.startsWith('--')) { pos.push(a); continue; }
  const k = a.slice(2);
  opts[k] = FLAGS.has(k) ? true : args[++i];
}
const opt = (name, def) => (opts[name] === undefined ? def : opts[name]);
const REGIAO = opt('regiao', 'BR'), IDIOMA = opt('idioma', 'pt');
const SAIDA = path.resolve(opt('saida', cmd === 'meus' && pos[0] ? path.join(pos[0], 'pesquisa') : 'pesquisa'));
let unidades = 0;
// anota o gasto na conta de cota do dia (canal-painel/tools/cota.mjs), que o app mostra; sem ela, só não anota
const { registrarCota } = await import(new URL('./cota.mjs', import.meta.url)).catch(() => ({ registrarCota: () => {} }));
const CANAL = cmd === 'meus' && pos[0] ? path.resolve(pos[0]) : fs.existsSync(path.join(path.dirname(SAIDA), 'canal.md')) ? path.dirname(SAIDA) : undefined;

function chave() {
  if (process.env.YOUTUBE_API_KEY) return process.env.YOUTUBE_API_KEY.trim();
  const f = path.join(SKILL, 'key.txt');
  if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8').trim();
  console.error(`Sem chave da YouTube Data API. Defina YOUTUBE_API_KEY ou salve a chave em ${f}`);
  process.exit(3);
}

async function api(recurso, params, custo = 1) {
  const url = new URL(API + recurso);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  url.searchParams.set('key', chave());
  const r = await fetch(url);
  unidades += custo;
  if (r.ok) registrarCota(recurso === 'search' ? 'search' : `${recurso}.list`, { canal: CANAL, unidades: custo });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const motivo = j?.error?.errors?.[0]?.reason || r.status;
    const msg = { quotaExceeded: 'cota diária esgotada (volta à meia-noite, horário do Pacífico)', keyInvalid: 'chave inválida', accessNotConfigured: 'a YouTube Data API v3 não está ativada nesse projeto do Google Cloud', forbidden: 'acesso negado' }[motivo];
    throw new Error(`YouTube API (${recurso}): ${msg || j?.error?.message || motivo}`);
  }
  return j;
}

// ---------- utilidades ----------
const num = (x) => (x === undefined || x === null ? null : Number(x));
const mediana = (a) => { const s = a.filter((x) => x !== null && !Number.isNaN(x)).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const fmt = (n) => (n === null || n === undefined ? '—' : n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' mi' : n >= 1e3 ? (n / 1e3).toFixed(1).replace('.', ',') + ' mil' : String(Math.round(n)));
const dec = (x) => (x === null || x === undefined ? '—' : String(x).replace('.', ','));
const seg = (iso) => { const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || ''); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : null; };
const cel = (s) => String(s ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
const slug = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'x';
const hoje = () => new Date().toISOString().slice(0, 10);
const lotes = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const STOP = new Set('a o as os um uma uns umas de da do das dos em no na nos nas por para pra pro com sem que e é ou se mas mais muito muita isso esse essa este esta isto aquele aquela ao aos à às seu sua seus suas meu minha voce você vc eu ele ela eles elas nos nós the of to and in on for is it you your how what why this that my with shorts short video vídeo viral fy fyp parte part'.split(' '));

async function detalhes(ids) {
  const out = [];
  for (const l of lotes(ids, 50)) {
    const j = await api('videos', { part: 'snippet,statistics,contentDetails', id: l.join(','), maxResults: 50 });
    out.push(...j.items);
  }
  const canais = [...new Set(out.map((v) => v.snippet.channelId))];
  const inscritos = {};
  for (const l of lotes(canais, 50)) {
    const j = await api('channels', { part: 'statistics,snippet', id: l.join(','), maxResults: 50 });
    for (const c of j.items) inscritos[c.id] = c.statistics.hiddenSubscriberCount ? null : num(c.statistics.subscriberCount);
  }
  const agora = Date.now();
  return out.map((v) => {
    const views = num(v.statistics.viewCount), dias = Math.max(1, (agora - Date.parse(v.snippet.publishedAt)) / 864e5), ins = inscritos[v.snippet.channelId] ?? null;
    return {
      id: v.id, url: `https://www.youtube.com/shorts/${v.id}`, titulo: v.snippet.title, canal: v.snippet.channelTitle, canalId: v.snippet.channelId,
      publicado: v.snippet.publishedAt.slice(0, 10), dias: Math.round(dias), duracaoS: seg(v.contentDetails.duration),
      views, likes: num(v.statistics.likeCount), comentarios: num(v.statistics.commentCount), inscritos: ins,
      viewsDia: views === null ? null : Math.round(views / dias),
      likesPct: views && v.statistics.likeCount ? +(100 * v.statistics.likeCount / views).toFixed(2) : null,
      viewsPorInscrito: views !== null && ins ? +(views / ins).toFixed(2) : null,
      tags: v.snippet.tags || [], descricao: (v.snippet.description || '').slice(0, 300),
    };
  });
}

function palavras(videos) {
  const cont = {}, bi = {};
  for (const v of videos) {
    const t = v.titulo.toLowerCase().replace(/#\S+/g, ' ').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
    const peso = Math.log10((v.views || 0) + 10);
    for (const w of new Set(t)) cont[w] = (cont[w] || 0) + peso;
    for (let i = 0; i + 1 < t.length; i++) { const b = t[i] + ' ' + t[i + 1]; bi[b] = (bi[b] || 0) + peso; }
  }
  const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([w, s]) => `${w} (${s.toFixed(1)})`);
  return { palavras: top(cont, 25), expressoes: top(Object.fromEntries(Object.entries(bi).filter(([, s]) => s > 4)), 15) };
}

function resumo(videos) {
  const views = videos.map((v) => v.views), med = mediana(views);
  const canais = {};
  for (const v of videos) { const c = (canais[v.canal] ||= { canal: v.canal, canalId: v.canalId, videos: 0, views: 0, inscritos: v.inscritos }); c.videos++; c.views += v.views || 0; }
  return {
    videos: videos.length, medianaViews: med, medianaViewsDia: mediana(videos.map((v) => v.viewsDia)), medianaDuracaoS: mediana(videos.map((v) => v.duracaoS)),
    medianaLikesPct: (() => { const m = mediana(videos.map((v) => v.likesPct)); return m === null ? null : +m.toFixed(2); })(),
    acimaDe100mil: videos.filter((v) => v.views >= 1e5).length, acimaDe1mi: videos.filter((v) => v.views >= 1e6).length,
    canaisPequenosQueEstouraram: videos.filter((v) => v.inscritos !== null && v.inscritos < 10000 && v.views >= 1e5).length,
    canaisDominantes: Object.values(canais).sort((a, b) => b.views - a.views).slice(0, 10),
    ...palavras(videos),
  };
}

function tabela(videos, n) {
  const linhas = videos.slice(0, n).map((v, i) => `| ${i + 1} | [${cel(v.titulo)}](${v.url}) | ${cel(v.canal)} | ${fmt(v.inscritos)} | ${fmt(v.views)} | ${fmt(v.viewsDia)} | ${dec(v.viewsPorInscrito)} | ${v.duracaoS ?? '—'} s | ${v.dias} d |`);
  return ['| # | Título | Canal | Inscritos | Views | Views/dia | Views/inscrito | Duração | Idade |', '|---|---|---|---|---|---|---|---|---|', ...linhas].join('\n');
}

function relatorio(titulo, params, videos, extra = '') {
  const r = resumo(videos);
  const porDia = [...videos].sort((a, b) => (b.viewsDia || 0) - (a.viewsDia || 0));
  const outliers = videos.filter((v) => v.viewsPorInscrito !== null && v.views >= 5e4).sort((a, b) => b.viewsPorInscrito - a.viewsPorInscrito);
  const md = [
    `# ${titulo}`, '', `Gerado em ${new Date().toLocaleString('pt-BR')} · ${Object.entries(params).map(([k, v]) => `${k}: ${v}`).join(' · ')} · cota usada: ~${unidades} unidades`, '',
    '## Resumo', '',
    `- Vídeos analisados: ${r.videos}`,
    `- Mediana de views: ${fmt(r.medianaViews)} · mediana de views/dia: ${fmt(r.medianaViewsDia)} · mediana de likes: ${dec(r.medianaLikesPct)} %`,
    `- Duração mediana: ${dec(r.medianaDuracaoS)} s`,
    `- Com 100 mil+ views: ${r.acimaDe100mil} · com 1 mi+: ${r.acimaDe1mi}`,
    `- Canais com menos de 10 mil inscritos que passaram de 100 mil views: ${r.canaisPequenosQueEstouraram} (sinal de nicho aberto para canal novo)`, '',
    '## Mais rápidos (views/dia)', '', tabela(porDia, 15), '',
    '## Outliers (views muito acima do tamanho do canal)', '', outliers.length ? tabela(outliers, 10) : 'Nenhum vídeo com 50 mil+ views e inscritos públicos.', '',
    '## Canais que dominam o resultado', '', ...r.canaisDominantes.map((c) => `- ${c.canal}: ${c.videos} vídeo(s), ${fmt(c.views)} views, ${fmt(c.inscritos)} inscritos`), '',
    '## Palavras e expressões dos títulos (peso por views)', '', `- Palavras: ${r.palavras.join(', ') || '—'}`, `- Expressões: ${r.expressoes.join(', ') || '—'}`, extra,
  ].join('\n');
  return { md, resumo: r };
}

function salvar(nome, dados, md) {
  fs.mkdirSync(SAIDA, { recursive: true });
  const base = path.join(SAIDA, `${hoje()}-${nome}`);
  fs.writeFileSync(base + '.json', JSON.stringify(dados, null, 1));
  fs.writeFileSync(base + '.md', md);
  console.log(md);
  console.log(`\nSalvo em ${base}.md e .json`);
}

// ---------- comandos ----------
async function buscar() {
  const q = pos[0]; if (!q) throw new Error('Uso: buscar "<termos>"');
  const dias = +opt('dias', 30), max = Math.min(+opt('max', 50), 200), longos = opt('longos', false) === true, ordem = opt('ordem', 'viewCount');
  const desde = new Date(Date.now() - dias * 864e5).toISOString();
  const ids = []; let page;
  do {
    const j = await api('search', { part: 'id', q, type: 'video', order: ordem, maxResults: 50, publishedAfter: desde, regionCode: REGIAO, relevanceLanguage: IDIOMA, videoDuration: longos ? undefined : 'short', pageToken: page }, 100);
    ids.push(...j.items.map((i) => i.id.videoId).filter(Boolean)); page = j.nextPageToken;
  } while (page && ids.length < max);
  let videos = await detalhes([...new Set(ids)].slice(0, max));
  if (!longos) videos = videos.filter((v) => v.duracaoS !== null && v.duracaoS <= 180);
  videos.sort((a, b) => (b.views || 0) - (a.views || 0));
  const params = { termos: q, 'últimos dias': dias, ordem, região: REGIAO, formato: longos ? 'todos' : 'shorts (≤ 3 min)' };
  const { md, resumo: r } = relatorio(`Pesquisa: "${q}"`, params, videos);
  salvar(`buscar-${slug(q)}`, { comando: 'buscar', params, unidades, resumo: r, videos }, md);
}

async function canal() {
  let ref = pos[0]; if (!ref) throw new Error('Uso: canal <@handle | UC... | url>');
  const max = Math.min(+opt('max', 50), 200);
  const m = /youtube\.com\/(?:channel\/(UC[\w-]+)|(@[\w.-]+))/.exec(ref); if (m) ref = m[1] || m[2];
  const j = await api('channels', ref.startsWith('UC') ? { part: 'snippet,statistics,contentDetails', id: ref } : { part: 'snippet,statistics,contentDetails', forHandle: ref.replace(/^@?/, '@') });
  const c = j.items?.[0]; if (!c?.contentDetails) throw new Error('Canal não encontrado: ' + ref);
  const ids = []; let page;
  do {
    const p = await api('playlistItems', { part: 'contentDetails', playlistId: c.contentDetails.relatedPlaylists.uploads, maxResults: 50, pageToken: page });
    ids.push(...p.items.map((i) => i.contentDetails.videoId)); page = p.nextPageToken;
  } while (page && ids.length < max);
  const videos = (await detalhes(ids.slice(0, max))).sort((a, b) => b.publicado.localeCompare(a.publicado));
  const datas = videos.map((v) => Date.parse(v.publicado)).sort((a, b) => b - a);
  const intervalo = datas.length > 1 ? (datas[0] - datas[datas.length - 1]) / 864e5 / (datas.length - 1) : null;
  const med = mediana(videos.map((v) => v.views));
  const shorts = videos.filter((v) => v.duracaoS <= 180).length;
  const extra = ['', '## Os 10 mais vistos do recorte', '', tabela([...videos].sort((a, b) => b.views - a.views), 10), '',
    `## Acima de 3x a mediana do próprio canal (${fmt(med)})`, '', tabela(videos.filter((v) => v.views >= 3 * med).sort((a, b) => b.views - a.views), 15)].join('\n');
  const params = { canal: c.snippet.title, inscritos: fmt(num(c.statistics.subscriberCount)), 'vídeos no canal': c.statistics.videoCount, 'criado em': c.snippet.publishedAt.slice(0, 10), 'recorte': `${videos.length} últimos (${shorts} shorts)`, 'posta a cada': intervalo ? dec(intervalo.toFixed(1)) + ' dia(s)' : '—' };
  const { md, resumo: r } = relatorio(`Canal: ${c.snippet.title}`, params, videos, extra);
  salvar(`canal-${slug(c.snippet.customUrl || c.snippet.title)}`, { comando: 'canal', params, unidades, resumo: r, videos }, md);
}

async function alta() {
  const max = Math.min(+opt('max', 50), 200), cat = opt('categoria', undefined);
  const ids = []; let page;
  do {
    const j = await api('videos', { part: 'id', chart: 'mostPopular', regionCode: REGIAO, videoCategoryId: cat, maxResults: 50, pageToken: page });
    ids.push(...j.items.map((i) => i.id)); page = j.nextPageToken;
  } while (page && ids.length < max);
  const videos = await detalhes(ids.slice(0, max));
  const params = { lista: 'Em alta', região: REGIAO, categoria: cat || 'todas' };
  const { md, resumo: r } = relatorio(`Em alta no YouTube (${REGIAO})`, params, videos);
  salvar(`alta-${REGIAO.toLowerCase()}${cat ? '-' + cat : ''}`, { comando: 'alta', params, unidades, resumo: r, videos }, md);
}

async function sugestoes() {
  const q = pos[0]; if (!q) throw new Error('Uso: sugestoes "<termo>"');
  const termos = opt('expandir', false) === true ? [q, ...'abcdefghijklmnopqrstuvwxyz'.split('').map((l) => `${q} ${l}`), ...['como', 'por que', 'e se'].filter((pre) => !q.toLowerCase().startsWith(pre)).map((pre) => `${pre} ${q}`)] : [q];
  const todas = new Map();
  for (const t of termos) {
    const url = `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=${IDIOMA}&gl=${REGIAO.toLowerCase()}&q=${encodeURIComponent(t)}`;
    const r = await fetch(url); if (!r.ok) continue;
    const cs = /charset=([\w-]+)/i.exec(r.headers.get('content-type') || '')?.[1] || 'utf-8';
    const j = JSON.parse(new TextDecoder(cs).decode(await r.arrayBuffer()));
    (j[1] || []).forEach((s, i) => { if (!todas.has(s)) todas.set(s, { termo: s, origem: t, posicao: i + 1 }); });
  }
  const lista = [...todas.values()];
  const md = [`# Sugestões de busca do YouTube: "${q}"`, '', `${lista.length} sugestões (região ${REGIAO}). O que aparece no autocomplete é o que as pessoas digitam.`, '', ...lista.map((s) => `- ${s.termo}`)].join('\n');
  salvar(`sugestoes-${slug(q)}`, { comando: 'sugestoes', termo: q, sugestoes: lista }, md);
}

async function meus() {
  const canalDir = pos[0]; if (!canalDir) throw new Error('Uso: meus <pastaDoCanal>');
  const fh = path.join(canalDir, 'historico.json');
  if (!fs.existsSync(fh)) throw new Error(`Sem ${fh}. Rode "lote.mjs historico ${canalDir}" (skill canal-producao) primeiro.`);
  const h = JSON.parse(fs.readFileSync(fh, 'utf8'));
  const postados = h.videos.filter((e) => e.postado?.youtubeId && !e.postado.privado && !(e.postado.publicaEm && Date.parse(e.postado.publicaEm) > Date.now()));
  if (!postados.length) throw new Error('Nenhum vídeo com link do YouTube no histórico. Marque com "lote.mjs postado <serie.json> <id> --yt <url>".');
  const dados = await detalhes(postados.map((e) => e.postado.youtubeId));
  const porId = Object.fromEntries(dados.map((d) => [d.id, d]));
  for (const e of postados) {
    const d = porId[e.postado.youtubeId]; if (!d) { console.error(`Não achei ${e.postado.youtubeId} (${e.titulo}); privado ou removido?`); continue; }
    e.metricas = { ...(e.metricas || {}), youtube: { views: d.views, likes: d.likes, comentarios: d.comentarios, viewsDia: d.viewsDia, likesPct: d.likesPct, dias: d.dias, em: hoje() } };
    d.formato = e.formato; d.chave = e.chave;
  }
  gravarJSON(fh, h, 1);
  const med = mediana(dados.map((d) => d.viewsDia));
  const formatos = {};
  for (const d of dados) (formatos[d.formato || '—'] ||= []).push(d.viewsDia);
  const acima = dados.filter((d) => d.viewsDia >= 2 * med).map((d) => `- ${d.titulo} (${fmt(d.viewsDia)}/dia)`);
  const destaques = dados.length < 3 ? ['Poucos vídeos postados para comparar (mínimo 3).'] : acima.length ? acima : ['Nenhum por enquanto.'];
  const extra = ['', '## Por formato (mediana de views/dia)', '', ...Object.entries(formatos).map(([f, a]) => `- ${f}: ${fmt(mediana(a))} (${a.length} vídeo(s))`), '',
    `## Acima de 2x a mediana do canal (${fmt(med)}/dia): repita o tema ou o formato`, '', ...destaques, '',
    'historico.json atualizado; rode "lote.mjs historico <canal>" para refazer o historico.md com as views.'].join('\n');
  const { md, resumo: r } = relatorio('Meus vídeos', { canal: path.basename(path.resolve(canalDir)), postados: postados.length }, dados, extra);
  salvar('meus', { comando: 'meus', unidades, resumo: r, videos: dados }, md);
}

const cmds = { buscar, canal, alta, sugestoes, meus };
if (!cmds[cmd]) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\nimport')[0]); process.exit(cmd ? 1 : 0); }
cmds[cmd]().catch((e) => { console.error(e.message); process.exit(1); });
