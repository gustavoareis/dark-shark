// Dark Shark (app.mjs) com o Codex no lugar do Claude Code: sobe o app com "motor": "codex" e um "codex" falso
// (um script do node chamado por um .cmd no Windows e por um sh no Mac/Linux) e confere o comando, o log e a trava.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { criarCanal, gravarJSON, APP } from './ajuda.mjs';

const WIN = process.platform === 'win32';
let app, base, codigo, c;

const api = async (metodo, rota, corpo) => {
  const r = await fetch(base + rota, { method: metodo, headers: { 'x-painel': codigo }, body: corpo ? JSON.stringify(corpo) : undefined });
  return { status: r.status, json: await r.json() };
};
const esperar = async (cond, ms = 15000) => { const fim = Date.now() + ms; while (Date.now() < fim) { const x = await cond(); if (x) return x; await new Promise((ok) => setTimeout(ok, 100)); } throw new Error('tempo esgotado'); };

before(async () => {
  c = criarCanal({ lote: 'l1', videos: [{ id: '01', slug: 'v', roteiroAprovado: true }] });
  // codex falso: lê o pedido da entrada padrão e devolve o JSONL do "codex exec --json"
  const js = path.join(c.raiz, 'codex-falso.mjs');
  fs.writeFileSync(js, `let pedido = '';
process.stdin.on('data', (b) => { pedido += b; });
process.stdin.on('end', () => {
  const ev = (o) => console.log(JSON.stringify(o));
  const a = process.argv.slice(2);
  ev({ type: 'thread.started', thread_id: 't1' });
  ev({ type: 'turn.started' });
  ev({ type: 'item.completed', item: { id: 'i1', type: 'agent_message', text: 'args=' + a.slice(0, 2).join(' ') + ' ultimo=' + a.at(-1) + ' trava=' + process.env.DARK_SHARK_SEM_ENVIO + ' regras=' + /codex exec/.test(pedido) } });
  ev({ type: 'item.started', item: { id: 'i2', type: 'command_execution', command: 'curl x', status: 'in_progress' } });
  ev({ type: 'item.completed', item: { id: 'i2', type: 'command_execution', command: 'curl x', aggregated_output: '', exit_code: null, status: 'declined' } });
  ev({ type: 'item.completed', item: { id: 'i3', type: 'agent_message', text: 'feito' } });
  ev({ type: 'turn.completed', usage: { input_tokens: 1, cached_input_tokens: 0, output_tokens: 1, reasoning_output_tokens: 0 } });
});
`);
  let falso;
  if (WIN) { falso = path.join(c.raiz, 'codex-falso.cmd'); fs.writeFileSync(falso, `@"${process.execPath}" "${js}" %*\r\n`); }
  else { falso = path.join(c.raiz, 'codex-falso.sh'); fs.writeFileSync(falso, `#!/bin/sh\nexec "${process.execPath}" "${js}" "$@"\n`); fs.chmodSync(falso, 0o755); }
  gravarJSON(path.join(c.canais, '.painel', 'config.json'), { motor: 'codex', codex: falso, voiceStudio: 'http://127.0.0.1:9/' });
  const porta = 40000 + Math.floor(Math.random() * 20000);
  base = `http://127.0.0.1:${porta}`;
  app = spawn(process.execPath, [APP, c.canais, '--porta', String(porta), '--nao-abrir'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, DARK_SHARK_COTA: '', VOICESTUDIO_URL: '' } });
  await new Promise((ok, falha) => { app.stdout.on('data', (b) => { if (/Dark Shark em/.test(b)) ok(); }); app.on('exit', (code) => falha(new Error('app saiu: ' + code))); });
  codigo = /[0-9a-f]{36}/.exec(await (await fetch(base + '/')).text())[0];
});
after(() => { if (WIN && app?.pid) spawn('taskkill', ['/pid', String(app.pid), '/T', '/F']); else app?.kill(); });

test('app com Codex: o estado diz qual IA o app usa', async () => {
  const e = await api('GET', '/api/estado');
  assert.equal(e.json.claude, true); // o app.js antigo olha este campo
  assert.equal(e.json.ia.id, 'codex');
  assert.equal(e.json.ia.nome, 'Codex');
});

test('app com Codex: tarefa roda "codex exec --json" com a trava de envio, log legível e recusados no pendencias.md', async () => {
  const r = await api('POST', '/api/claude', { canal: 'teste', lote: 'l1', tipo: 'livre', extra: 'teste' });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.match(r.json.titulo, /Pedido ao Codex/);
  const t = await esperar(async () => { const x = (await api('GET', `/api/tarefa?id=${r.json.id}`)).json; return x.estado !== 'rodando' && x.estado !== 'na-fila' && x; });
  assert.equal(t.estado, 'ok', t.log);
  assert.match(t.log, /args=exec --json ultimo=- trava=1 regras=true/);
  assert.match(t.log, /→ Shell: curl x/);
  assert.match(t.log, /✗ recusado: curl x/);
  assert.match(t.log, /\[permissão negada\]/);
  const pend = fs.readFileSync(path.join(c.lote, 'pendencias.md'), 'utf8');
  assert.match(pend, /O Codex tentou/);
  assert.match(pend, /- Shell: curl x/);
});
