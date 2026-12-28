import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REPO, rodar, pastaTemporaria } from './ajuda.mjs';

for (const skill of ['video-low-poly', 'video-cartoon']) {
  test(`${skill}: cria um projeto completo e preserva edições ao repetir o setup`, () => {
    const pasta = path.join(pastaTemporaria(), 'projeto com espaços');
    const origem = path.join(REPO, 'skills', skill);
    const lowPoly = skill === 'video-low-poly';
    function instalar() {
      const args = [pasta, '--somente-copiar'];
      if (lowPoly) args.push('--persona', 'mago');
      const r = rodar(path.join(origem, 'kit/tools/setup.mjs'), args);
      assert.equal(r.status, 0, r.saida);
    }
    instalar();
    for (const f of ['web/three.module.js', 'web/main.js', 'web/story.js', 'web/timing.js',
      'tools/finish.mjs', 'tools/sheet.mjs', 'tools/render.mjs', 'tools/mix.mjs', 'tools/timing.mjs',
      'LICENSE-three.txt', 'package.json']) {
      assert.ok(fs.statSync(path.join(pasta, f)).size > 0, f);
    }
    const ler = (f) => fs.readFileSync(path.join(pasta, f), 'utf8');
    if (lowPoly) {
      assert.equal(ler('web/story.js'), fs.readFileSync(path.join(origem, 'personas/mago/example/story.js'), 'utf8'));
    } else {
      assert.equal(ler('web/toon.js'), ler('web/toonbase.js') + '\n' + ler('web/castx.js'));
      assert.ok(ler('LICENSE-toon.txt'));
    }
    const edits = ['work/script.txt', 'web/story.js', 'tools/render.mjs', ...(lowPoly ? [] : ['web/toon.js'])];
    for (const f of edits) fs.writeFileSync(path.join(pasta, f), 'minha edição');
    instalar();
    for (const f of edits) assert.equal(ler(f), 'minha edição', f);
  });
}
