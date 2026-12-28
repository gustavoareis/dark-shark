import { test, before, after } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { catalogo, escolherEstilo } from '../integrations/lemo-opuscar/biblioteca.mjs';
import { criarCanal, videosDe, lote } from './ajuda.mjs';
import { iniciarPainel } from './painel.mjs';

let painel, canal;
const base = { canal: 'teste', lote: 'teste-lote' };
before(async () => {
  canal = criarCanal({ lote: base.lote, videos: [
    { id: '01', slug: 'fronteiras', titulo: 'Como surgiram as fronteiras?', status: 'roteiro' },
    { id: '02', slug: 'explicacao', skill: 'video-animado', modo: 'estilos', estiloLemo: 'whiteboard', roteiroAprovado: true },
  ] });
  const lib = path.join(canal.raiz, 'biblioteca de teste');
  for (const nome of ['AGENTS.md', 'core/render/index.js', 'node_modules/.lemo-ok', '.venv/.lemo-core',
    'styles/whiteboard/STYLE.md', 'styles/whiteboard/poster.jpg', 'styles/whiteboard/demo/build.sh',
    'styles/watercolor/STYLE.md', 'styles/watercolor/poster.jpg']) {
    const f = path.join(lib, nome);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, 'teste');
  }
  painel = await iniciarPainel(canal, 'codex', (pedido, args, emitir) => {
    const local = process.env.LEMO_OPUSCAR_HOME + '/styles/whiteboard/STYLE.md';
    const text = pedido.includes(local) && process.env.DARK_SHARK_SEM_ENVIO === '1' ? 'estilo local confirmado' : 'erro';
    emitir({ type: 'item.completed', item: { id: '1', type: 'agent_message', text } });
  }, { LEMO_OPUSCAR_HOME: lib });
});
after(() => painel?.fechar());

test('catálogo: 99 estilos distintos em português, sem o modelo da biblioteca', async () => {
  assert.equal(new Set(catalogo.map((e) => e.id)).size, 99);
  assert.ok(catalogo.every((e) => e.nome && e.categoria && e.original && /^[a-z0-9-]+$/.test(e.id) && e.id !== 'my-style'));
  const { json } = await painel.api('GET', '/api/estilos');
  assert.equal(json.estilos.length, 99);
  assert.equal(json.estilos.filter((e) => e.previa).length, 2);
  assert.deepEqual(json.estilos.filter((e) => e.baixado).map((e) => e.id), ['whiteboard']);
  const local = await painel.api('POST', '/api/estilos/baixar', { id: 'whiteboard' });
  assert.equal(local.json.baixado, true);
  const invalido = await painel.api('POST', '/api/estilos/baixar', { id: '_template' });
  assert.equal(invalido.status, 400);
  assert.equal((await fetch(painel.base + '/previa?id=whiteboard')).status, 403);
});

test('automático: prioriza o tema do vídeo, depois o nicho e por fim quadro branco', () => {
  assert.equal(escolherEstilo('A economia do café', 'games'), 'dataviz');
  assert.equal(escolherEstilo('', 'Inteligência artificial'), 'hologram-hud');
  assert.equal(escolherEstilo('Por onde começar?'), 'whiteboard');
});

test('novo lote: leva a escolha até a IA sem alterar o padrão dos lotes antigos', async () => {
  const pedido = async (estiloLemo) => painel.api('POST', '/api/claude', {
    canal: 'teste', tipo: 'novo-lote', quantidade: 1, estiloLemo, soTexto: true,
  });
  assert.match((await pedido('whiteboard')).json.pedido, /"estiloLemo":"whiteboard"/);
  assert.match((await pedido('auto')).json.pedido, /"estiloLemo":"auto"/);
  assert.doesNotMatch((await pedido()).json.pedido, /"estiloLemo"/);
  assert.equal((await pedido('inexistente')).status, 400);
});

test('revisão: altera, recupera o formato anterior e respeita a aprovação', async () => {
  const escolher = (estiloLemo) => painel.api('PUT', '/api/roteiro/estilo', { ...base, id: '01', estiloLemo });
  const video = () => videosDe(canal.serie)['01'];
  assert.equal((await escolher('inexistente')).status, 400);
  assert.equal((await escolher('whiteboard')).status, 200);
  assert.equal(video().modo, 'estilos');
  assert.equal(video().skill, 'video-animado');
  assert.equal(lote(['status', canal.lote]).status, 0);
  assert.equal(video().status, 'roteiro');
  assert.equal((await escolher('')).status, 200);
  assert.equal(video().skill, 'video-low-poly');
  assert.equal(video().modo, undefined);
  await escolher('auto');
  const pedido = await painel.api('POST', '/api/claude', { ...base, tipo: 'montar', ids: '01', soTexto: true });
  assert.match(pedido.json.pedido, /map-explainer/);
  assert.match(pedido.json.pedido, /"render"/);
  assert.match(pedido.json.pedido, /lines\.json/);
  assert.doesNotMatch(pedido.json.pedido, /lote\.mjs timing/);
  await painel.api('POST', '/api/roteiro/aprovar', { ...base, ids: ['01'], aprovado: true });
  assert.equal((await escolher('watercolor')).status, 409);
  assert.equal(video().estiloLemo, 'auto');
});

test('montagem manual: usa o estilo instalado e mantém o bloqueio de envio', async () => {
  const r = await painel.api('POST', '/api/claude', { ...base, tipo: 'montar', ids: '02' });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  const tarefa = await painel.aguardarTarefa(r.json.id);
  assert.equal(tarefa.estado, 'ok', tarefa.log);
  assert.match(tarefa.log, /estilo local confirmado/);
});
