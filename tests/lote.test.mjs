// lote.mjs: status, gravação do serie.json com outros processos mexendo,
// trava de envio e QA do MP4.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { criarCanal, lote, videosDe, lerJSON, gravarJSON, temFfmpeg, LOTE } from './ajuda.mjs';

const tres = [{ id: '01', slug: 'a' }, { id: '02', slug: 'b' }, { id: '03', slug: 'c' }];

test('status: o estado de cada vídeo vem dos arquivos', () => {
  const c = criarCanal({ videos: tres });
  fs.writeFileSync(path.join(c.video('02-b'), 'work', 'narracao.txt'), 'texto');
  fs.writeFileSync(path.join(c.video('03-c'), 'voice.wav'), '');
  const r = lote(['status', c.lote]);
  assert.equal(r.status, 0, r.saida);
  const v = videosDe(c.serie);
  assert.deepEqual([v['01'].status, v['02'].status, v['03'].status], ['roteiro', 'aguardando-voz', 'voz-ok']);
  assert.ok(fs.existsSync(path.join(c.lote, 'status.md')));
  assert.ok(fs.existsSync(path.join(c.canal, 'historico.md')));
});

test('render longo não apaga o que outros gravaram no serie.json enquanto ele rodava', async () => {
  const c = criarCanal({ videos: tres });
  const d = c.video('01-a');
  fs.mkdirSync(path.join(d, 'web'), { recursive: true }); fs.mkdirSync(path.join(d, 'tools'), { recursive: true });
  fs.writeFileSync(path.join(d, 'web', 'timing.js'), 'export const TOTAL = 3;\n');
  fs.writeFileSync(path.join(d, 'voice.wav'), '');
  fs.writeFileSync(path.join(d, 'tools', 'render.mjs'), 'setTimeout(() => process.exit(1), 1500);\n'); // "render" lento que falha
  const s = lerJSON(c.serie); s.videos[0].status = 'stills-ok'; gravarJSON(c.serie, s);

  const p = spawn(process.execPath, [LOTE, 'render', c.lote], { stdio: 'ignore', env: { ...process.env, DARK_SHARK_SEM_ENVIO: '' } });
  await new Promise((ok) => setTimeout(ok, 700));
  const meio = lerJSON(c.serie); // no meio do render: o Claude marca o 02, o usuário aprova o 03
  meio.videos[1].status = 'stills-ok'; meio.videos[1].projeto = 'p2';
  meio.videos[2].roteiroAprovado = true; meio.videos[2].molde = 'segredo';
  gravarJSON(c.serie, meio);
  await new Promise((ok) => p.on('close', ok));

  const v = videosDe(c.serie);
  assert.equal(v['01'].status, 'erro');
  assert.equal(v['02'].status, 'stills-ok');
  assert.equal(v['02'].projeto, 'p2');
  assert.equal(v['03'].roteiroAprovado, true);
  assert.equal(v['03'].molde, 'segredo');
  assert.deepEqual(fs.readdirSync(c.lote).filter((f) => f.endsWith('.tmp')), []);
});

test('tarefa do Claude pelo app não sobe nem marca postado', () => {
  const c = criarCanal({ videos: [{ id: '01', slug: 'a' }] });
  const travado = { env: { DARK_SHARK_SEM_ENVIO: '1' } };
  for (const args of [['enviar', c.lote], ['postado', c.lote, '01', '--yt', 'https://youtu.be/abcdefghijk']]) {
    const r = lote(args, travado);
    assert.equal(r.status, 5, r.saida);
    assert.match(r.saida, /Recusado/);
  }
  assert.equal(videosDe(c.serie)['01'].postado, undefined);
  const livre = lote(['postado', c.lote, '01', '--yt', 'https://youtu.be/abcdefghijk']);
  assert.equal(livre.status, 0, livre.saida);
  assert.equal(videosDe(c.serie)['01'].postado.youtubeId, 'abcdefghijk');
});

test('QA do MP4: passa o Short certo, barra sem áudio e resolução errada', { skip: !temFfmpeg && 'sem ffmpeg' }, () => {
  const c = criarCanal({ videos: tres });
  const fazer = (id, tam, comAudio) => {
    const out = path.join(c.video(id), 'out'); fs.mkdirSync(out, { recursive: true });
    const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=size=${tam}:rate=30:duration=3`,
      ...(comAudio ? ['-f', 'lavfi', '-i', 'sine=frequency=440:duration=3'] : []), '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', ...(comAudio ? ['-c:a', 'aac', '-shortest'] : []), path.join(out, `${id}.mp4`)]);
    assert.equal(r.status, 0, String(r.stderr));
  };
  fazer('01-a', '1080x1920', true); fazer('02-b', '1080x1920', false); fazer('03-c', '640x480', true);
  const r = lote(['qa', c.lote]);
  assert.equal(r.status, 0, r.saida);
  const qa = (id) => lerJSON(path.join(c.video(id), 'out', 'qa.json'));
  assert.equal(qa('01-a').ok, true, JSON.stringify(qa('01-a')));
  assert.equal(qa('02-b').ok, false); assert.ok(qa('02-b').falhas.includes('sem áudio'));
  assert.equal(qa('03-c').ok, false); assert.ok(qa('03-c').falhas.some((f) => f.startsWith('resolução')));
});
