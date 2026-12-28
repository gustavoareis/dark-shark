import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { criarCanal, gravarJSON } from './ajuda.mjs';
import { iniciarPainel } from './painel.mjs';

let painel, c;
before(async () => {
  const ids = ['01', '02', '03', '04', '05', '06', '07'];
  c = criarCanal({ lote: 'l1', videos: ids.map((id) => ({ id, slug: 'v', roteiroAprovado: true })) });
  for (const id of ids) { // 7 vídeos prontos para subir (MP4 + publicacao.json)
    const d = c.video(`${id}-v`);
    fs.mkdirSync(path.join(d, 'out'), { recursive: true }); fs.writeFileSync(path.join(d, 'out', `${id}-v.mp4`), '');
    gravarJSON(path.join(d, 'publicacao', 'publicacao.json'), { titulo: 'x' });
  }
  painel = await iniciarPainel(c, 'claude', (pedido, a, ev) => {
    ev({ type: 'system', subtype: 'init' });
    ev({ type: 'assistant', message: { content: [
      { type: 'text', text: 'trava=' + process.env.DARK_SHARK_SEM_ENVIO },
      { type: 'tool_use', name: 'Bash', input: { command: 'curl x' } },
    ] } });
    ev({ type: 'result', subtype: 'success', is_error: false, result: 'feito',
      permission_denials: [{ tool_name: 'Bash', tool_input: { command: 'curl x' } }] });
  });
});
after(() => painel?.fechar());

test('app: sem o código da sessão, a API recusa', async () => {
  const r = await fetch(painel.base + '/api/estado');
  assert.equal(r.status, 403);
});

test('app: "Subir" no lote todo conta todos os vídeos prontos no limite do dia', async () => {
  const r = await painel.api('POST', '/api/lote/acao', { canal: 'teste', lote: 'l1', acao: 'enviar' });
  assert.equal(r.status, 429);
  assert.match(r.json.erro, /este (envio )?tem 7/);
});

test('app: mostra a cota do Google e barra o envio que não cabe nela', async () => {
  gravarJSON(path.join(c.canais, '.painel', 'cota.json'), { dia: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date()), unidades: 9000, porTipo: { search: 9000 } });
  const e = await painel.api('GET', '/api/estado');
  assert.equal(e.json.uploads.unidades, 9000);
  assert.equal(e.json.uploads.cabem, 0);
  const r = await painel.api('POST', '/api/lote/acao', { canal: 'teste', lote: 'l1', acao: 'enviar', ids: ['01'] });
  assert.equal(r.status, 429);
  assert.match(r.json.erro, /cota do Google/);
  fs.rmSync(path.join(c.canais, '.painel', 'cota.json'));
});

test('app: um só endereço do Voice Studio (config.json) para o app e o verificador', async () => {
  const v = await painel.api('GET', '/api/verificar');
  const vs = JSON.stringify(v.json).match(/não respondeu em ([^"]+)/)?.[1];
  assert.equal(vs, 'http://127.0.0.1:9');
});

test('app: tarefa do Claude roda com a trava de envio, log legível e permissões negadas no pendencias.md', async () => {
  const r = await painel.api('POST', '/api/claude', { canal: 'teste', lote: 'l1', tipo: 'livre', extra: 'teste' });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  const t = await painel.aguardarTarefa(r.json.id);
  assert.equal(t.estado, 'ok', t.log);
  assert.match(t.log, /trava=1/);
  assert.match(t.log, /→ Bash: curl x/);
  assert.match(t.log, /\[permissão negada\]/);
  assert.match(fs.readFileSync(path.join(c.lote, 'pendencias.md'), 'utf8'), /- Bash: curl x/);
  const p = await painel.api('GET', '/api/producao?canal=teste');
  assert.match(p.json.lotes[0].pendencias, /curl x/); // aparece no lote, no app
});

test('app: aprovar roteiro grava no serie.json sem deixar arquivo temporário', async () => {
  const r = await painel.api('POST', '/api/roteiro/aprovar', { canal: 'teste', lote: 'l1', ids: ['01'], aprovado: false });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.n, 1);
  const s = JSON.parse(fs.readFileSync(c.serie, 'utf8'));
  assert.equal(s.videos[0].roteiroAprovado, undefined);
  assert.deepEqual(fs.readdirSync(c.lote).filter((f) => f.endsWith('.tmp')), []);
});
