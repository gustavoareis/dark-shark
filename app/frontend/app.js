import { criarGaleria } from './estilos.js';
// Dark Shark: interface (sem dependências). Fala com o app.mjs por /api, com o código da sessão no cabeçalho.
const CODIGO = document.querySelector('meta[name=painel]').content;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const arquivo = (canal, f) => `/arquivo?k=${CODIGO}&f=${encodeURIComponent(`${canal}/${f}`)}`;

async function api(metodo, url, corpo) {
  const r = await fetch(url, { method: metodo, headers: { 'x-painel': CODIGO, ...(corpo ? { 'content-type': 'application/json' } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || `Erro ${r.status}`);
  return j;
}
const get = (u) => api('GET', u), post = (u, b) => api('POST', u, b), put = (u, b) => api('PUT', u, b);

// ---------- formatação ----------
const nf = new Intl.NumberFormat('pt-BR');
function num(n) {
  if (n == null || Number.isNaN(n)) return '—';
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace('.', ',') + ' mi';
  if (a >= 1e3) return (n / 1e3).toFixed(a >= 1e4 ? 0 : 1).replace('.', ',') + ' mil';
  return nf.format(Math.round(n));
}
const reais = (n) => (n == null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: n >= 1000 ? 0 : 2 }));
const horas = (min) => (min == null ? '—' : `${num(min / 60)} h`);
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const dataCurta = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().slice(0, 2).join('/') : '—');
function quando(iso) { // "sex 18/12 às 18h"
  if (!iso) return '';
  const d = new Date(iso);
  const h = d.getMinutes() ? `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}` : `${d.getHours()}h`;
  return `${DIAS[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} às ${h}`;
}
function idade(iso) {
  if (!iso) return '';
  const d = Math.round((Date.now() - Date.parse(iso)) / 864e5);
  return d <= 0 ? 'hoje' : d === 1 ? 'há 1 dia' : d < 60 ? `há ${d} dias` : d < 730 ? `há ${Math.round(d / 30)} meses` : `há ${Math.round(d / 365)} anos`;
}
const duracao = (s) => (s == null ? '' : s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
const pctTxt = (x) => (x == null ? '—' : `${Math.round(x)} %`);
function comFuso(local) { // "2026-12-18T18:00" → "2026-12-18T18:00:00-03:00" (fuso deste PC)
  if (!local) return null;
  const off = -new Date(local).getTimezoneOffset(), s = off >= 0 ? '+' : '-', a = Math.abs(off);
  return `${local.length === 16 ? local + ':00' : local}${s}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
}
function paraLocal(iso) { // ISO com fuso → valor de <input type=datetime-local>
  if (!iso) return '';
  const d = new Date(iso); if (Number.isNaN(+d)) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function avisar(msg, tipo = '') {
  const el = document.createElement('div');
  el.className = `aviso ${tipo}`; el.textContent = msg;
  $('#avisos').append(el);
  setTimeout(() => el.remove(), tipo === 'ruim' ? 9000 : 5000);
}
const tentar = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { avisar(e.message, 'ruim'); } };

// ---------- estado ----------
let E = null; // /api/estado
const IA = () => E?.ia?.nome || 'Claude'; // a IA que o app chama: Claude (Claude Code) ou Codex
const S = { aba: 'producao', canalIdeias: localStorage.getItem('canalIdeias') || '', cacada: null, ordem: 'outlier', filtroProd: 'todos', sub: 'producao', periodo: +(localStorage.getItem('periodo') || 28), producao: null, diarios: {} };
const nomeCanal = (c) => E?.canais.find((x) => x.canal === c)?.nome || c;
const canalDe = (c) => E?.canais.find((x) => x.canal === c);

async function carregar() {
  E = await get('/api/estado');
  if (!S.canalIdeias || !canalDe(S.canalIdeias)) S.canalIdeias = E.canais[0]?.canal || '';
  desenharTopo(E.tarefas);
}

// ---------- topo: cota de envios, tarefas, tema ----------
function desenharTopo(ts) {
  const u = E.uploads, zera = new Date(u.zeraEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }).replace(':00', 'h');
  $('#cota').className = 'cota' + (u.n >= u.limite || u.cabem < 1 ? ' cheia' : '');
  const pct = u.limiteUnidades ? Math.min(100, Math.round((100 * u.unidades) / u.limiteUnidades)) : 0;
  const gasto = Object.entries(u.porTipo || {}).sort((a, b) => b[1] - a[1]).map(([k, x]) => `${k}: ${x.toLocaleString('pt-BR')}`).join(' · ') || 'nada ainda';
  $('#cota').innerHTML = `<span>Envios hoje</span><strong class="num">${u.n}/${u.limite}</strong><span class="bolinhas">${Array.from({ length: u.limite }, (_, i) => `<i class="b${i < u.n ? ' usada' : ''}"></i>`).join('')}</span>`
    + `<span title="Unidades da YouTube Data API gastas hoje neste PC (estimativa; pesquisa e envio somam juntos no mesmo projeto do Google). ${esc(gasto)}">Cota Google <strong class="num${pct >= 80 ? ' alerta' : ''}">${pct} %</strong> · cabem ${u.cabem} envio${u.cabem === 1 ? '' : 's'}</span><span>Volta às ${esc(zera)}</span>`;
  const ativas = ts.filter((t) => t.estado === 'rodando' || t.estado === 'na-fila').length;
  $('#n-tarefas').hidden = !ativas; $('#n-tarefas').textContent = ativas;
}
function aplicarTema(t) { document.documentElement.dataset.tema = t; localStorage.setItem('tema-v2', t); $('#nome-tema').textContent = t === 'escuro' ? 'Tema claro' : 'Tema escuro'; }
aplicarTema(localStorage.getItem('tema-v2') || 'claro');
$('#btn-tema').onclick = () => { aplicarTema(document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro'); if (S.aba === 'painel') desenharPainel(); };

const galeria = criarGaleria({
  get, post, codigo: CODIGO, esc, temCanal: () => !!E.canais.length,
  novoLote: (id) => {
    if (!E.canais.length) { location.hash = 'canais'; return; }
    dialogoNovoLote(id);
  },
});

// ---------- abas ----------
async function irPara(aba) {
  S.aba = ['ideias', 'canais', 'producao', 'painel', 'estilos'].includes(aba) ? aba : 'producao';
  $$('.abas a').forEach((a) => a.classList.toggle('ativa', a.dataset.aba === S.aba));
  $$('.aba').forEach((s) => { s.hidden = s.id !== `aba-${S.aba}`; });
  await desenharAba();
}
async function desenharAba() {
  try {
    if (S.aba === 'estilos') await galeria.abrir();
    else if (S.aba === 'ideias') await desenharIdeias();
    else if (S.aba === 'canais') desenharCanais();
    else if (S.aba === 'producao') await desenharProducao();
    else await carregarPainel();
  } catch (e) { avisar(e.message, 'ruim'); }
}
window.addEventListener('hashchange', () => irPara(location.hash.slice(1)));

// cabeçalho de cada aba: título grande com os canais em círculos (foto do canal ou a inicial numa cor da paleta)
function circulosCanais(sel) {
  return `<span class="circulos">${E.canais.map((c, i) => `<button class="circulo c${i % 4}${c.canal === sel ? ' ativo' : ''}" data-circulo="${esc(c.canal)}" title="${esc(c.nome)}" aria-label="${esc(c.nome)}" aria-pressed="${c.canal === sel}">${c.youtube?.foto ? `<img alt="" src="${esc(c.youtube.foto)}">` : esc((c.nome || '?').trim()[0] || '?')}</button>`).join('')}</span>`;
}
const cabecalho = ({ titulo, circulos = '', filtro = '', dir = '' }) => `<header class="cab-pagina"><div class="esq"><h1 class="titulo-grande">${esc(titulo)}${circulos}</h1>${filtro}</div>${dir ? `<div class="dir">${dir}</div>` : ''}</header>`;
const semCanais = () => `<div class="vazio"><h2>Nenhum canal ainda</h2><p>Cada canal é uma pasta em <code>${esc(E.raiz)}</code> com um <code>canal.md</code>. Crie o primeiro na aba Canais.</p><a class="btn prim" href="#canais">Ir para Canais</a></div>`;
const opcoesCanais = (sel) => E.canais.map((c) => `<option value="${esc(c.canal)}"${c.canal === sel ? ' selected' : ''}>${esc(c.nome)}</option>`).join('');

// =====================================================================
// IDEIAS
// =====================================================================
async function desenharIdeias() {
  const el = $('#aba-ideias');
  if (!E.canais.length) { el.innerHTML = semCanais(); return; }
  const c = canalDe(S.canalIdeias), { cacadas } = await get(`/api/ideias?canal=${encodeURIComponent(S.canalIdeias)}`);
  if (!S.cacada || !cacadas.some((x) => x.arquivo === S.cacada)) S.cacada = cacadas[0]?.arquivo || null;
  const atual = cacadas.find((x) => x.arquivo === S.cacada);
  const ord = { outlier: (a, b) => (b.outlier ?? -1) - (a.outlier ?? -1), vdia: (a, b) => (b.viewsDia ?? 0) - (a.viewsDia ?? 0), views: (a, b) => (b.views ?? 0) - (a.views ?? 0), novos: (a, b) => String(b.publicado).localeCompare(String(a.publicado)) }[S.ordem];
  const vids = atual ? [...atual.videos].sort(ord) : [];
  const ideias = c.pauta.filter((p) => /^ideia/i.test(p.status));
  const termoPadrao = (c.campos['Palavras-chave do nicho'] || '').split(',')[0].trim();
  el.innerHTML = `
  ${cabecalho({ titulo: 'Ideias', circulos: E.canais.length > 1 ? circulosCanais(S.canalIdeias) : '', filtro: `<button class="filtro-atual" disabled>${esc(c.nome)}</button>`,
    dir: `<button class="btn" data-claude="pesquisa" data-canal="${esc(S.canalIdeias)}" title="O ${IA()} pesquisa as tendências do nicho e atualiza a pauta">Pesquisar tendências</button>` })}
  <div class="barra">
    <input id="i-termos" placeholder="Caçar ideias: ${esc(termoPadrao || 'ex.: curiosidades históricas')}" style="flex:1;min-width:220px">
    <select id="i-dias" aria-label="Período"><option value="7">7 dias</option><option value="30" selected>30 dias</option><option value="90">90 dias</option><option value="365">1 ano</option></select>
    <select id="i-formato" aria-label="Formato"><option value="">Shorts</option><option value="1">Shorts e longos</option></select>
    <button class="btn prim" id="i-cacar">Caçar</button>
  </div>
  <details class="cartao pauta"><summary>Pauta: ${ideias.length} ideia(s) esperando produção${c.pauta.length > ideias.length ? ` · ${c.pauta.length - ideias.length} já em produção ou publicada(s)` : ''}</summary>
    ${c.pauta.length ? `<div style="overflow:auto"><table><thead><tr><th>#</th><th>Ideia</th><th>Gancho</th><th>Formato</th><th>Prioridade</th><th>Status</th></tr></thead><tbody>${c.pauta.map((p) => `<tr><td>${p.n}</td><td>${esc(p.ideia)}</td><td class="fraco">${esc(p.gancho)}</td><td>${esc(p.formato)}</td><td>${esc(p.prioridade)}</td><td>${esc(p.status)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="fraco">A pauta.md ainda está vazia. Cace ideias abaixo e use "Pôr na pauta", ou peça ao ${IA()} para pesquisar tendências.</p>'}
  </details>
  ${cacadas.length ? `<div class="cacadas"><span class="fraco mini">Caçadas salvas:</span>${cacadas.slice(0, 12).map((x) => `<button class="chip${x.arquivo === S.cacada ? ' ativo' : ''}" data-cacada="${esc(x.arquivo)}">${esc(x.termos)} <span class="fraco">· ${dataCurta(x.data)}</span></button>`).join('')}
    <span class="espaco"></span><label class="fraco mini">Ordenar <select id="i-ordem"><option value="outlier">Maior outlier</option><option value="vdia">Mais views por dia</option><option value="views">Mais views</option><option value="novos">Mais recentes</option></select></label></div>` : ''}
  ${atual ? `<div class="grade-ideias">${vids.map(cartaoIdeia).join('')}</div>` : `<div class="vazio"><h2>Nenhuma caçada ainda</h2><p>Escreva um tema do nicho e clique em Caçar. O app busca os vídeos do período no YouTube e mostra quais estouraram além do tamanho do canal (outlier = views ÷ inscritos). Precisa da chave da YouTube Data API (skill canal-pesquisa).</p></div>`}`;
  $('#i-ordem') && ($('#i-ordem').value = S.ordem);
  $$('[data-circulo]', el).forEach((b) => { b.onclick = () => { S.canalIdeias = b.dataset.circulo; localStorage.setItem('canalIdeias', S.canalIdeias); S.cacada = null; desenharIdeias(); }; });
  $('#i-ordem') && ($('#i-ordem').onchange = (e) => { S.ordem = e.target.value; desenharIdeias(); });
  const cacar = tentar(async () => {
    const termos = $('#i-termos').value.trim() || termoPadrao;
    if (!termos) return avisar('Escreva o que caçar.', 'ruim');
    await post('/api/ideias/cacar', { canal: S.canalIdeias, termos, dias: +$('#i-dias').value, longos: !!$('#i-formato').value });
    avisar(`Caçando "${termos}"… aparece aqui quando terminar.`); S.cacada = null; atualizarTarefas();
  });
  $('#i-cacar').onclick = cacar;
  $('#i-termos').onkeydown = (e) => { if (e.key === 'Enter') cacar(); };
  $$('[data-cacada]', el).forEach((b) => { b.onclick = () => { S.cacada = b.dataset.cacada; desenharIdeias(); }; });
  $$('[data-pauta]', el).forEach((b) => { b.onclick = () => dialogoPauta(vids.find((v) => v.id === b.dataset.pauta)); });
}
function cartaoIdeia(v) {
  const forte = v.outlier != null && v.outlier >= 5;
  return `<article class="cartao ideia">
    <div class="thumb"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/mqdefault.jpg">
      ${v.outlier != null ? `<span class="outlier${forte ? ' forte' : ''}" title="views ÷ inscritos do canal">${v.outlier.toFixed(1).replace('.', ',')}x</span>` : ''}
      ${v.duracaoS ? `<span class="dur">${duracao(v.duracaoS)}</span>` : ''}</div>
    <div class="corpo">
      <div class="titulo" title="${esc(v.titulo)}">${esc(v.titulo)}</div>
      <div class="fraco mini">${esc(v.canal)}${v.inscritos != null ? ` · ${num(v.inscritos)} inscritos` : ''}</div>
      <div class="mini"><strong class="num">${num(v.views)}</strong> views · <span class="num">${num(v.viewsDia)}</span>/dia · <span class="fraco">${idade(v.publicado)}</span></div>
      <div class="acoes"><button class="btn pequeno" data-pauta="${esc(v.id)}">Pôr na pauta</button><a class="btn pequeno fantasma" href="${esc(v.url || `https://www.youtube.com/watch?v=${v.id}`)}" target="_blank" rel="noopener noreferrer">Abrir ↗</a></div>
    </div></article>`;
}
function dialogoPauta(v) {
  const c = canalDe(S.canalIdeias), fmt = (c.campos.Formato || '').split('|')[0].trim();
  const origem = `"${v.titulo}" (${v.canal}): ${num(v.views)} views, ${num(v.viewsDia)}/dia${v.outlier != null ? `, ${v.outlier.toFixed(1).replace('.', ',')}x os inscritos` : ''} · ${v.url || 'https://youtu.be/' + v.id}`;
  abrirDialogo(`<h2>Pôr na pauta de ${esc(c.nome)}</h2>
    <p class="fraco mini" style="margin:0">Referência: <strong>${esc(v.titulo)}</strong>. Use o <em>padrão</em> (tema, tipo de gancho, promessa) e escreva um título seu, sem copiar.</p>
    <label class="campo">Ideia (título provisório, seu)<input name="ideia" required placeholder="Um título novo com o mesmo padrão"></label>
    <label class="campo">Gancho (1ª frase falada)<input name="gancho" placeholder="Opcional"></label>
    <div class="form2"><label class="campo">Formato<input name="formato" value="${esc(fmt)}"></label>
      <label class="campo">Prioridade<select name="prioridade"><option>alta</option><option selected>média</option><option>baixa</option></select></label></div>
    <label class="campo">Padrão de origem (dado)<textarea name="origem" rows="2">${esc(origem)}</textarea></label>
    <div class="rodape"><button class="btn" value="cancelar" formnovalidate>Cancelar</button><button class="btn prim" value="ok">Adicionar</button></div>`,
  async (f) => {
    const r = await post('/api/pauta', { canal: S.canalIdeias, ideia: f.ideia.value, gancho: f.gancho.value, formato: f.formato.value, prioridade: f.prioridade.value, origem: f.origem.value });
    avisar(`Ideia #${r.n} adicionada à pauta.`, 'bom'); await carregar(); desenharIdeias();
  });
}

// =====================================================================
// CANAIS
// =====================================================================
const CAMPOS = ['Nicho', 'Público', 'Formato', 'Persona', 'Voz (Voice Studio)', 'Estilo da voz', 'Tom', 'Frequência', 'Horários', 'Fuso',
  'Conteúdo para crianças (YouTube)', 'Hashtags fixas', 'Palavras-chave do nicho', 'Concorrentes de referência', 'Evitar'];
const DICAS = { Formato: 'video-cartoon | video-low-poly | video-animado/<modo> (desenhado, estilos, 3d, avatarzinho)', Persona: 'só no video-low-poly (ex.: mago)', Horários: '18:00 (ou 12:00, 18:00), no fuso abaixo', Fuso: 'America/Sao_Paulo (padrão: -03:00, Brasília) ou outro, ex.: Europe/Lisbon', Frequência: 'ex.: 1 por dia', 'Conteúdo para crianças (YouTube)': 'sim ou não (decisão sua)' };
const avatar = (c) => (c.youtube?.foto ? `<img class="avatar" alt="" src="${esc(c.youtube.foto)}">` : `<span class="avatar">${esc((c.nome || '?').trim()[0]?.toUpperCase() || '?')}</span>`);

function desenharCanais() {
  const el = $('#aba-canais');
  el.innerHTML = `${cabecalho({ titulo: 'Canais', circulos: circulosCanais(null), filtro: `<span class="fraco mini">Pasta dos canais: <code>${esc(E.raiz)}</code></span>`, dir: '<button class="btn prim" data-novo-canal>+ Novo canal</button>' })}
  <div class="grade-canais">${E.canais.map((c) => {
    const yt = c.youtube, r = c.resumo, semReceita = c.diario?.receita === 'sem-permissao';
    return `<article class="cartao canal">
      <div class="canal-cab">${avatar(c)}<div style="min-width:0"><h3>${esc(c.nome)}</h3><div class="fraco mini">${yt ? `${esc(yt.handle || yt.titulo)} · ${num(+yt.inscritos)} inscritos` : esc(c.canal)}</div></div></div>
      <div class="chips">${c.logado ? '<span class="tag bom">✓ YouTube conectado</span>' : '<span class="tag alerta">YouTube não conectado</span>'}
        ${c.campos['Voz (Voice Studio)'] ? '<span class="tag bom">✓ voz</span>' : '<span class="tag alerta">sem voz</span>'}
        ${semReceita ? '<span class="tag alerta" title="O login foi feito antes da permissão de receita">sem receita</span>' : ''}</div>
      <div class="linhas">
        <div><span>Nicho</span><span>${esc(c.campos.Nicho || '—')}</span></div>
        <div><span>Formato</span><span>${esc(c.campos.Formato || '—')}</span></div>
        <div><span>Frequência</span><span>${esc(c.campos['Frequência'] || '—')}</span></div>
        <div><span>Vídeos</span><span>${r ? `${r.totais.noAr} no ar · ${r.totais.agendados} agendado(s) · ${r.totais.producao} em produção` : '—'}</span></div>
        <div><span>Pauta</span><span>${c.pauta.filter((p) => /^ideia/i.test(p.status)).length} ideia(s)</span></div>
      </div>
      <div class="acoes">
        <button class="btn pequeno" data-perfil="${esc(c.canal)}">Editar perfil</button>
        <button class="btn pequeno" data-yt="login" data-canal="${esc(c.canal)}">${c.logado ? (semReceita ? 'Reconectar (ver receita)' : 'Reconectar YouTube') : 'Conectar YouTube'}</button>
        <button class="btn pequeno" data-yt="numeros" data-canal="${esc(c.canal)}"${c.logado ? '' : ' disabled title="Conecte o YouTube primeiro"'}>Atualizar números</button>
        <button class="btn pequeno" data-yt="semana" data-canal="${esc(c.canal)}" title="Relatório da semana: o que repetir no próximo lote">Relatório da semana</button>
        <button class="btn pequeno fantasma" data-abrir="." data-canal="${esc(c.canal)}">Abrir pasta</button>
      </div></article>`;
  }).join('')}</div>
  <section class="cartao config" id="config"><div class="lote-cab"><strong>Configuração deste PC</strong><span class="fraco mini">o que as skills precisam para produzir sozinhas</span><span class="acoes"><button class="btn pequeno" id="config-ver">Verificar de novo</button></span></div><div data-config class="fraco mini">Verificando…</div></section>
  <p class="fraco mini" style="margin-top:16px">Conectar YouTube abre o login do Google no navegador (escolha a conta e o canal certos). Precisa do <code>client_secret.json</code> da skill canal-publicacao. Para ver a receita estimada (AdSense), o login precisa ser feito depois desta versão: canais conectados antes mostram "sem receita" até reconectar.</p>`;
  $$('[data-perfil]', el).forEach((b) => { b.onclick = () => dialogoPerfil(canalDe(b.dataset.perfil)); });
  $('[data-novo-canal]', el).onclick = () => dialogoPerfil(null);
  $$('[data-circulo]', el).forEach((b) => { b.onclick = () => dialogoPerfil(canalDe(b.dataset.circulo)); b.title = `Editar o perfil de ${nomeCanal(b.dataset.circulo)}`; });
  $('#config-ver').onclick = () => desenharConfig(true);
  desenharConfig();
}
let CONFIG = null;
async function desenharConfig(forcar) {
  if (!CONFIG || forcar) CONFIG = await get('/api/verificar').catch((e) => ({ itens: [], erro: e.message }));
  desenharFaixaConfig();
  const el = $('[data-config]'); if (!el) return;
  if (CONFIG.erro) { el.textContent = CONFIG.erro; return; }
  let grupo = '';
  el.className = '';
  el.innerHTML = CONFIG.itens.map((i) => {
    const cab = i.grupo !== grupo ? `<div class="config-grupo">${esc((grupo = i.grupo))}</div>` : '';
    return `${cab}<div class="config-item"><span class="tag ${i.ok ? 'bom' : i.obrigatorio ? 'ruim' : 'alerta'}">${i.ok ? '✓' : i.obrigatorio ? 'falta' : 'aviso'}</span><div><div>${esc(i.nome)} <span class="fraco mini">· ${esc(i.detalhe)}</span></div>${i.como ? `<div class="fraco mini">→ ${esc(i.como)}</div>` : ''}</div></div>`;
  }).join('');
}
function desenharFaixaConfig() {
  const f = $('#faixa-config'); if (!f || !CONFIG?.itens) return;
  const faltam = CONFIG.itens.filter((i) => !i.ok && i.obrigatorio);
  f.hidden = !faltam.length;
  f.innerHTML = faltam.length ? `<strong>Falta configurar:</strong> ${faltam.map((i) => esc(i.nome)).join(' · ')} <a class="btn pequeno" href="#canais">Ver como resolver</a>` : '';
}
async function dialogoPerfil(c) {
  const v = (k) => esc(c?.campos[k] || '');
  abrirDialogo(`<h2>${c ? `Perfil de ${esc(c.nome)}` : 'Novo canal'}</h2>
    <div class="form2"><label class="campo">Nome do canal<input name="nome" required value="${esc(c?.nome || '')}"></label>
    ${c ? `<label class="campo">Pasta<input value="${esc(c.canal)}" disabled></label>` : '<label class="campo">Pasta (opcional)<input name="pasta" placeholder="gerada do nome"></label>'}</div>
    <div class="form2">${CAMPOS.map((k) => k === 'Voz (Voice Studio)'
      ? `<label class="campo">${k}<select name="${esc(k)}" data-vozes><option value="${v(k)}">${v(k) || '— carregando vozes do Voice Studio…'}</option></select></label>`
      : `<label class="campo">${k}<input name="${esc(k)}" value="${v(k)}" placeholder="${esc(DICAS[k] || '')}"></label>`).join('')}</div>
    <div class="rodape"><button class="btn" value="cancelar" formnovalidate>Cancelar</button><button class="btn prim" value="ok">Salvar</button></div>`,
  async (f) => {
    const campos = Object.fromEntries(CAMPOS.map((k) => [k, f.elements[k].value]));
    if (c) await put('/api/canal', { canal: c.canal, nome: f.nome.value, campos });
    else { const r = await post('/api/canal', { nome: f.nome.value, pasta: f.pasta.value, campos }); S.canalIdeias = r.canal; }
    avisar('Perfil salvo no canal.md.', 'bom'); await carregar(); desenharCanais();
  });
  const sel = $('[data-vozes]'), atual = c?.campos['Voz (Voice Studio)'] || '';
  const r = await get('/api/vozes').catch((e) => ({ ok: false, erro: e.message, vozes: [] }));
  if (!sel.isConnected) return;
  const ops = r.vozes.map((x) => `<option value="${esc(x.id)}"${x.id === atual ? ' selected' : ''}>${esc(x.nome)}${x.nome !== x.id ? ` (${esc(x.id)})` : ''}</option>`);
  if (atual && !r.vozes.some((x) => x.id === atual)) ops.unshift(`<option value="${esc(atual)}" selected>${esc(atual)}</option>`);
  sel.innerHTML = `<option value="">${r.ok ? '— escolha a voz' : '— Voice Studio fechado'}</option>${ops.join('')}`;
  if (!r.ok) sel.title = r.erro;
}

// =====================================================================
// PRODUÇÃO
// =====================================================================
const EM_PRODUCAO = ['ideia', 'roteiro', 'aguardando-voz', 'voz-ok', 'timing-ok', 'stills-ok', 'renderizando', 'frames-ok', 'erro'];
const NA_FILA = ['pronto', 'publicacao-ok'];
const NO_AR = ['agendado', 'enviado-privado', 'postado'];
function etapa(v) {
  const T = {
    ideia: 'Ideia · falta o roteiro', roteiro: v.roteiroAprovado ? 'Roteiro aprovado · esperando a produção' : 'Roteiro · esperando sua revisão',
    'aguardando-voz': 'Narração · esperando a voz', 'voz-ok': 'Voz pronta · falta o timing', 'timing-ok': 'Timing ok · faltam as cenas',
    'stills-ok': 'Cenas ok · falta renderizar', renderizando: v.frames ? `Renderizando · ${v.frames.n}/${v.frames.total} quadros` : 'Renderizando',
    'frames-ok': 'Quadros prontos · montando o MP4', pronto: 'MP4 pronto · falta a publicação', 'publicacao-ok': 'Pronto para subir',
    'enviado-privado': 'No YouTube (privado)', agendado: 'Agendado', postado: 'No ar', erro: 'Erro · veja o log do lote',
  };
  return T[v.status] || v.status;
}
const tarefaDoLote = (canal, lote) => (E.tarefas || []).find((t) => t.canal === canal && t.lote === lote && (t.estado === 'rodando' || t.estado === 'na-fila'));

async function desenharProducao() {
  const el = $('#aba-producao');
  if (!E.canais.length) { el.innerHTML = semCanais(); return; }
  S.producao = (await get('/api/producao')).lotes;
  const filtro = (l) => S.filtroProd === 'todos' || l.canal === S.filtroProd;
  const lotes = S.producao.filter(filtro);
  const todos = lotes.flatMap((l) => l.videos.map((v) => ({ ...v, lote: l.lote, canal: l.canal })));
  const revisar = todos.filter((v) => v.roteiro && ['ideia', 'roteiro', 'aguardando-voz'].includes(v.status) && !v.roteiroAprovado);
  const fila = todos.filter((v) => NA_FILA.includes(v.status) && !v.youtube);
  const limite = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
  const agendados = todos.filter((v) => NO_AR.includes(v.status) && (v.status !== 'postado' || (v.postado?.data || '') >= limite))
    .sort((a, b) => String(a.agendamento?.youtube || a.postado?.publicaEm || a.postado?.data).localeCompare(String(b.agendamento?.youtube || b.postado?.publicaEm || b.postado?.data)));
  const emProd = lotes.filter((l) => l.videos.some((v) => EM_PRODUCAO.includes(v.status)));
  const nProd = emProd.reduce((s, l) => s + l.videos.filter((v) => EM_PRODUCAO.includes(v.status)).length, 0), nSubir = fila.filter((v) => v.status === 'publicacao-ok').length;
  const subs = [
    ['producao', 'Em produção', nProd, nProd === 1 ? 'vídeo' : 'vídeos', 't-salvia', '<rect x="3" y="5" width="14" height="11" rx="2"/><path d="M3 9h14M7 5l2 4M12 5l2 4"/>'],
    ['revisar', 'Roteiros para revisar', revisar.length, revisar.length === 1 ? 'roteiro' : 'roteiros', 't-oliva', '<path d="M4 16l1-4 8-8 3 3-8 8zM11 6l3 3"/>'],
    ['fila', 'Fila de upload', fila.length, !nSubir ? (fila.length === 1 ? 'vídeo' : 'vídeos') : nSubir === fila.length ? 'prontos para subir' : `${nSubir} pronto${nSubir > 1 ? 's' : ''} para subir`, 't-veludo', '<path d="M10 14V4M6 8l4-4 4 4M4 16h12"/>'],
    ['agendados', 'Agendados', agendados.length, 'nos próximos dias', 't-vermelho', '<rect x="3" y="4.5" width="14" height="12" rx="2"/><path d="M3 8.5h14M7 3v3M13 3v3"/>'],
  ];
  const filtroNome = S.filtroProd === 'todos' ? 'Todos os canais' : nomeCanal(S.filtroProd);
  el.innerHTML = `
  ${cabecalho({ titulo: 'Produção', circulos: circulosCanais(S.filtroProd),
    filtro: `<button class="filtro-atual" data-filtro="todos" ${S.filtroProd === 'todos' ? 'disabled' : 'title="Mostrar todos os canais"'}>${esc(filtroNome)}</button>`,
    dir: '<button class="btn" id="p-atualizar" title="Recalcula o status de cada vídeo a partir dos arquivos">Atualizar</button><button class="btn prim" id="p-novo">+ Novo lote</button>' })}
  <div class="tiles" role="tablist">${subs.map(([k, n, q, u, t, ico]) => `<button class="tile ${t}${S.sub === k ? ' ativo' : ''}" data-sub="${k}" role="tab" aria-selected="${S.sub === k}"><span class="tile-ico"><svg viewBox="0 0 20 20" aria-hidden="true">${ico}</svg></span><span class="rot">${n}</span><span class="val">${q}<small>${esc(u)}</small></span></button>`).join('')}</div>
  <div id="p-conteudo"></div>`;
  $$('[data-filtro]', el).forEach((b) => { b.onclick = () => { S.filtroProd = b.dataset.filtro; desenharProducao(); }; });
  $$('[data-circulo]', el).forEach((b) => { b.onclick = () => { S.filtroProd = S.filtroProd === b.dataset.circulo ? 'todos' : b.dataset.circulo; desenharProducao(); }; });
  $$('[data-sub]', el).forEach((b) => { b.onclick = () => { S.sub = b.dataset.sub; desenharProducao(); }; });
  $('#p-novo').onclick = () => dialogoNovoLote();
  $('#p-atualizar').onclick = tentar(async () => { for (const l of lotes) await post('/api/lote/acao', { canal: l.canal, lote: l.lote, acao: 'status' }); avisar('Atualizando o status dos lotes…'); atualizarTarefas(); });
  const alvo = $('#p-conteudo');
  if (S.sub === 'producao') alvo.innerHTML = emProd.length ? emProd.map(htmlLote).join('') : `<div class="vazio"><h2>Nada em produção</h2><p>Clique em "+ Novo lote": o ${IA()} escolhe as ideias da pauta e escreve os roteiros. Você revisa e aprova em "Revisar roteiros", clica em Produzir e o resto (voz, cenas, render, título e capa, calendário) roda sozinho.</p></div>`;
  if (S.sub === 'revisar') alvo.innerHTML = htmlRevisar(revisar, lotes);
  if (S.sub === 'fila') alvo.innerHTML = fila.length ? `<div class="grade-fila">${fila.map(htmlFila).join('')}</div>` : `<div class="vazio"><h2>Fila vazia</h2><p>Os vídeos aparecem aqui quando o MP4 e a publicação ficam prontos.</p></div>`;
  if (S.sub === 'agendados') alvo.innerHTML = agendados.length ? `<div class="cartao"><div style="overflow:auto"><table><thead><tr><th>Quando</th><th>Vídeo</th><th>Canal</th><th>YouTube</th></tr></thead><tbody>${agendados.map(htmlAgendado).join('')}</tbody></table></div></div>` : `<div class="vazio"><h2>Nada agendado</h2><p>Depois de subir pela Fila de upload, os vídeos aparecem aqui com a data em que vão ao ar.</p></div>`;
  ligarProducao(alvo, todos);
}

const producaoDe = (canal, lote) => (E.producoes || []).find((p) => p.canal === canal && p.lote === lote);
function botaoProduzir(l, aprov) {
  const p = producaoDe(l.canal, l.lote);
  if (p && !p.fim) return `<button class="btn pequeno perigo" data-parar-prod="${esc(l.lote)}" data-canal="${esc(l.canal)}">Parar produção</button>`;
  return `<button class="btn pequeno prim" data-produzir="${esc(l.lote)}" data-canal="${esc(l.canal)}"${aprov ? '' : ' disabled title="Aprove os roteiros primeiro (Revisar roteiros)"'} title="Voz, cenas, render, título, capa e calendário, um vídeo por vez">Produzir${aprov ? ` (${aprov})` : ''}</button>`;
}
function anel(p) { // progresso do vídeo em anel, com o número no meio
  const r = 17, c = 2 * Math.PI * r, f = Math.max(0, Math.min(100, p || 0));
  return `<span class="anel" role="img" aria-label="${f}% feito"><svg viewBox="0 0 40 40" aria-hidden="true"><circle class="trilho" cx="20" cy="20" r="${r}"/>${f ? `<circle class="feito" cx="20" cy="20" r="${r}" stroke-dasharray="${((f / 100) * c).toFixed(1)} ${c.toFixed(1)}"/>` : ''}</svg><span>${f}%</span></span>`;
}
function htmlLote(l) {
  const t = tarefaDoLote(l.canal, l.lote), aprov = l.videos.filter((v) => v.roteiroAprovado && (EM_PRODUCAO.includes(v.status) || v.status === 'pronto')).length;
  const prontos = l.videos.filter((v) => !EM_PRODUCAO.includes(v.status)).length, prod = producaoDe(l.canal, l.lote);
  return `<section class="cartao lote">
    <div class="lote-cab"><strong>${esc(nomeCanal(l.canal))}</strong><span class="fraco">lote ${esc(l.lote)}</span><span class="tag">${prontos}/${l.videos.length} prontos</span>
      ${t ? `<span class="tag acento"><span class="rodando"></span> ${esc(t.estado === 'rodando' ? 'rodando' : 'na fila')}: ${esc(t.titulo.split(' · ')[0])}</span>` : ''}
      ${l.pendencias ? '<span class="tag alerta">pendências</span>' : ''}
      <span class="acoes">
        ${botaoProduzir(l, aprov)}
        <details class="mais"><summary class="btn pequeno fantasma">Etapas à mão</summary><div class="menu">
          <button class="btn pequeno" data-acao="narrar" data-lote="${esc(l.lote)}" data-canal="${esc(l.canal)}" title="Gera as vozes que faltam no Voice Studio">Narrar</button>
          <button class="btn pequeno" data-acao="render" data-lote="${esc(l.lote)}" data-canal="${esc(l.canal)}" title="Renderiza os vídeos com as cenas aprovadas (stills-ok)">Renderizar</button>
          <button class="btn pequeno" data-acao="qa" data-lote="${esc(l.lote)}" data-canal="${esc(l.canal)}" title="Confere os MP4 (tela preta, silêncio, volume)">QA</button>
          <button class="btn pequeno" data-calendario="${esc(l.lote)}" data-canal="${esc(l.canal)}" title="Datas e horários de cada vídeo">Calendário</button>
        </div></details>
        <button class="btn pequeno fantasma" data-abrir="lotes/${esc(l.lote)}" data-canal="${esc(l.canal)}">Pasta</button>
      </span></div>
    ${prod ? `<div class="faixa-prod${prod.fim ? ' fim' : ''}">${prod.fim ? (prod.parado ? 'Produção automática parada.' : 'Produção automática terminou.') : '<span class="rodando"></span> Produção automática:'} ${Object.entries(prod.videos).map(([id, x]) => `<span class="tag${x.etapa === 'parou' ? ' ruim' : x.etapa === 'pronto para subir' ? ' bom' : ''}" title="${esc(x.erro || '')}">${esc(id)}: ${esc(x.etapa)}</span>`).join(' ')}</div>` : ''}
    ${l.pendencias ? `<div class="pendencias" style="margin-top:12px"><strong>Perguntas que o ${IA()} deixou (pendencias.md):</strong>\n${esc(l.pendencias)}</div>` : ''}
    ${l.videos.map((v) => {
      const cls = v.status === 'erro' || v.qa?.ok === false ? 'erro' : NA_FILA.includes(v.status) || NO_AR.includes(v.status) ? 'pronta' : '';
      return `<div class="linha">
        ${v.capa ? `<img class="mini-capa" alt="" loading="lazy" src="${arquivo(l.canal, v.capa)}">` : `<span class="mini-capa">${esc(v.id)}</span>`}
        <div style="min-width:0"><div class="titulo" title="${esc(v.titulo)}">${esc(v.id)} · ${esc(v.titulo)}</div>
          <div class="sub">${esc(v.formato || '')}${v.estiloLemo ? ' · ' + esc(v.estiloLemo) : ''}${v.molde ? ` · gancho: ${esc(E.moldes[v.molde] || v.molde)}${v.moldeAuto ? '*' : ''}` : ''}${v.gancho ? ` · “${esc(v.gancho)}”` : ''}</div></div>
        <div class="etapa ${cls}">${anel(v.progresso)}<span class="txt"><span>${esc(etapa(v))}</span>${v.qa ? (v.qa.ok ? (v.qa.avisos.length ? '<span class="tag alerta">QA com aviso</span>' : '<span class="tag bom">QA ok</span>') : `<span class="tag ruim" title="${esc(v.qa.falhas.join('; '))}">QA falhou</span>`) : ''}</span></div>
        <div class="acoes">${v.status === 'roteiro' && !v.roteiroAprovado && v.roteiro ? `<button class="btn pequeno" data-ir-sub="revisar">Revisar</button>` : ''}
          ${v.status === 'erro' || prod?.videos[v.id]?.etapa === 'parou' ? `<button class="btn pequeno" data-log-lote="${esc(l.lote)}" data-canal="${esc(l.canal)}" title="${esc(prod?.videos[v.id]?.erro || '')}">Ver log</button>` : ''}
          <button class="btn pequeno fantasma" data-abrir="${esc(v.pasta)}" data-canal="${esc(l.canal)}" title="Abrir a pasta do vídeo">Pasta</button></div>
      </div>`;
    }).join('')}</section>`;
}

function htmlRevisar(lista, lotes) {
  const aprovadosPorLote = lotes.map((l) => ({ l, n: l.videos.filter((v) => v.roteiroAprovado && EM_PRODUCAO.includes(v.status)).length })).filter((x) => x.n);
  const prontos = aprovadosPorLote.length ? `<div class="cartao faixa-hoje" style="border-left-color:var(--bom)">${aprovadosPorLote.map(({ l, n }) => `<span><strong>${n}</strong> aprovado(s) em ${esc(nomeCanal(l.canal))} · lote ${esc(l.lote)}</span> ${botaoProduzir(l, n)}`).join('<span class="fraco">·</span>')}</div>` : '';
  if (!lista.length) return prontos + `<div class="vazio"><h2>Nenhum roteiro esperando revisão</h2><p>Quando o ${IA()} terminar os roteiros de um lote novo, eles aparecem aqui para você ler, ajustar e aprovar.</p></div>`;
  const grupos = {};
  for (const v of lista) (grupos[`${v.canal}|${v.lote}`] ||= []).push(v);
  return prontos + Object.entries(grupos).map(([k, vs]) => {
    const [canal, lote] = k.split('|');
    return `<section class="cartao lote"><div class="lote-cab"><strong>${esc(nomeCanal(canal))}</strong><span class="fraco">lote ${esc(lote)}</span><span class="tag">${vs.length} para revisar</span>
      <span class="acoes"><button class="btn pequeno" data-aprovar-todos="${esc(lote)}" data-canal="${esc(canal)}" data-ids="${esc(vs.map((v) => v.id).join(','))}">Aprovar todos</button></span></div>
      ${vs.map((v) => `<div class="roteiro" data-rot="${esc(v.id)}" data-lote="${esc(lote)}" data-canal="${esc(canal)}" data-arquivo="${esc(v.roteiro.arquivo)}">
        <div class="cab"><strong>${esc(v.id)} · ${esc(v.titulo)}</strong><span class="tag">${esc(v.formato || '')}</span>
          ${v.podeEscolherEstilo ? `<label class="fraco mini">Estilo <select data-estilo-video>${galeria.opcoes(v.estiloLemo || '').replace('Manter o formato definido na pauta ou no canal', 'Usar formato original')}</select></label>` : ''}
          <label class="fraco mini">Molde do gancho <select data-molde><option value="">automático${v.molde && v.moldeAuto ? ` (${esc(E.moldes[v.molde] || v.molde)})` : ''}</option>${Object.entries(E.moldes).map(([id, n]) => `<option value="${esc(id)}"${!v.moldeAuto && v.molde === id ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label></div>
        <textarea ${v.roteiro.editavel ? '' : 'readonly title="Este modo guarda as falas em JSON: edite no projeto"'} spellcheck="true">${esc(v.roteiro.texto)}</textarea>
        <div class="pe"><span class="fraco mini" data-conta>${v.roteiro.palavras} palavras · ~${Math.round(v.roteiro.palavras / 2.9)} s falados</span><span class="espaco"></span>
          ${v.roteiro.editavel ? '<button class="btn pequeno" data-salvar-rot>Salvar</button>' : ''}<button class="btn pequeno prim" data-aprovar-rot>Aprovar</button></div>
      </div>`).join('')}</section>`;
  }).join('');
}

function htmlFila(v) {
  const ag = v.agendamento?.youtube;
  const qa = v.qa ? (v.qa.ok ? (v.qa.avisos.length ? '<span class="tag alerta">QA com aviso</span>' : '<span class="tag bom">QA ok</span>') : '<span class="tag ruim">QA falhou</span>') : '<span class="tag">sem QA</span>';
  return `<article class="cartao fila">
    ${v.capa ? `<img class="capa" alt="" loading="lazy" src="${arquivo(v.canal, v.capa)}">` : '<span class="capa"></span>'}
    <div class="info"><div class="titulo">${esc(v.titulo)}</div>
      <div class="fraco mini">${esc(nomeCanal(v.canal))} · lote ${esc(v.lote)} #${esc(v.id)}</div>
      ${ag ? `<div class="agenda">Programado · sai ${esc(quando(ag))}</div>` : '<div class="agenda sem">Sem horário: sobe como privado</div>'}
      <div>${qa}</div>
      <div class="acoes">${v.status === 'publicacao-ok'
        ? `<button class="btn pequeno prim" data-enviar="${esc(v.id)}" data-lote="${esc(v.lote)}" data-canal="${esc(v.canal)}"${v.qa?.ok === false ? ' title="QA falhou: confira o vídeo antes"' : ''}>Subir</button><button class="btn pequeno" data-seo="${esc(v.id)}" data-lote="${esc(v.lote)}" data-canal="${esc(v.canal)}">Editar SEO</button>`
        : `<button class="btn pequeno prim" data-preparar="${esc(v.id)}" data-lote="${esc(v.lote)}" data-canal="${esc(v.canal)}">Preparar publicação (${IA()})</button>`}
        ${v.mp4 ? `<a class="btn pequeno fantasma" target="_blank" href="${arquivo(v.canal, v.mp4)}">Ver vídeo</a>` : ''}
        <button class="btn pequeno fantasma" data-abrir="${esc(v.pasta)}/publicacao" data-canal="${esc(v.canal)}">Pasta</button></div>
    </div></article>`;
}

function htmlAgendado(v) {
  const q = v.agendamento?.youtube || v.postado?.publicaEm || v.postado?.data;
  const yt = v.youtube?.url || v.postado?.youtube;
  return `<tr><td class="num">${esc(q?.length > 10 ? quando(q) : dataCurta(q))}</td>
    <td>${esc(v.titulo)} <span class="tag">${esc(etapa(v))}</span></td><td class="fraco">${esc(nomeCanal(v.canal))}</td>
    <td>${yt ? `<a href="${esc(yt)}" target="_blank" rel="noopener noreferrer">abrir ↗</a>` : '—'}</td></tr>`;
}

function ligarProducao(el, todos) {
  $$('[data-estilo-video]', el).forEach((campo) => {
    const box = campo.closest('[data-rot]');
    let anterior = campo.value;
    campo.onchange = tentar(async () => {
      campo.disabled = true;
      try {
        await put('/api/roteiro/estilo', { canal: box.dataset.canal, lote: box.dataset.lote, id: box.dataset.rot, estiloLemo: campo.value });
        anterior = campo.value;
        avisar('Estilo salvo.');
      } catch (e) { campo.value = anterior; throw e; }
      finally { campo.disabled = false; }
    });
  });
  const achar = (b) => todos.find((v) => v.id === b.dataset.seo && v.lote === b.dataset.lote && v.canal === b.dataset.canal);
  $$('[data-ir-sub]', el).forEach((b) => { b.onclick = () => { S.sub = b.dataset.irSub; desenharProducao(); }; });
  $$('[data-acao]', el).forEach((b) => { b.onclick = tentar(async () => { await post('/api/lote/acao', { canal: b.dataset.canal, lote: b.dataset.lote, acao: b.dataset.acao }); avisar(`${b.textContent.trim()}: na fila de tarefas.`); atualizarTarefas(true); }); });
  $$('[data-produzir]', el).forEach((b) => { b.onclick = tentar(async () => {
    if (!E.claude) return pedirClaude({ tipo: 'continuar', canal: b.dataset.canal, lote: b.dataset.produzir }, 'Produzir o lote');
    await post('/api/produzir', { canal: b.dataset.canal, lote: b.dataset.produzir });
    avisar('Produção automática começou: um vídeo por vez, acompanhe aqui e em Tarefas.', 'bom'); await carregar(); desenharProducao(); atualizarTarefas(true);
  }); });
  $$('[data-parar-prod]', el).forEach((b) => { b.onclick = tentar(async () => {
    if (!confirm('Parar a produção automática deste lote? O que já foi feito fica salvo; "Produzir" de novo continua de onde parou.')) return;
    await post('/api/produzir', { canal: b.dataset.canal, lote: b.dataset.pararProd, parar: true });
    avisar('Produção parada.'); await carregar(); desenharProducao(); atualizarTarefas(true);
  }); });
  $$('[data-preparar]', el).forEach((b) => { b.onclick = () => pedirClaude({ tipo: 'publicacao', canal: b.dataset.canal, lote: b.dataset.lote, ids: b.dataset.preparar }, 'Preparar a publicação'); });
  $$('[data-calendario]', el).forEach((b) => { b.onclick = () => dialogoCalendario(b.dataset.canal, b.dataset.calendario); });
  $$('[data-log-lote]', el).forEach((b) => { b.onclick = () => { abrirGaveta(); const t = (E.tarefas || []).find((x) => x.canal === b.dataset.canal && x.lote === b.dataset.logLote); if (t) mostrarLog(t.id); }; });
  $$('[data-seo]', el).forEach((b) => { b.onclick = () => dialogoSEO(achar(b)); });
  $$('[data-enviar]', el).forEach((b) => { b.onclick = tentar(async () => {
    const v = todos.find((x) => x.id === b.dataset.enviar && x.lote === b.dataset.lote && x.canal === b.dataset.canal);
    const msg = `Subir "${v.titulo}" no YouTube de ${nomeCanal(v.canal)}?\n\n${v.agendamento?.youtube ? `Vai como agendado: sai ${quando(v.agendamento.youtube)}.` : 'Sem horário: vai como PRIVADO.'}${v.qa?.ok === false ? '\n\nATENÇÃO: o QA falhou. Confirme só se já conferiu o vídeo: ele sobe mesmo assim.' : ''}`;
    if (!confirm(msg)) return;
    await post('/api/lote/acao', { canal: v.canal, lote: v.lote, acao: 'enviar', ids: [v.id], ...(v.qa?.ok === false ? { forcar: true } : {}) });
    avisar('Enviando… acompanhe em Tarefas.'); atualizarTarefas(true);
  }); });
  $$('[data-aprovar-todos]', el).forEach((b) => { b.onclick = tentar(async () => {
    if (!confirm(`Aprovar os ${b.dataset.ids.split(',').length} roteiros deste lote como estão?`)) return;
    await post('/api/roteiro/aprovar', { canal: b.dataset.canal, lote: b.dataset.aprovarTodos, ids: b.dataset.ids.split(',') });
    avisar('Roteiros aprovados. Agora é só clicar em Produzir.', 'bom'); desenharProducao();
  }); });
  $$('[data-rot]', el).forEach((box) => {
    const ta = $('textarea', box), d = box.dataset;
    let sujo = false;
    ta.oninput = () => { sujo = true; const n = ta.value.split('\n').filter((l) => !l.startsWith('#')).join(' ').split(/\s+/).filter(Boolean).length; $('[data-conta]', box).textContent = `${n} palavras · ~${Math.round(n / 2.9)} s falados · não salvo`; };
    const salvar = async () => { await put('/api/roteiro', { canal: d.canal, lote: d.lote, id: d.rot, arquivo: d.arquivo, texto: ta.value }); sujo = false; };
    const bs = $('[data-salvar-rot]', box);
    if (bs) bs.onclick = tentar(async () => { await salvar(); avisar('Roteiro salvo.', 'bom'); $('[data-conta]', box).textContent = $('[data-conta]', box).textContent.replace(' · não salvo', ''); });
    $('[data-aprovar-rot]', box).onclick = tentar(async () => {
      if (sujo) await salvar();
      await post('/api/roteiro/aprovar', { canal: d.canal, lote: d.lote, ids: [d.rot], molde: $('[data-molde]', box).value });
      avisar(`Roteiro ${d.rot} aprovado.`, 'bom'); desenharProducao();
    });
  });
}

function dialogoSEO(v) {
  const p = v.pub || {}, ag = v.agendamento || {};
  abrirDialogo(`<h2>Editar SEO · ${esc(v.id)}</h2>
    <label class="campo"><span>Título (<span data-n="titulo">0</span>/100)</span><input name="titulo" maxlength="100" value="${esc(p.titulo)}"></label>
    ${p.alternativos?.length ? `<div class="chips">${p.alternativos.map((t) => `<button type="button" class="chip" data-alt="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
    <label class="campo"><span>Descrição (<span data-n="descricao">0</span>/5000)</span><textarea name="descricao" rows="6" maxlength="5000">${esc(p.descricao)}</textarea></label>
    <label class="campo">Tags (separadas por vírgula)<input name="tags" value="${esc((p.tags || []).join(', '))}"></label>
    <label class="campo">Vai ao ar em<input type="datetime-local" name="yt" value="${paraLocal(ag.youtube)}"></label>
    ${v.capas.length > 1 ? `<div class="campo"><span class="fraco mini">Capa</span><div class="capas-opcoes">${v.capas.map((c) => `<label><input type="radio" name="capa" value="${esc(c)}"${c === v.capa ? ' checked' : ''}><img alt="" src="${arquivo(v.canal, c)}"><span>${esc(c.split('/').pop().replace(/^capa-vertical-?|\.\w+$/g, '') || 'principal')}</span></label>`).join('')}</div></div>` : ''}
    <pre class="pedido" data-validacao hidden></pre>
    <div class="rodape"><button class="btn" value="cancelar" formnovalidate>Fechar</button><button class="btn prim" value="ok">Salvar e validar</button></div>`,
  async (f) => {
    const capa = f.querySelector('input[name=capa]:checked')?.value;
    const r = await put('/api/publicacao', { canal: v.canal, lote: v.lote, id: v.id, titulo: f.titulo.value, descricao: f.descricao.value, tags: f.tags.value.split(','),
      agendamento: f.yt.value ? { youtube: comFuso(f.yt.value) } : null, ...(capa && capa !== v.capa ? { capa } : {}) });
    const pre = f.querySelector('[data-validacao]'); pre.hidden = false; pre.textContent = r.validacao || (r.ok ? 'Sem erros.' : '');
    avisar(r.ok ? 'Salvo e validado.' : 'Salvo, mas a validação achou erro: veja abaixo.', r.ok ? 'bom' : 'ruim');
    return !r.ok; // com erro, mantém o diálogo aberto
  }, () => desenharProducao());
  const f = $('#dialogo-form');
  const conta = () => { $('[data-n=titulo]', f).textContent = [...f.titulo.value].length; $('[data-n=descricao]', f).textContent = [...f.descricao.value].length; };
  f.titulo.oninput = conta; f.descricao.oninput = conta; conta();
  $$('[data-alt]', f).forEach((b) => { b.onclick = () => { f.titulo.value = b.dataset.alt; conta(); }; });
}

function dialogoCalendario(canal, lote) {
  const c = canalDe(canal), h = c?.campos['Horários'] || '', freq = c?.campos['Frequência'] || '';
  const off = -new Date().getTimezoneOffset(), fuso = `${off >= 0 ? '+' : '-'}${String(Math.floor(Math.abs(off) / 60)).padStart(2, '0')}:${String(Math.abs(off) % 60).padStart(2, '0')}`;
  abrirDialogo(`<h2>Calendário · ${esc(nomeCanal(canal))} · lote ${esc(lote)}</h2>
    <p class="fraco mini" style="margin:0">Deixe em branco para usar o perfil do canal (horários: <strong>${esc(h || '18:00')}</strong>${freq ? `, ${esc(freq)}` : ''}), começando no dia seguinte ao último vídeo já agendado. A produção automática já faz isso sozinha no fim; use aqui para mudar. O que já subiu não muda de data.</p>
    <div class="form2"><label class="campo">Começa em (opcional)<input type="date" name="inicio"></label><label class="campo">Vídeos por dia (opcional)<input type="number" name="porDia" min="1" max="6" placeholder="do perfil"></label>
      <label class="campo">Horário(s) (opcional)<input name="yt" placeholder="ex.: 18:00 ou 12:00,18:00"></label>
      <label class="campo">Pular dias<input name="pular" placeholder="ex.: sab,dom"></label><label class="campo">Fuso<input name="fuso" value="${fuso}"></label></div>
    <div class="rodape"><button class="btn" value="cancelar" formnovalidate>Cancelar</button><button class="btn prim" value="ok">Montar calendário</button></div>`,
  async (f) => {
    await post('/api/lote/acao', { canal, lote, acao: 'calendario', inicio: f.inicio.value, yt: f.yt.value, 'por-dia': f.porDia.value, pular: f.pular.value, fuso: f.fuso.value });
    avisar('Montando o calendário…'); atualizarTarefas(true);
  });
}

function dialogoNovoLote(estilo = '') {
  const c0 = S.filtroProd !== 'todos' ? S.filtroProd : E.canais[0].canal;
  const ideiasDe = (c) => canalDe(c).pauta.filter((p) => /^ideia/i.test(p.status)).sort((a, b) => ({ alta: 0, média: 1, media: 1, baixa: 2 }[a.prioridade] ?? 3) - ({ alta: 0, média: 1, media: 1, baixa: 2 }[b.prioridade] ?? 3));
  const lista = (c) => { const ids = ideiasDe(c); return ids.length ? ids.map((p) => `<label><input type="checkbox" value="${p.n}"> <span>#${p.n} ${esc(p.ideia)} <span class="fraco mini">· ${esc(p.prioridade)}${p.formato ? ' · ' + esc(p.formato) : ''}</span></span></label>`).join('') : `<span class="fraco mini">A pauta não tem ideias. O ${IA()} pesquisa e completa antes de escrever.</span>`; };
  abrirDialogo(`<h2>Novo lote</h2>
    <div class="form2"><label class="campo">Canal<select name="canal">${opcoesCanais(c0)}</select></label><label class="campo">Quantos vídeos<input type="number" name="quantidade" min="1" max="30" value="7"></label></div>
    <div class="campo"><span class="fraco mini">Ideias da pauta (opcional: sem marcar nenhuma, ele pega as de prioridade alta)</span><div class="lista-ideias" data-ideias>${lista(c0)}</div></div>
    <label class="campo">Estilo do vídeo<select name="estiloLemo">${galeria.opcoes(estilo)}</select></label>
    <div class="fraco mini">O estilo escolhido vale para o lote inteiro. No automático, a escolha varia com o tema de cada vídeo.</div>
    <label class="campo">Pedido extra (opcional)<textarea name="extra" rows="2" placeholder="ex.: metade em vídeo-cartoon, evite temas de guerra"></textarea></label>
    <p class="fraco mini" style="margin:0">O ${IA()} monta o lote e escreve os roteiros, e para. Você revisa em "Revisar roteiros", aprova e clica em <strong>Produzir</strong>: voz, cenas, render, título, capa e calendário seguem sozinhos. Subir no YouTube é sempre um clique seu.</p>
    <div class="rodape"><button class="btn" value="cancelar" formnovalidate>Cancelar</button><button class="btn prim" value="ok">Criar lote</button></div>`,
  async (f) => {
    const marcadas = $$('[data-ideias] input:checked', f).map((i) => { const p = canalDe(f.canal.value).pauta.find((x) => String(x.n) === i.value); return `#${p.n} "${p.ideia}"`; });
    await pedirClaude({ tipo: 'novo-lote', estiloLemo: f.estiloLemo.value, canal: f.canal.value, quantidade: +f.quantidade.value, ideias: marcadas.join(', '), extra: f.extra.value }, 'Novo lote', true);
  });
  const f = $('#dialogo-form');
  f.canal.onchange = () => { $('[data-ideias]', f).innerHTML = lista(f.canal.value); };
}

async function pedirClaude(b, nome, jaNoDialogo = false) {
  try {
    const r = await post('/api/claude', b);
    if (r.claude === false) {
      const mostrar = () => abrirDialogo(`<h2>${esc(nome)}</h2><p class="fraco" style="margin:0">Não achei o Claude Code nem o Codex neste PC (comandos <code>claude</code> e <code>codex</code>). Abra um dos dois na pasta abaixo e cole o pedido:</p>
        <pre class="pedido">${esc(r.pasta)}</pre><pre class="pedido" data-pedido>${esc(r.pedido)}</pre>
        <div class="rodape"><button class="btn" type="button" data-copiar>Copiar pedido</button><button class="btn prim" value="ok">Fechar</button></div>`, null);
      if (jaNoDialogo) setTimeout(mostrar, 0); else mostrar();
      setTimeout(() => { const bt = $('[data-copiar]'); if (bt) bt.onclick = () => navigator.clipboard.writeText(r.pedido).then(() => avisar('Pedido copiado.', 'bom')); }, 10);
      return;
    }
    avisar(`${nome}: o ${IA()} está trabalhando (acompanhe em Tarefas).`); atualizarTarefas(true);
  } catch (e) { avisar(e.message, 'ruim'); }
}

// =====================================================================
// PAINEL
// =====================================================================
async function carregarPainel() {
  await Promise.all(E.canais.map(async (c) => { S.diarios[c.canal] = c.diario ? await get(`/api/diario?canal=${encodeURIComponent(c.canal)}`).catch(() => null) : null; }));
  desenharPainel();
}
function janela(serie, dias) { // período atual e anterior de mesmo tamanho
  const s = serie || [];
  return { atual: s.slice(-dias), anterior: s.length >= dias * 2 ? s.slice(-dias * 2, -dias) : null };
}
const soma = (l, k) => (l ? l.reduce((t, x) => t + (x[k] || 0), 0) : null);
function deltaTxt(a, b) {
  if (a == null || b == null || b === 0) return '<span class="delta igual">sem período anterior</span>';
  const p = ((a - b) / Math.abs(b)) * 100, r = Math.round(p);
  if (r === 0) return '<span class="delta igual">= igual ao período anterior</span>';
  return `<span class="delta ${p > 0 ? 'sobe' : 'desce'}">${p > 0 ? '↑' : '↓'} ${Math.abs(r)} % vs. anterior</span>`;
}
function kpisHTML(ws, receitaOk) {
  const k = (rot, a, b, f) => `<div class="kpi"><span class="rot">${rot}</span><span class="val">${f(a)}</span>${deltaTxt(a, b)}</div>`;
  const ins = (w) => (w ? soma(w, 'ganhos') - soma(w, 'perdidos') : null);
  return `<div class="kpis">${k('Visualizações', soma(ws.atual, 'views'), soma(ws.anterior, 'views'), num)}${k('Tempo de exibição', soma(ws.atual, 'minutos'), soma(ws.anterior, 'minutos'), horas)}
    ${k('Inscritos (saldo)', ins(ws.atual), ins(ws.anterior), (x) => (x == null ? '—' : (x > 0 ? '+' : '') + num(x)))}
    ${receitaOk ? k('Receita estimada', soma(ws.atual, 'receita'), soma(ws.anterior, 'receita'), reais) : '<div class="kpi"><span class="rot">Receita estimada</span><span class="val fraco">—</span><span class="delta igual">sem dados de AdSense</span></div>'}</div>`;
}
function desenharPainel() {
  const el = $('#aba-painel');
  if (!E.canais.length) { el.innerHTML = semCanais(); return; }
  const dias = S.periodo, com = E.canais.filter((c) => S.diarios[c.canal]?.serie?.length);
  // totais: soma dos canais dia a dia
  const porDia = {};
  for (const c of com) for (const x of S.diarios[c.canal].serie) { const d = (porDia[x.dia] ||= { dia: x.dia, views: 0, minutos: 0, ganhos: 0, perdidos: 0, receita: 0 }); for (const k of ['views', 'minutos', 'ganhos', 'perdidos', 'receita']) d[k] += x[k] || 0; }
  const total = Object.values(porDia).sort((a, b) => a.dia.localeCompare(b.dia));
  const receitaAlguma = com.some((c) => S.diarios[c.canal].receita === 'ok');
  el.innerHTML = `
  ${cabecalho({ titulo: 'Painel', circulos: circulosCanais(null), filtro: `<span class="fraco mini">${com.length ? `${com.length} de ${E.canais.length} canal(is) com números` : 'Conecte o YouTube de um canal para ver os números'}</span>`,
    dir: `<div class="periodo chips" role="group" aria-label="Período">${[7, 28, 90, 365].map((d) => `<button class="chip${d === dias ? ' ativo' : ''}" data-periodo="${d}" aria-pressed="${d === dias}">${d} dias</button>`).join('')}</div>` })}
  ${com.length ? `<div class="totais">${kpisHTML(janela(total, dias), receitaAlguma)}<div class="fraco mini" style="margin-top:6px">Todos os canais conectados · últimos ${dias} dias · o YouTube Analytics leva 2-3 dias para fechar os números${receitaAlguma ? ' · receita estimada em R$ (AdSense, antes de impostos)' : ''}</div></div>` : ''}
  ${[...E.canais].sort((a, b) => (soma(janela(S.diarios[b.canal]?.serie, dias).atual, 'views') || 0) - (soma(janela(S.diarios[a.canal]?.serie, dias).atual, 'views') || 0)).map((c) => cartaoPainel(c, dias)).join('')}`;
  $$('[data-periodo]', el).forEach((b) => { b.onclick = () => { S.periodo = +b.dataset.periodo; localStorage.setItem('periodo', S.periodo); desenharPainel(); }; });
  $$('[data-circulo]', el).forEach((b) => { b.onclick = () => $(`[data-painel-canal="${CSS.escape(b.dataset.circulo)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); b.title = `Ir para ${nomeCanal(b.dataset.circulo)}`; });
  $$('[data-grafico]', el).forEach((g) => grafico(g, S.diarios[g.dataset.grafico].serie.slice(-dias), true));
}
function cartaoPainel(c, dias) {
  const d = S.diarios[c.canal], r = c.resumo, yt = c.youtube;
  const cab = `<div class="cab">${avatar(c)}<div><h3>${esc(c.nome)}</h3><div class="fraco mini">${yt ? `${num(+yt.inscritos)} inscritos · ${num(+yt.videos)} vídeos` : 'YouTube não conectado'}${d ? ` · números de ${new Date(d.em).toLocaleDateString('pt-BR')}` : ''}</div></div>
    <span class="espaco"></span>${yt?.id ? `<a class="btn pequeno fantasma" href="https://www.youtube.com/channel/${encodeURIComponent(yt.id)}" target="_blank" rel="noopener noreferrer">Abrir canal ↗</a>` : ''}
    ${c.logado ? `<button class="btn pequeno" data-yt="numeros" data-canal="${esc(c.canal)}">Atualizar números</button>` : `<button class="btn pequeno prim" data-yt="login" data-canal="${esc(c.canal)}">Conectar YouTube</button>`}</div>`;
  if (!d?.serie?.length) return `<section class="cartao canal-painel" data-painel-canal="${esc(c.canal)}">${cab}<div class="vazio" style="padding:28px"><p style="margin:0">${c.logado ? 'Ainda sem a série diária do canal. Clique em "Atualizar números" (busca até 2 anos de views, horas, inscritos e receita).' : 'Conecte o YouTube deste canal para ver views, tempo de exibição, inscritos e receita estimada.'}</p></div></section>`;
  const ws = janela(d.serie, dias), va = soma(ws.atual, 'views'), vb = soma(ws.anterior, 'views');
  const comp = vb ? ` · ${Math.abs(Math.round(((va - vb) / vb) * 100))} % ${va >= vb ? 'a mais' : 'a menos'} do que no período anterior` : '';
  const moldes = (r?.moldes || []).filter((m) => m.ret3 != null).slice(0, 5), max = Math.max(...moldes.map((m) => m.ret3), 1);
  return `<section class="cartao canal-painel" data-painel-canal="${esc(c.canal)}">${cab}
    ${kpisHTML(ws, d.receita === 'ok')}
    ${d.receita === 'sem-permissao' ? '<div class="fraco mini">Sem receita: este canal foi conectado antes da permissão de receita. Em Canais, clique em "Reconectar (ver receita)".</div>' : d.receita === 'indisponivel' ? '<div class="fraco mini">Sem receita: o YouTube não devolveu receita para este canal (ainda não monetizado?).</div>' : ''}
    <div><div class="grafico" data-grafico="${esc(c.canal)}"></div><div class="legenda-graf">Visualizações por dia · últimos ${dias} dias${comp}</div></div>
    ${r ? `<div class="duas">
      <div class="insight"><h3>Gancho que segura (retenção nos ~3 s, mediana)</h3>${moldes.length ? moldes.map((m) => `<div class="barra-molde"><span>${esc(m.nome)} <span class="fraco mini">(${m.n})</span></span><span class="trilho"><i style="width:${(m.ret3 / max) * 100}%"></i></span><span class="num">${pctTxt(m.ret3)}</span></div>`).join('') : '<span class="fraco mini">Sem retenção por vídeo ainda (rode o relatório da semana com o YouTube conectado).</span>'}</div>
      <div class="insight"><h3>Para o próximo lote</h3><ul>${r.recomendacoes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>` : ''}
  </section>`;
}
function grafico(el, serie, entrar) { // colunas por dia; a maior fica realçada e a linha tracejada vermelha marca o máximo
  const W = Math.max(el.clientWidth, 300), H = 230, m = { t: 34, r: 8, b: 24, l: 46 }, w = W - m.l - m.r, h = H - m.t - m.b;
  if (!serie.length) { el.innerHTML = ''; return; }
  const max = Math.max(...serie.map((x) => x.views), 1), passo = Math.pow(10, Math.floor(Math.log10(max))), topo = Math.ceil((max * 1.08) / passo) * passo;
  const n = serie.length, larg = w / n, gap = n > 120 ? 0.5 : n > 40 ? 1.5 : Math.min(10, larg * 0.22), bw = Math.max(1, larg - gap), raio = Math.min(8, bw / 2);
  const x = (i) => m.l + i * larg + gap / 2, y = (v) => m.t + h - (v / topo) * h;
  const iMax = serie.reduce((best, p, i) => (p.views > serie[best].views ? i : best), 0);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => topo * f);
  const xs = n <= 10 ? serie.map((_, i) => i) : [0, Math.floor((n - 1) / 2), n - 1];
  const col = (p, i) => {
    const yy = y(p.views), hh = Math.max(m.t + h - yy, p.views ? 2 : 0), r = Math.min(raio, hh / 2), topoY = m.t + h - hh;
    return `<path class="coluna${i === iMax ? ' realce' : ''}" style="animation-delay:${Math.min(i * 12, 400)}ms" d="M${x(i)},${m.t + h} V${topoY + r} q0,-${r} ${r},-${r} H${x(i) + bw - r} q${r},0 ${r},${r} V${m.t + h} Z"/>`;
  };
  const pilula = (cx, cy, txt, cls) => { const tw = txt.length * 7 + 18; return `<g class="${cls}" transform="translate(${(cx - tw / 2).toFixed(1)},${(cy - 11).toFixed(1)})"><rect width="${tw}" height="22" rx="11"/><text x="${tw / 2}" y="15" text-anchor="middle">${esc(txt)}</text></g>`; };
  const rotuloEm = (i) => pilula(Math.min(W - m.r - 30, Math.max(m.l + 30, x(i) + bw / 2)), Math.max(12, y(serie[i].views) - 16), num(serie[i].views), 'rotulo');
  el.classList.toggle('entrando', !!entrar);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Visualizações por dia; o maior dia teve ${nf.format(max)} views">
    ${ticks.map((t) => `<line class="grade" x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}"/><text class="eixo" x="${m.l - 8}" y="${y(t) + 4}" text-anchor="end">${num(t)}</text>`).join('')}
    ${xs.map((i) => `<text class="eixo" x="${x(i) + bw / 2}" y="${H - 6}" text-anchor="${n > 10 && i === 0 ? 'start' : n > 10 && i === n - 1 ? 'end' : 'middle'}">${n <= 10 ? DIAS[new Date(serie[i].dia + 'T12:00:00').getDay()] : dataCurta(serie[i].dia)}</text>`).join('')}
    ${serie.map(col).join('')}
    <line class="maxima" x1="${m.l}" x2="${W - m.r}" y1="${y(max)}" y2="${y(max)}"/>
    ${pilula(m.l + 22, y(max), 'máx', 'pilula')}
    <g data-rotulo>${rotuloEm(iMax)}</g>
    <rect x="${m.l}" y="${m.t}" width="${w}" height="${h}" fill="transparent"/></svg>`;
  setTimeout(() => el.classList.remove('entrando'), 900);
  const svg = $('svg', el), dica = $('#dica'), cols = $$('.coluna', svg), rot = $('[data-rotulo]', svg);
  const realcar = (i) => { cols.forEach((c, k) => c.classList.toggle('realce', k === i)); rot.innerHTML = rotuloEm(i); };
  svg.onmousemove = (ev) => {
    const r = svg.getBoundingClientRect(), px = ((ev.clientX - r.left) / r.width) * W;
    const i = Math.max(0, Math.min(n - 1, Math.floor((px - m.l) / larg))), p = serie[i];
    realcar(i);
    const d = new Date(p.dia + 'T12:00:00');
    dica.innerHTML = `<div class="fraco">${DIAS[d.getDay()]} ${dataCurta(p.dia)}</div><strong>${nf.format(p.views)}</strong> views<div class="fraco">${horas(p.minutos)} · ${p.ganhos - p.perdidos >= 0 ? '+' : ''}${p.ganhos - p.perdidos} inscritos${p.receita != null ? ` · ${reais(p.receita)}` : ''}</div>`;
    dica.hidden = false;
    const dx = ev.clientX + 14 + dica.offsetWidth > innerWidth ? ev.clientX - dica.offsetWidth - 14 : ev.clientX + 14;
    dica.style.left = dx + 'px'; dica.style.top = ev.clientY - 10 + 'px';
  };
  svg.onmouseleave = () => { realcar(iMax); dica.hidden = true; };
}
let redim; window.addEventListener('resize', () => { clearTimeout(redim); redim = setTimeout(() => { if (S.aba === 'painel') $$('[data-grafico]').forEach((g) => grafico(g, S.diarios[g.dataset.grafico].serie.slice(-S.periodo))); }, 150); });

// =====================================================================
// diálogo, ações comuns, tarefas
// =====================================================================
function abrirDialogo(html, aoConfirmar, aoFechar) {
  const dlg = $('#dialogo'), f = $('#dialogo-form');
  f.innerHTML = html;
  f.onsubmit = async (ev) => {
    if (ev.submitter?.value !== 'ok' || !aoConfirmar) return;
    ev.preventDefault();
    const bt = ev.submitter; bt.disabled = true;
    try { const manter = await aoConfirmar(f); if (!manter) dlg.close(); } catch (e) { avisar(e.message, 'ruim'); } finally { bt.disabled = false; }
  };
  dlg.onclose = () => aoFechar?.();
  dlg.showModal();
  const prim = $('input:not([disabled]), textarea, select', f); prim?.focus();
}

document.addEventListener('click', tentar(async (ev) => {
  const b = ev.target.closest('[data-yt], [data-abrir], [data-claude]');
  if (!b) return;
  if (b.dataset.abrir) { await post('/api/abrir', { canal: b.dataset.canal, caminho: b.dataset.abrir }); return; }
  if (b.dataset.claude) { pedirClaude({ tipo: b.dataset.claude, canal: b.dataset.canal }, 'Pesquisar tendências'); return; }
  const a = b.dataset.yt;
  if (a === 'login' && !confirm('Vai abrir o login do Google no navegador. Entre com a conta do canal e, se ela tiver vários, escolha o canal certo. Continuar?')) return;
  await post('/api/youtube', { canal: b.dataset.canal, acao: a });
  avisar({ login: 'Abrindo o login do Google… volte aqui depois de autorizar.', numeros: 'Buscando os números no YouTube…', semana: 'Montando o relatório da semana…' }[a]);
  atualizarTarefas(true);
}));

// tarefas: lista, log ao vivo, e recarrega a aba quando alguma termina
let ultimas = new Map(), logAberto = null, timer = null;
function abrirGaveta() { $('#gaveta').hidden = false; desenharTarefas(E.tarefas); }
$('#btn-tarefas').onclick = () => { if ($('#gaveta').hidden) abrirGaveta(); else $('#gaveta').hidden = true; };
$('[data-fechar-gaveta]').onclick = () => { $('#gaveta').hidden = true; };
$('#log-voltar').onclick = () => { logAberto = null; $('#log-tarefa').hidden = true; $('#lista-tarefas').hidden = false; };
function desenharTarefas(ts) {
  $('#lista-tarefas').innerHTML = ts.length ? ts.map((t) => `<div class="tarefa" data-tarefa="${esc(t.id)}"><span class="est ${esc(t.estado)}" title="${esc(t.estado)}"></span>
    <div style="min-width:0"><div>${esc(t.titulo)}</div><div class="ult">${esc(t.estado === 'na-fila' ? 'na fila' : t.ultima || t.estado)}</div></div>
    <span class="fraco mini num">${t.inicio ? new Date(t.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}</span></div>`).join('') : '<p class="fraco" style="padding:14px">Nenhuma tarefa ainda. Os botões do app (caçar, narrar, renderizar, subir, ${IA()}) aparecem aqui com o log.</p>';
  $$('[data-tarefa]').forEach((d) => { d.onclick = () => mostrarLog(d.dataset.tarefa); });
}
async function mostrarLog(id) {
  logAberto = id; $('#lista-tarefas').hidden = true; $('#log-tarefa').hidden = false;
  const t = await get(`/api/tarefa?id=${encodeURIComponent(id)}`).catch((e) => ({ titulo: 'erro', log: e.message }));
  $('#log-titulo').textContent = t.titulo;
  const pre = $('#log-texto'), noFim = pre.scrollTop + pre.clientHeight >= pre.scrollHeight - 30;
  pre.textContent = t.log; if (noFim) pre.scrollTop = pre.scrollHeight;
  $('#log-parar').hidden = !(t.estado === 'rodando' || t.estado === 'na-fila');
  $('#log-parar').onclick = tentar(async () => { if (confirm('Parar esta tarefa?')) { await post('/api/tarefa/parar', { id }); atualizarTarefas(true); } });
}
async function atualizarTarefas(logo) {
  clearTimeout(timer);
  try {
    const { tarefas: ts } = await get('/api/tarefas');
    const terminou = ts.filter((t) => ['ok', 'falhou', 'parado'].includes(t.estado) && ultimas.has(t.id) && ultimas.get(t.id) !== t.estado);
    ultimas = new Map(ts.map((t) => [t.id, t.estado]));
    E.tarefas = ts; desenharTopo(ts);
    if (!$('#gaveta').hidden && !logAberto) desenharTarefas(ts);
    if (logAberto) mostrarLog(logAberto);
    for (const t of terminou) avisar(`${t.titulo}: ${t.estado === 'ok' ? 'pronto' : t.estado === 'parado' ? 'parado' : 'falhou (veja o log em Tarefas)'}`, t.estado === 'ok' ? 'bom' : 'ruim');
    if (terminou.length) { await carregar(); if (!$('#dialogo').open) await desenharAba(); }
    const ativas = ts.some((t) => t.estado === 'rodando' || t.estado === 'na-fila');
    timer = setTimeout(atualizarTarefas, ativas || logo ? 2000 : 15000);
  } catch (e) { avisar(e.message, 'ruim'); timer = setTimeout(atualizarTarefas, 15000); }
}

// miniatura que não carregou (sem internet, vídeo removido): some em vez de mostrar o ícone quebrado
document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true);

// início
(async () => {
  try { await carregar(); await galeria.carregar().catch((e) => avisar(e.message, 'ruim')); } catch (e) { document.querySelector('main').innerHTML = `<div class="vazio"><h2>Não consegui falar com o app</h2><p>${esc(e.message)}</p></div>`; return; }
  ultimas = new Map(E.tarefas.map((t) => [t.id, t.estado]));
  await irPara(location.hash.slice(1) || 'producao');
  if (!CONFIG) desenharConfig();
  atualizarTarefas();
})();
