// Módulos sem efeito colateral: moldes de gancho, conta da cota do Google e leitura da saída do Claude.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { gravarAtomico } from '../core/arquivos.mjs';
import { pastaTemporaria } from './ajuda.mjs';
import { moldeDaFrase, primeiraFrase } from '../core/producao/moldes.mjs';
import { registrarCota, lerCota, custoDe, diaPacifico, zeraEm, CUSTO_ENVIO } from '../integrations/youtube/cota.mjs';
import { criarLeitor, textoNegadas, resumoFerramenta } from '../app/backend/claude-saida.mjs';

test('moldes: o tipo do gancho pela 1ª frase', () => {
  const casos = {
    'E se a Lua sumisse amanhã?': 'e-se',
    'Por que o céu é azul?': 'pergunta',
    'Ninguém te conta o que tem embaixo do Louvre.': 'segredo',
    'A maioria das pessoas lava o arroz errado.': 'erro-comum',
    'Em mil novecentos e vinte e cinco, um homem vendeu a Torre Eiffel.': 'historia',
    'Parece uma pedra, mas está vivo.': 'contraste',
    'Esse cara ficou 29 anos escondido na selva.': 'numero',
    'Os polvos sonham enquanto dormem.': 'afirmacao',
  };
  for (const [frase, molde] of Object.entries(casos)) assert.equal(moldeDaFrase(frase), molde, frase);
  assert.equal(moldeDaFrase(''), null);
  assert.equal(primeiraFrase('Os polvos sonham. E muito.'), 'Os polvos sonham.');
});

test('cota: soma o gasto do dia e zera no dia seguinte (horário do Pacífico)', () => {
  const f = path.join(pastaTemporaria(), '.painel', 'cota.json');
  assert.equal(custoDe('search'), 100);
  assert.equal(custoDe('videos.insert'), 1600);
  assert.equal(custoDe('channels.list'), 1);
  assert.equal(CUSTO_ENVIO, 1650);
  registrarCota('search', { arquivo: f });
  registrarCota('videos.insert', { arquivo: f });
  registrarCota('videos.list', { arquivo: f, unidades: 3 });
  const c = lerCota(f);
  assert.equal(c.unidades, 1703);
  assert.deepEqual(c.porTipo, { search: 100, 'videos.insert': 1600, 'videos.list': 3 });
  assert.equal(c.dia, diaPacifico());
  fs.writeFileSync(f, JSON.stringify({ dia: '2000-01-01', unidades: 9999, porTipo: {} }));
  assert.equal(lerCota(f).unidades, 0); // dia velho: zerou
  const z = Date.parse(zeraEm());
  assert.ok(z > Date.now() && z - Date.now() <= 25 * 3600e3);
});

test('cota: o arquivo segue DARK_SHARK_COTA ou a pasta dos canais', async () => {
  const { arquivoCota } = await import('../integrations/youtube/cota.mjs');
  const antes = process.env.DARK_SHARK_COTA;
  try {
    delete process.env.DARK_SHARK_COTA;
    assert.equal(arquivoCota({ canal: '/x/canais/meu' }), path.resolve('/x/canais/.painel/cota.json'));
    process.env.DARK_SHARK_COTA = '/y/cota.json';
    assert.equal(arquivoCota({ canal: '/x/canais/meu' }), path.resolve('/y/cota.json'));
  } finally { if (antes === undefined) delete process.env.DARK_SHARK_COTA; else process.env.DARK_SHARK_COTA = antes; }
});

