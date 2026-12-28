import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { criarCanal } from './ajuda.mjs';
import { iniciarPainel } from './painel.mjs';

let painel, c;
before(async () => {
  c = criarCanal({ lote: 'l1', videos: [{ id: '01', slug: 'v', roteiroAprovado: true }] });
  painel = await iniciarPainel(c, 'codex', (pedido, a, ev) => {
    ev({ type: 'thread.started', thread_id: 't1' });
    ev({ type: 'turn.started' });
    ev({ type: 'item.completed', item: { id: 'i1', type: 'agent_message', text: 'args=' + a.slice(0, 2).join(' ') + ' ultimo=' + a.at(-1) + ' trava=' + process.env.DARK_SHARK_SEM_ENVIO + ' regras=' + /codex exec/.test(pedido) } });
    ev({ type: 'item.started', item: { id: 'i2', type: 'command_execution', command: 'curl x', status: 'in_progress' } });
    ev({ type: 'item.completed', item: { id: 'i2', type: 'command_execution', command: 'curl x', aggregated_output: '', exit_code: null, status: 'declined' } });
    ev({ type: 'item.completed', item: { id: 'i3', type: 'agent_message', text: 'feito' } });
    ev({ type: 'turn.completed', usage: { input_tokens: 1, cached_input_tokens: 0, output_tokens: 1, reasoning_output_tokens: 0 } });
  });
});
after(() => painel?.fechar());

test('app com Codex: o estado diz qual IA o app usa', async () => {
  const e = await painel.api('GET', '/api/estado');
  assert.equal(e.json.claude, true); // o app.js antigo olha este campo
  assert.equal(e.json.ia.id, 'codex');
  assert.equal(e.json.ia.nome, 'Codex');
});

test('app com Codex: tarefa roda "codex exec --json" com a trava de envio, log legível e recusados no pendencias.md', async () => {
  const r = await painel.api('POST', '/api/claude', { canal: 'teste', lote: 'l1', tipo: 'livre', extra: 'teste' });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.match(r.json.titulo, /Pedido ao Codex/);
  const t = await painel.aguardarTarefa(r.json.id);
  assert.equal(t.estado, 'ok', t.log);
  assert.match(t.log, /args=exec --json ultimo=- trava=1 regras=true/);
  assert.match(t.log, /→ Shell: curl x/);
  assert.match(t.log, /✗ recusado: curl x/);
  assert.match(t.log, /\[permissão negada\]/);
  const pend = fs.readFileSync(path.join(c.lote, 'pendencias.md'), 'utf8');
  assert.match(pend, /O Codex tentou/);
  assert.match(pend, /- Shell: curl x/);
});
