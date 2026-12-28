// Lê tudo o que as outras skills já gravam na pasta de um canal e devolve um resumo pronto para o relatório
// da semana (semana.mjs) e para o app (app.mjs). Só lê: não chama rede nem muda arquivo.
//
//   historico.json          vídeos de todos os lotes (lote.mjs), com views (yt.mjs meus) e Analytics (youtube.mjs metricas)
//   lotes/*/serie.json      lotes em andamento; <projeto>/out/qa.json = QA do MP4
//   pauta.md                ideias (colunas Prioridade e Status)
//   canal.md                nome do canal (1º título)
//   pesquisa/*-semana.json  relatórios anteriores desta skill
import { MOLDES, moldeDaFrase, primeiraFrase } from '../../core/producao/moldes.mjs';
import { ler, lerJSON } from '../../core/arquivos.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const AQUI = path.dirname(fileURLToPath(import.meta.url));
export { MOLDES, moldeDaFrase, primeiraFrase };

export { lerJSON };
export const hoje = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const sem = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
export const mediana = (a) => { const s = a.filter((x) => x != null && !Number.isNaN(x)).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const dia = (iso) => (iso ? String(iso).slice(0, 10) : null);
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

export const ehCanal = (d) => ['canal.md', 'historico.json', 'lotes'].some((f) => fs.existsSync(path.join(d, f)));
// <pasta> pode ser um canal ou a pasta que tem os canais (padrão ~/canais)
export function canaisEm(pasta) {
  if (ehCanal(pasta)) return [pasta];
  if (!fs.existsSync(pasta)) return [];
  return fs.readdirSync(pasta, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .map((d) => path.join(pasta, d.name)).filter(ehCanal).sort();
}

// status que contam como "em produção" (o resto: pronto para postar, agendado, no ar)
const PRODUCAO = ['ideia', 'roteiro', 'aguardando-voz', 'voz-ok', 'timing-ok', 'stills-ok', 'renderizando', 'frames-ok', 'erro'];
const PRONTO = ['pronto', 'publicacao-ok', 'enviado-privado'];

function metricasDe(e) {
  const ya = e.metricas?.youtubeAnalytics || {}, yt = e.metricas?.youtube || {};
  return { ret3: ya.retencao3sPct ?? null, assist: ya.assistidoPct ?? null, vdia: ya.viewsEngajadasDia ?? yt.viewsDia ?? null,
    views: ya.viewsEngajadas || yt.views || null, feed: ya.feedShortsPct ?? null, inscritos: ya.inscritos ?? null };
}

function agrupar(lista, chave, nome) {
  const g = {};
  for (const v of lista) { const k = chave(v); if (k) (g[k] ||= []).push(v); }
  return Object.entries(g).map(([id, vs]) => ({
    id, nome: nome(id), n: vs.length,
    ret3: mediana(vs.map((v) => v.m.ret3)), assist: mediana(vs.map((v) => v.m.assist)), vdia: mediana(vs.map((v) => v.m.vdia)), feed: mediana(vs.map((v) => v.m.feed)),
  }));
}
const porRet = (a, b) => (b.ret3 ?? -1) - (a.ret3 ?? -1) || (b.assist ?? -1) - (a.assist ?? -1) || (b.vdia ?? -1) - (a.vdia ?? -1);

function lerPauta(canal) {
  const linhas = ler(path.join(canal, 'pauta.md')).split('\n').filter((l) => l.trim().startsWith('|'));
  const cab = linhas.find((l) => /prioridade/i.test(l));
  if (!cab) return { ideias: 0, altas: 0 };
  const cols = cab.split('|').map(sem), iP = cols.indexOf('prioridade'), iS = cols.indexOf('status');
  let ideias = 0, altas = 0;
  for (const l of linhas) {
    const c = l.split('|').map(sem);
    if (!/^\d+$/.test(c[1] || '')) continue;
    const st = c[iS] || 'ideia';
    if (st.startsWith('ideia')) { ideias++; if ((c[iP] || '').startsWith('alta')) altas++; }
  }
  return { ideias, altas };
}

function nomeDoCanal(canal) {
  return (/^#\s*(.+)/m.exec(ler(path.join(canal, 'canal.md'))) || [])[1]?.trim() || path.basename(canal);
}

export function ultimoRelatorio(canal) {
  const p = path.join(canal, 'pesquisa');
  const fs_ = fs.existsSync(p) ? fs.readdirSync(p).filter((f) => /-semana\.json$/.test(f)).sort() : [];
  return fs_.length ? lerJSON(path.join(p, fs_.at(-1)), null) : null;
}

// ---------- o resumo de um canal ----------
export function lerCanal(canal) {
  const agora = hoje(), h = lerJSON(path.join(canal, 'historico.json'), { videos: [] });
  const vids = h.videos.map((e) => {
    const pub = dia(e.postado?.publicaEm || e.postado?.data), noAr = !!e.postado && !e.postado.privado && !!pub && pub <= agora;
    const molde = e.molde || moldeDaFrase(e.gancho || '') || null;
    const qa = e.projeto ? lerJSON(path.join(canal, e.projeto, 'out', 'qa.json'), null) : null;
    return { chave: e.chave, lote: e.lote, id: e.id, titulo: e.titulo, formato: e.formato || '—', status: e.status, molde, moldeAuto: !e.molde || !!e.moldeAuto,
      gancho: e.gancho || '', pub, noAr, idade: noAr ? diasEntre(pub, agora) : null,
      ytAgenda: dia(e.agendamento?.youtube || e.postado?.publicaEm),
      yt: e.postado?.youtube || null, capa: e.capa || null, arquivo: e.arquivo || null,
      qa: qa ? (qa.ok ? (qa.avisos?.length ? 'aviso' : 'ok') : 'falhou') : null, qaFalhas: qa?.falhas || [], m: metricasDe(e) };
  });

  const noAr = vids.filter((v) => v.noAr), comDados = noAr.filter((v) => v.m.ret3 != null || v.m.assist != null || v.m.vdia != null);
  const moldes = agrupar(comDados, (v) => v.molde, (id) => MOLDES[id]?.nome || id).sort(porRet);
  const formatos = agrupar(comDados, (v) => v.formato, (id) => id).sort((a, b) => (b.vdia ?? -1) - (a.vdia ?? -1));
  const geral = { ret3: mediana(comDados.map((v) => v.m.ret3)), assist: mediana(comDados.map((v) => v.m.assist)), vdia: mediana(comDados.map((v) => v.m.vdia)) };

  // vídeos com 5+ dias no ar e menos da metade da mediana de views/dia do canal
  const morreram = geral.vdia ? comDados.filter((v) => v.idade >= 5 && v.m.vdia != null && v.m.vdia < geral.vdia / 2).sort((a, b) => a.m.vdia - b.m.vdia) : [];
  const semana = noAr.filter((v) => v.idade <= 7).sort((a, b) => (b.pub || '').localeCompare(a.pub || ''));

  // recomendações para o próximo lote
  const rec = [], conf = moldes.filter((g) => g.n >= 2 && g.ret3 != null);
  if (conf.length) rec.push(`Repita os moldes ${conf.slice(0, 2).map((g) => `"${g.nome}" (${Math.round(g.ret3)} % em ~3 s)`).join(' e ')}, com temas novos.`);
  const pior = conf.length >= 3 ? conf.at(-1) : null;
  if (pior && geral.ret3 != null && pior.ret3 < geral.ret3 - 5) rec.push(`Evite o molde "${pior.nome}": ${Math.round(pior.ret3)} % em ~3 s, abaixo da mediana do canal (${Math.round(geral.ret3)} %).`);
  const usados = new Set(moldes.filter((g) => g.n >= 2).map((g) => g.id)), testar = Object.keys(MOLDES).filter((k) => !usados.has(k));
  if (testar.length) rec.push(`Teste 1 ou 2 vídeos com molde ainda sem dados suficientes: ${testar.slice(0, 3).map((k) => `"${MOLDES[k].nome}"`).join(', ')}.`);
  const fmt = formatos.filter((g) => g.vdia != null);
  if (fmt.length >= 2) rec.push(`O formato que o algoritmo mais empurrou foi ${fmt[0].nome} (${Math.round(fmt[0].vdia)} views/dia de mediana).`);
  if (!comDados.length) rec.splice(0, rec.length, 'Ainda não há métricas: depois que os primeiros vídeos passarem uns dias no ar (e o relatório rodar com rede), ele compara os moldes. Até lá, varie os moldes de gancho dentro do lote.');

  // pendências
  const ate = (n) => new Date(Date.parse(agora) + n * 864e5).toISOString().slice(0, 10);
  const calendario = [];
  for (const v of vids) {
    if (v.ytAgenda && v.ytAgenda >= agora && v.ytAgenda <= ate(14)) calendario.push({ data: v.ytAgenda, titulo: v.titulo, capa: v.capa, enviado: !!v.yt, link: v.yt });
  }
  calendario.sort((a, b) => a.data.localeCompare(b.data));

  // lotes ainda com vídeo em produção
  const lotes = {};
  for (const v of vids) (lotes[v.lote] ||= []).push(v);
  const emAndamento = Object.entries(lotes).filter(([, vs]) => vs.some((v) => PRODUCAO.includes(v.status) || PRONTO.includes(v.status)))
    .map(([lote, vs]) => ({ lote, videos: vs.sort((a, b) => String(a.id).localeCompare(String(b.id))).map((v) => ({ id: v.id, titulo: v.titulo, formato: v.formato, status: v.status, qa: v.qa, qaFalhas: v.qaFalhas, molde: v.molde })) }))
    .sort((a, b) => b.lote.localeCompare(a.lote));

  const conta = (f) => vids.filter(f).length;
  return {
    canal: path.basename(canal), nome: nomeDoCanal(canal), pasta: canal, gerado: new Date().toISOString(),
    totais: { videos: vids.length, noAr: noAr.length, agendados: conta((v) => v.status === 'agendado'), prontos: conta((v) => PRONTO.includes(v.status)),
      producao: conta((v) => PRODUCAO.includes(v.status)), erros: conta((v) => v.status === 'erro' || v.qa === 'falhou') },
    geral, moldes, formatos, recomendacoes: rec, pauta: lerPauta(canal),
    semana: semana.map(resumo), morreram: morreram.map(resumo), melhores: [...comDados].sort((a, b) => (b.m.vdia ?? -1) - (a.m.vdia ?? -1)).slice(0, 5).map(resumo),
    calendario, lotes: emAndamento,
  };
}
const resumo = (v) => ({ titulo: v.titulo, formato: v.formato, molde: v.molde, moldeNome: MOLDES[v.molde]?.nome || v.molde || '—', gancho: v.gancho, pub: v.pub, idade: v.idade, capa: v.capa, yt: v.yt, ...v.m });

// ---------- disco que o "lote.mjs limpar" liberaria (mesma lista de lá) ----------
const LIXO = ['frames', 'stills', 'node_modules', 'out/music.wav', 'out/sfx.wav', 'out/premix.wav', 'out/voice44.wav', 'out/mix_final.wav'];
function tamanho(f) {
  try { const st = fs.statSync(f); return st.isDirectory() ? fs.readdirSync(f).reduce((s, x) => s + tamanho(path.join(f, x)), 0) : st.size; } catch { return 0; }
}
export function discoLiberavel(canal) {
  const h = lerJSON(path.join(canal, 'historico.json'), { videos: [] });
  let bytes = 0, videos = 0;
  for (const e of h.videos) {
    if (e.status !== 'postado' || !e.projeto) continue;
    const b = LIXO.reduce((s, f) => s + tamanho(path.join(canal, e.projeto, f)), 0);
    if (b > 0) { bytes += b; videos++; }
  }
  return { bytes, videos };
}
