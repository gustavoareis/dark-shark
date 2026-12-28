// Utilidades dos testes: pastas temporárias de canais/lotes e atalhos para rodar as ferramentas.
import { after } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const LOTE = path.join(REPO, 'skills/canal-producao/tools/lote.mjs');
export const YOUTUBE = path.join(REPO, 'skills/canal-publicacao/tools/youtube.mjs');
export const APP = path.join(REPO, 'skills/canal-painel/tools/app.mjs');
export const temFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

export const lerJSON = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
export const gravarJSON = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 1) + '\n'); };

const temporarias = new Set();
export function pastaTemporaria() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'dark-shark-'));
  temporarias.add(pasta);
  return pasta;
}

after(() => {
  for (const pasta of temporarias) fs.rmSync(pasta, { recursive: true, force: true, maxRetries: 3 });
});

// <tmp>/canais/<canal>/{canal.md, lotes/<lote>/serie.json, <id>-<slug>/work/script.txt}
export function criarCanal({ canal = 'teste', perfil = '', lote = '2027-01-01', videos = [] } = {}) {
  const raiz = pastaTemporaria();
  const pc = path.join(raiz, 'canais', canal), ld = path.join(pc, 'lotes', lote);
  fs.mkdirSync(ld, { recursive: true });
  fs.writeFileSync(path.join(pc, 'canal.md'), `# Canal de teste\n${perfil}`);
  for (const v of videos) {
    fs.mkdirSync(path.join(ld, `${v.id}-${v.slug}`, 'work'), { recursive: true });
    fs.writeFileSync(path.join(ld, `${v.id}-${v.slug}`, 'work', 'script.txt'), v.roteiro ?? 'Você sabia que os polvos sonham?\n');
  }
  gravarJSON(path.join(ld, 'serie.json'), { canal: 'Canal de teste', videos: videos.map(({ roteiro, ...v }) => ({ skill: 'video-low-poly', ...v })) });
  return { raiz, canais: path.join(raiz, 'canais'), canal: pc, lote: ld, serie: path.join(ld, 'serie.json'), video: (v) => path.join(ld, `${v}`) };
}

export function rodar(script, args, { env = {}, cwd } = {}) {
  const r = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', cwd, timeout: 30000, env: { ...process.env, DARK_SHARK_SEM_ENVIO: '', ...env } });
  return { status: r.status, saida: (r.stdout || '') + (r.stderr || '') };
}
export const lote = (args, o) => rodar(LOTE, args, o);
export const videosDe = (serie) => Object.fromEntries(lerJSON(serie).videos.map((v) => [v.id, v]));
