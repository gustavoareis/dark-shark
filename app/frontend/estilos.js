// A galeria e o formulário de lote compartilham as mesmas opções e o estado dos downloads.
const normalizar = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const destaques = ['whiteboard', 'cel-anime-80s', 'watercolor', 'pixel-rpg', 'map-explainer', 'chalkboard',
  'hologram-hud', 'paper-popup', 'dataviz', 'rubber-hose', 'blueprint', 'iso-infographic'];

export function criarGaleria({ get, post, esc, codigo, novoLote, temCanal }) {
  const raiz = document.querySelector('#aba-estilos');
  const filtros = { busca: '', categoria: '', disponibilidade: '' };
  const pendentes = new Map();
  let dados, carregando, carregandoPrevias;

  async function carregar() {
    carregando ??= get('/api/estilos').finally(() => { carregando = null; });
    dados = await carregando;
    return dados;
  }

  function opcoes(id = '') {
    const lista = [...(dados?.estilos || [])].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    return `<option value="">Manter o formato definido na pauta ou no canal</option>
      <option value="auto" ${id === 'auto' ? 'selected' : ''}>Automático por tema · Lemo-Opuscar</option>
      ${lista.map((e) => `<option value="${e.id}" ${id === e.id ? 'selected' : ''}>${esc(e.nome)}${e.baixado ? ' · baixado' : ''}</option>`).join('')}`;
  }

  function imagem(e) {
    return e.previa
      ? `<img loading="lazy" src="/previa?id=${e.id}&k=${codigo}" alt="Prévia de ${esc(e.nome)}">`
      : `<span class="sem-previa">${esc(e.original)}</span>`;
  }

  function grade() {
    const busca = normalizar(filtros.busca.trim());
    const lista = dados.estilos.filter((e) =>
      (!filtros.categoria || e.categoria === filtros.categoria) &&
      (!filtros.disponibilidade || e.baixado === (filtros.disponibilidade === 'local')) &&
      normalizar([e.nome, e.id, e.original, e.categoria].join(' ')).includes(busca));
    const ordem = (e) => destaques.includes(e.id) ? destaques.indexOf(e.id) : destaques.length;
    lista.sort((a, b) => ordem(a) - ordem(b) || a.nome.localeCompare(b.nome, 'pt-BR'));
    const locais = dados.estilos.filter((e) => e.baixado).length;
    raiz.querySelector('[data-total]').textContent = `${lista.length} de ${dados.estilos.length} estilos · ${locais} ${locais === 1 ? 'baixado' : 'baixados'}`;
    raiz.querySelector('[data-grade]').innerHTML = lista.map((e) => `
      <button type="button" class="amostra" data-estilo="${e.id}" aria-label="Ver ${esc(e.nome)}">
        <span class="quadro">${imagem(e)}</span>
        <span class="legenda-estilo"><strong>${esc(e.nome)}</strong>
          ${e.baixado ? '<small class="local">✓ Baixado</small>' : pendentes.has(e.id) ? '<small>Baixando…</small>' : ''}</span>
        <span class="fraco mini">${esc(e.categoria)}</span>
      </button>`).join('') || '<div class="vazio">Nenhum estilo encontrado. <button class="btn" data-limpar>Limpar filtros</button></div>';
  }

  async function baixar(e, dialogo) {
    const btn = dialogo.querySelector('[data-baixar]');
    const aviso = dialogo.querySelector('[role=status]');
    btn.disabled = true;
    btn.textContent = 'Baixando…';
    aviso.textContent = 'Pode fechar esta janela. O download continua em segundo plano.';
    if (!pendentes.has(e.id)) {
      pendentes.set(e.id, post('/api/estilos/baixar', { id: e.id }).finally(() => pendentes.delete(e.id)));
    }
    grade();
    try {
      await pendentes.get(e.id);
      await carregar();
      btn.textContent = '✓ Baixado';
      aviso.textContent = 'Arquivos do estilo disponíveis neste PC.';
    } catch (erro) {
      btn.disabled = false;
      btn.textContent = 'Tentar novamente';
      aviso.textContent = erro.message;
      raiz.querySelector('[data-aviso]').textContent = erro.message;
    } finally { grade(); }
  }

  function detalhes(e) {
    const dlg = document.createElement('dialog');
    dlg.className = 'detalhe-estilo';
    dlg.setAttribute('aria-labelledby', 'nome-estilo');
    const disponivel = e.baixado && dados.dependencias;
    dlg.innerHTML = `<div class="quadro">${imagem(e)}</div>
      <button type="button" data-fechar aria-label="Fechar prévia">✕</button>
      <div class="info-estilo"><h2 id="nome-estilo">${esc(e.nome)}</h2>
        <span class="fraco">${esc(e.original)} · ${esc(e.categoria)}</span>
        <p>${e.requerImagens ? 'Este estilo precisa de imagens fornecidas por você. ' : ''}${disponivel
          ? 'Os arquivos de referência estão neste PC.'
          : 'Ao produzir, o Dark Shark baixa os arquivos necessários para este estilo.'}</p>
        <div class="acoes-estilo"><button class="btn" data-baixar ${disponivel ? 'disabled' : ''}>${disponivel ? '✓ Baixado' : 'Baixar arquivos'}</button>
        <button class="btn prim" data-usar>${temCanal() ? 'Usar no novo lote' : 'Criar canal'}</button></div>
        <div role="status" class="fraco mini"></div></div>`;
    dlg.querySelector('[data-fechar]').onclick = () => dlg.close();
    dlg.querySelector('[data-baixar]').onclick = () => baixar(e, dlg);
    dlg.querySelector('[data-usar]').onclick = () => { dlg.close(); novoLote(e.id); };
    dlg.onclose = () => dlg.remove();
    document.body.append(dlg);
    dlg.showModal();
    if (pendentes.has(e.id)) baixar(e, dlg);
  }

  async function previas() {
    const aviso = raiz.querySelector('[data-aviso]');
    aviso.textContent = 'Carregando as prévias da Lemo-Opuscar…';
    try {
      carregandoPrevias ??= post('/api/estilos/previas', {}).finally(() => { carregandoPrevias = null; });
      dados = await carregandoPrevias;
      if (dados.estilos.some((e) => !e.previa)) throw new Error('Algumas prévias estão indisponíveis.');
      aviso.textContent = '';
      grade();
    } catch (erro) {
      aviso.innerHTML = `${esc(erro.message)} <button class="btn pequeno" data-repetir>Tentar novamente</button>`;
    }
  }

  async function abrir() {
    await carregar();
    const categorias = [...new Set(dados.estilos.map((e) => e.categoria))].sort((a,b) => a.localeCompare(b, 'pt-BR'));
    raiz.innerHTML = `<header class="cab-pagina"><div class="esq"><h1 class="titulo-grande">Estilos</h1>
      <div class="fraco">Lemo-Opuscar · <span data-total aria-live="polite"></span></div></div>
      <div class="dir"><button class="btn prim" data-auto>Escolher pelo tema</button></div></header>
      <div class="filtros-estilos">
        <input type="search" name="busca" aria-label="Buscar estilo" placeholder="Buscar por nome ou estilo…">
        <select name="categoria" aria-label="Categoria"><option value="">Todas as categorias</option>
        ${categorias.map((c) => `<option>${esc(c)}</option>`).join('')}</select>
        <select name="disponibilidade" aria-label="Disponibilidade"><option value="">Todos os estilos</option>
        <option value="local">Baixados</option><option value="remoto">Para baixar</option></select>
      </div>
      <div class="fraco" role="status" data-aviso></div><div data-grade class="grade-estilos"></div>`;
    for (const campo of raiz.querySelectorAll('[name]')) {
      campo.value = filtros[campo.name];
      campo.oninput = () => { filtros[campo.name] = campo.value; grade(); };
    }
    raiz.onclick = (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.estilo) detalhes(dados.estilos.find((e) => e.id === b.dataset.estilo));
      if (b.hasAttribute('data-auto')) novoLote('auto');
      if (b.hasAttribute('data-repetir')) previas();
      if (b.hasAttribute('data-limpar')) {
        for (const campo of raiz.querySelectorAll('[name]')) campo.value = filtros[campo.name] = '';
        grade();
      }
    };
    grade();
    if (dados.estilos.some((e) => !e.previa)) previas();
  }

  return { abrir, opcoes, carregar };
}
