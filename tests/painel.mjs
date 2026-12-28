// Um app por suíte, porta escolhida pelo sistema e IA simulada em Node.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as pausa } from 'node:timers/promises';
import { gravarJSON, APP } from './ajuda.mjs';

export async function iniciarPainel(c, motor, simular, env = {}) {
  const js = path.join(c.raiz, 'motor.mjs');
  fs.writeFileSync(js, `let pedido = '';
process.stdin.setEncoding('utf8');
for await (const trecho of process.stdin) pedido += trecho;
(${simular})(pedido, process.argv.slice(2), (evento) => console.log(JSON.stringify(evento)));
`);
  const win = process.platform === 'win32';
  const falso = path.join(c.raiz, win ? 'motor simulado.cmd' : 'motor simulado.sh');
  const comando = `"${process.execPath}" "${js}"`;
  fs.writeFileSync(falso, win ? `@${comando} %*\r\n` : `#!/bin/sh\nexec ${comando} "$@"\n`, { mode: 0o755 });
  gravarJSON(path.join(c.canais, '.painel', 'config.json'), {
    motor, [motor]: falso, voiceStudio: 'http://127.0.0.1:9/',
  });
  const app = spawn(process.execPath, [APP, c.canais, '--porta', '0', '--nao-abrir'], {
    stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...process.env, DARK_SHARK_COTA: '', VOICESTUDIO_URL: '', ...env },
  });

  async function fechar() {
    if (app.exitCode !== null || app.signalCode !== null || !app.pid) return;
    const fim = once(app, 'close');
    app.kill();
    await fim;
  }

  try {
    const base = await new Promise((resolve, reject) => {
      let saida = '';
      app.stdout.setEncoding('utf8').on('data', (texto) => {
        saida += texto;
        const m = /Dark Shark em (http:\/\/127\.0\.0\.1:\d+)\s/.exec(saida);
        if (m) resolve(m[1]);
      });
      app.once('error', reject);
      app.once('exit', (code) => reject(new Error(`app saiu (${code}): ${saida}`)));
    });
    const codigo = /[0-9a-f]{36}/.exec(await (await fetch(base + '/')).text())[0];
    async function api(metodo, rota, corpo) {
      const r = await fetch(base + rota, {
        method: metodo, headers: { 'x-painel': codigo }, body: corpo && JSON.stringify(corpo),
      });
      return { status: r.status, json: await r.json() };
    }
    async function aguardarTarefa(id) {
      const fim = Date.now() + 15000;
      while (Date.now() < fim) {
        const { json } = await api('GET', `/api/tarefa?id=${id}`);
        if (!['rodando', 'na-fila'].includes(json.estado)) return json;
        await pausa(100);
      }
      throw new Error(`Tempo esgotado na tarefa ${id}`);
    }
    return { base, api, aguardarTarefa, fechar };
  } catch (erro) {
    await fechar();
    throw erro;
  }
}
