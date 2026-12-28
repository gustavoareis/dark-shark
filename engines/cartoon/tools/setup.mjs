// node <skill>/kit/tools/setup.mjs <pastaDoProjeto> [--somente-copiar]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { copiarKit, verificarAmbiente } from '../../comum/setup-video.mjs';

const destino = path.resolve(process.argv[2] || '.');
copiarKit(new URL('../', import.meta.url), destino);
if (!fs.existsSync(path.join(destino, 'web/toon.js'))) {
  execFileSync(process.execPath, ['tools/build-toon.mjs'], { cwd: destino, stdio: 'inherit' });
}
if (!process.argv.includes('--somente-copiar')) await verificarAmbiente(destino);