test('saída do Claude: log legível, linhas quebradas entre pedaços e permissões negadas', () => {
  const ev = [
    { type: 'system', subtype: 'init' },
    { type: 'assistant', message: { content: [{ type: 'text', text: 'Vou narrar o vídeo 01.' }, { type: 'tool_use', name: 'Bash', input: { command: 'curl https://x' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', is_error: true, content: 'This command requires approval' }] } },
    { type: 'assistant', message: { content: [{ type: 'text', text: 'Não consegui.' }] } },
    { type: 'result', subtype: 'success', is_error: false, result: 'Não consegui.', permission_denials: [{ tool_name: 'Bash', tool_input: { command: 'curl https://x' } }, { tool_name: 'Bash', tool_input: { command: 'curl https://x' } }] },
  ].map((o) => JSON.stringify(o)).join('\n') + '\n';
  const l = criarLeitor();
  const meio = Math.floor(ev.length / 2);
  const linhas = [...l.ler(ev.slice(0, meio)), ...l.ler(ev.slice(meio)), ...l.fim()];
  assert.deepEqual(linhas, ['Vou narrar o vídeo 01.\n→ Bash: curl https://x', '  ✗ This command requires approval', 'Não consegui.', '\n[resultado] (o texto acima)']);
  assert.equal(l.estado.resultado.erro, false);
  assert.equal(l.estado.resultado.negadas.length, 2);
  const txt = textoNegadas('Montar vídeo 01', l.estado.resultado.negadas);
  assert.equal(txt.match(/- Bash: curl https:\/\/x/g).length, 1); // repetido aparece uma vez
  assert.equal(textoNegadas('x', []), '');
  assert.equal(resumoFerramenta('Write', { file_path: 'a/b.json' }), 'Write: a/b.json');
});

test('saída do Claude: resultado com erro marca a tarefa como falha', () => {
  const l = criarLeitor();
  l.ler(JSON.stringify({ type: 'result', subtype: 'error_max_turns', is_error: true, result: '' }) + '\n');
  assert.equal(l.estado.resultado.erro, true);
});

test('saída do Codex: log legível, comandos com erro, arquivos, recusados e fim do turno', async () => {
  const { criarLeitor: leitorCodex } = await import('../app/backend/codex-saida.mjs');
  const ev = [
    { type: 'thread.started', thread_id: 't1' },
    { type: 'turn.started' },
    { type: 'item.completed', item: { id: 'i0', type: 'reasoning', text: 'pensando' } },
    { type: 'item.started', item: { id: 'i1', type: 'command_execution', command: 'node lote.mjs narrar l1', status: 'in_progress' } },
    { type: 'item.completed', item: { id: 'i1', type: 'command_execution', command: 'node lote.mjs narrar l1', aggregated_output: 'narrando\nVoice Studio fechado\n', exit_code: 4, status: 'failed' } },
    { type: 'item.completed', item: { id: 'i2', type: 'file_change', changes: [{ path: 'lotes/l1/pendencias.md', kind: 'add' }, { path: 'lotes/l1/serie.json', kind: 'update' }], status: 'completed' } },
    { type: 'item.completed', item: { id: 'i3', type: 'command_execution', command: 'curl https://x', aggregated_output: '', exit_code: null, status: 'declined' } },
    { type: 'item.completed', item: { id: 'i4', type: 'agent_message', text: 'Abra o Voice Studio.' } },
    { type: 'turn.completed', usage: { input_tokens: 10, cached_input_tokens: 0, output_tokens: 5, reasoning_output_tokens: 1 } },
  ].map((o) => JSON.stringify(o)).join('\n') + '\n';
  const l = leitorCodex();
  const meio = Math.floor(ev.length / 3);
  const linhas = [...l.ler(ev.slice(0, meio)), ...l.ler(ev.slice(meio)), ...l.fim()];
  assert.deepEqual(linhas, ['→ Shell: node lote.mjs narrar l1', '  ✗ (código 4) Voice Studio fechado',
    '→ Arquivos: lotes/l1/pendencias.md (novo), lotes/l1/serie.json', '  ✗ recusado: curl https://x', 'Abra o Voice Studio.', '\n[resultado] (o texto acima)']);
  assert.equal(l.estado.resultado.erro, false);
  assert.equal(l.estado.resultado.texto, 'Abra o Voice Studio.');
  assert.deepEqual(l.estado.resultado.negadas, [{ tool_name: 'Shell', tool_input: { command: 'curl https://x' } }]);
  const txt = textoNegadas('Montar vídeo 01', l.estado.resultado.negadas, new Date(), { id: 'codex', nome: 'Codex', programa: 'Codex' });
  assert.match(txt, /O Codex tentou/);
  assert.match(txt, /- Shell: curl https:\/\/x/);
  assert.match(txt, /chat do Codex/);
});

test('saída do Codex: turno com falha marca a tarefa como falha', async () => {
  const { criarLeitor: leitorCodex } = await import('../app/backend/codex-saida.mjs');
  const l = leitorCodex();
  const linhas = l.ler(JSON.stringify({ type: 'error', message: 'stream caiu' }) + '\n' + JSON.stringify({ type: 'turn.failed', error: { message: 'limite de uso' } }) + '\n');
  assert.deepEqual(linhas, ['  ✗ stream caiu', '\n[resultado: ERRO]\nlimite de uso']);
  assert.equal(l.estado.resultado.erro, true);
});

test('motor: escolhe Claude Code ou Codex pelo config.json e monta o comando de cada um', async () => {
  const { escolherMotor, argsMotor, pastasCodex, regrasSemDono } = await import('../app/backend/motor.mjs');
  const so = (...cmds) => (c) => cmds.includes(c);
  assert.equal(escolherMotor({}, so('claude', 'codex')).id, 'claude'); // auto: o Claude Code primeiro
  assert.equal(escolherMotor({}, so('codex')).id, 'codex'); // auto: só o Codex instalado
  const nenhum = escolherMotor({}, so());
  assert.equal(nenhum.id, 'claude'); assert.equal(nenhum.achado, false);
  const cx = escolherMotor({ motor: 'codex', codex: '/opt/codex' }, so('/opt/codex', 'claude'));
  assert.deepEqual([cx.id, cx.exe, cx.achado, cx.instalados], ['codex', '/opt/codex', true, ['claude', 'codex']]);
  assert.equal(escolherMotor({ motor: 'codex' }, so('claude')).achado, false); // pediu o Codex e não tem: não troca sozinho

  const cl = argsMotor(escolherMotor({}, so('claude')), { modelo: 'opus' }, []);
  assert.deepEqual(cl.slice(0, 8), ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits', '--model', 'opus']);
  assert.ok(cl.includes('Bash(node:*)'));

  const pastas = pastasCodex({ raiz: '/c', skills: '/s', home: '/h', existe: (p) => !p.includes('Mascote') });
  assert.deepEqual(pastas, ['/c', '/s', path.join('/h', '.video-skills')].map((p) => path.resolve(p)));
  const a = argsMotor(cx, { modelo: 'gpt-6-astra', codexArgs: ['--color', 'never'] }, ['/c']);
  assert.deepEqual(a, ['exec', '--json', '--skip-git-repo-check', '--sandbox', 'workspace-write', '-c', 'sandbox_workspace_write.network_access=true',
    '--add-dir', '/c', '-m', 'gpt-6-astra', '--color', 'never', '-']);
  assert.deepEqual(argsMotor(cx, { codexSandbox: 'livre' }, ['/c']), ['exec', '--json', '--skip-git-repo-check', '--dangerously-bypass-approvals-and-sandbox', '-']);

  const rc = regrasSemDono(cx, '/s'), rl = regrasSemDono(escolherMotor({}, so('claude')), '/s');
  assert.match(rc, /codex exec/); assert.doesNotMatch(rc, /AskUserQuestion/); assert.match(rc, /As skills estão em \/s/);
  assert.match(rl, /claude -p/); assert.match(rl, /Não use AskUserQuestion/);
  for (const r of [rc, rl]) assert.match(r, /Nunca envie nada para o YouTube/);
});

test('gravação: tenta novamente se o destino estiver temporariamente bloqueado', (t) => {
  const pasta = pastaTemporaria();
  const arquivo = path.join(pasta, 'serie.json');
  fs.writeFileSync(arquivo, 'original');
  const renomear = fs.renameSync;
  let tentativas = 0;
  t.mock.method(fs, 'renameSync', (de, para) => {
    if (para === arquivo && ++tentativas === 1) throw Object.assign(new Error('ocupado'), { code: 'EPERM' });
    return renomear(de, para);
  });
  gravarAtomico(arquivo, 'novo');
  assert.equal(tentativas, 2);
  assert.equal(fs.readFileSync(arquivo, 'utf8'), 'novo');
  assert.deepEqual(fs.readdirSync(pasta), ['serie.json']);
});

test('gravação: um bloqueio persistente mantém o original e remove o temporário', (t) => {
  const pasta = pastaTemporaria();
  const arquivo = path.join(pasta, 'serie.json');
  fs.writeFileSync(arquivo, 'original');
  t.mock.method(fs, 'renameSync', () => { throw Object.assign(new Error('ocupado'), { code: 'EBUSY' }); });
  assert.throws(() => gravarAtomico(arquivo, 'novo'), { code: 'EBUSY' });
  assert.equal(fs.readFileSync(arquivo, 'utf8'), 'original');
  assert.deepEqual(fs.readdirSync(pasta), ['serie.json']);
});
