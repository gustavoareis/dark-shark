// node <skill>/kit/tools/setup.mjs <projectDir> [--no-fonts] [--persona <nome>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { copiarKit, verificarAmbiente } from '../../comum/setup-video.mjs';

const kit = fileURLToPath(new URL('../', import.meta.url));
const destino = path.resolve(process.argv[2] || '.');
const indice = process.argv.indexOf('--persona');
const persona = indice > 0 ? process.argv[indice + 1] : null;
const exemplo = persona && path.join(kit, '../../skills/video-low-poly/personas', persona, 'example');
if (indice > 0 && (!exemplo || !fs.existsSync(exemplo))) throw new Error('Persona não encontrada.');

copiarKit(new URL('../', import.meta.url), destino);
for (const [nome, alvo] of [['story.js', 'web/story.js'], ['timing.js', 'web/timing.js'], ['script.txt', 'work/example-script.txt']]) {
  const arquivo = path.join(destino, alvo);
  const pasta = exemplo && fs.existsSync(path.join(exemplo, nome)) ? exemplo : path.join(kit, 'example');
  if (!fs.existsSync(arquivo)) fs.copyFileSync(path.join(pasta, nome), arquivo);
}

async function baixarFontes() {
  const pasta = path.join(destino, 'web/fonts');
  fs.mkdirSync(pasta, { recursive: true });
  for (const nome of ['OFL.txt', 'Poppins-SemiBold.ttf', 'Poppins-Bold.ttf', 'Poppins-ExtraBold.ttf', 'Poppins-Black.ttf']) {
    const arquivo = path.join(pasta, nome);
    if (fs.existsSync(arquivo)) continue;
    try {
      const url = `https://raw.githubusercontent.com/google/fonts/main/ofl/poppins/${nome}`;
      const resposta = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      fs.writeFileSync(arquivo, new Uint8Array(await resposta.arrayBuffer()));
    } catch (erro) {
      console.warn(`Falha ao baixar ${nome} (${erro.message}). A legenda pode usar Segoe UI ou Arial Black.`);
      break;
    }
  }
}

if (!process.argv.includes('--somente-copiar')) {
  if (!process.argv.includes('--no-fonts')) await baixarFontes();
  await verificarAmbiente(destino);
}
