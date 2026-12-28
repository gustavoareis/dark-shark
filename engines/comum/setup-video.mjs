import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const comum = fileURLToPath(new URL('./kit/', import.meta.url));

export function copiarKit(url, destino) {
  const kit = fileURLToPath(url);
  fs.mkdirSync(destino, { recursive: true });
  // Preserva as cenas, os roteiros e as ferramentas já editadas no projeto.
  for (const origem of [comum, kit]) {
    for (const pasta of ['web', 'tools']) {
      fs.cpSync(path.join(origem, pasta), path.join(destino, pasta), {
        recursive: true, force: false, filter: (f) => path.basename(f) !== 'setup.mjs',
      });
    }
    for (const nome of fs.readdirSync(origem).filter((f) => f.startsWith('LICENSE-'))) {
      fs.copyFileSync(path.join(origem, nome), path.join(destino, nome));
    }
  }
  for (const pasta of ['frames', 'stills', 'out', 'work']) {
    fs.mkdirSync(path.join(destino, pasta), { recursive: true });
  }
  criarPacote(destino, path.basename(destino).toLowerCase().replace(/[^a-z0-9-]/g, '-'));
}

function criarPacote(pasta, name) {
  const arquivo = path.join(pasta, 'package.json');
  if (!fs.existsSync(arquivo)) {
    fs.writeFileSync(arquivo, JSON.stringify({ name, private: true, type: 'module' }, null, 1) + '\n');
  }
}

// Projetos de um canal compartilham o Playwright na pasta dos canais.
function pastaDeInstalacao(destino) {
  for (let d = destino; path.dirname(d) !== d; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, 'canal.md'))) return path.dirname(d);
  }
  return destino;
}

export async function verificarAmbiente(destino) {
  const ff = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  console.log(ff.status === 0 ? ff.stdout.split('\n')[0] : 'Instale o ffmpeg e adicione ao PATH.');
  const require = createRequire(path.join(destino, 'package.json'));
  let pacote;
  try {
    pacote = require.resolve('playwright');
  } catch {
    const cwd = pastaDeInstalacao(destino);
    criarPacote(cwd, 'canais');
    console.log(`Instalando Playwright em ${cwd}...`);
    const npm = process.platform === 'win32'
      ? spawnSync('cmd.exe', ['/d', '/c', 'npm i --no-audit --no-fund playwright'], { cwd, stdio: 'inherit' })
      : spawnSync('npm', ['i', '--no-audit', '--no-fund', 'playwright'], { cwd, stdio: 'inherit' });
    if (npm.status !== 0) throw new Error(`Falha ao instalar Playwright em ${cwd}.`);
    pacote = require.resolve('playwright');
  }
  const { chromium } = require(pacote);
  const testarChromium = async () => {
    const browser = await chromium.launch();
    await browser.close();
  };
  try {
    await testarChromium();
  } catch {
    const cli = path.join(path.dirname(pacote), 'cli.js');
    const r = spawnSync(process.execPath, [cli, 'install', 'chromium-headless-shell'], { cwd: destino, stdio: 'inherit' });
    if (r.status !== 0) throw new Error('Falha ao instalar o Chromium.');
    await testarChromium();
  }
  console.log('Projeto pronto em', destino);
}
