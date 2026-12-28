import fs from 'node:fs';
import path from 'node:path';
import { ler, lerJSON } from '../../core/arquivos.mjs';
import { moldeDaFrase, primeiraFrase } from './dados.mjs';

export const falado = (t) => String(t || '').split('\n').filter((l) => l.trim() && !l.trim().startsWith('#')).join(' '); // roteiro sem as linhas de comentário
export const rel = (de, f) => path.relative(de, f).split(path.sep).join('/');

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
    const frames = total && fs.existsSync(path.join(d, 'frames')) ? fs.readdirSync(path.join(d, 'frames')).filter((f) => /^f\d{4}\.jpg$/.test(f)).length : 0;
    const status = v.status || 'ideia';
    let progresso = PROGRESSO[status] ?? 0;
    if (status === 'renderizando' && total) progresso = 55 + Math.round(30 * Math.min(frames / total, 1));
    return {
      id: v.id, slug: v.slug, estiloLemo: v.estiloLemo || null, podeEscolherEstilo: !v.projeto && ['roteiro', 'ideia'].includes(status), titulo: pub?.titulo || v.titulo || v.slug, formato: v.modo ? `${v.skill}/${v.modo}` : v.skill, status, progresso,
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

export function pastasDeLotes(canal, limite = 20) {
  const pasta = path.join(canal, 'lotes');
  if (!fs.existsSync(pasta)) return [];
  const lotes = [];
  for (const nome of fs.readdirSync(pasta).sort().reverse()) {
    const dir = path.join(pasta, nome);
    if (fs.existsSync(path.join(dir, 'serie.json'))) lotes.push(dir);
    if (lotes.length >= limite) break;
  }
  return lotes;
}

export function lotesDe(canal) {
  return pastasDeLotes(canal).map((dir) => videosDoLote(canal, dir));
}

// O limite de envio só depende do status e do registro do YouTube.
// Evita carregar roteiros, capas e milhares de frames para contar os vídeos.
export function contarProntos(lote, pedidos) {
  const serie = JSON.parse(fs.readFileSync(path.join(lote, 'serie.json'), 'utf8'));
  return serie.videos.filter((v) => {
    if (v.status !== 'publicacao-ok' || (pedidos.size && !pedidos.has(v.id))) return false;
    const registro = path.join(lote, `${v.id}-${v.slug}`, 'publicacao', 'youtube.json');
    return !lerJSON(registro, null)?.id;
  }).length;
}
