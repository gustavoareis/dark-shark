// A versão do Animate aqui inclui as adaptações de legenda, marca e render do Dark Shark.
// Extração local em clones completos. Clones rasos e instalações por ZIP usam o mesmo commit no GitHub.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const versao = '4f8f2220b9cd68ecd47a90729bb6c186c484edb5';
const raiz = fileURLToPath(new URL('../', import.meta.url));
const origem = 'https://github.com/gustavoareis/dark-shark.git';
const pacotes = {
  animate: { base: 'desenhado', arquivos: ['animate', 'herois'], entrada: 'animate/tools/build.mjs' },
  exemplos: { base: 'desenhado', arquivos: ['exemplos'], entrada: 'exemplos/voce-nao-precisa-aparecer/storyboard.png' },
  mascote: { base: 'avatarzinho/exemplo', arquivos: ['mascote_exemplo.tar'], entrada: 'mascote_exemplo.tar' },
};

export function recurso(nome) {
  if (!Object.hasOwn(pacotes, nome)) throw new Error('Escolha animate, exemplos ou mascote.');
  const pacote = pacotes[nome];
  const cache = path.resolve(process.env.DARK_SHARK_CACHE || path.join(os.homedir(), '.video-skills', 'recursos'), versao);
  const pasta = path.join(cache, nome);
  const entrada = path.join(pasta, pacote.entrada);
  if (!fs.existsSync(entrada)) {
    fs.mkdirSync(cache, { recursive: true });
    const tmp = fs.mkdtempSync(path.join(cache, 'extrair-'));
    try {
      let repo = raiz;
      if (spawnSync('git', ['cat-file', '-e', versao], { cwd: raiz, stdio: 'ignore' }).status !== 0) {
        repo = path.join(tmp, 'origem.git');
        execFileSync('git', ['init', '--quiet', '--bare', repo]);
        execFileSync('git', ['fetch', '--quiet', '--depth=1', origem, versao],
          { cwd: repo, timeout: 180000 });
      }
      const tar = path.join(tmp, 'pacote.tar');
      const conteudo = path.join(tmp, 'conteudo');
      fs.mkdirSync(conteudo);
      execFileSync('git', ['archive', '--format=tar', '-o', tar,
        `${versao}:skills/video-animado/${pacote.base}`, ...pacote.arquivos], { cwd: repo, timeout: 180000 });
      execFileSync('tar', ['-xf', tar, '-C', conteudo]);
      if (!fs.existsSync(path.join(conteudo, pacote.entrada))) throw new Error('Recurso incompleto.');
      try { fs.renameSync(conteudo, pasta); }
      catch (erro) { if (!fs.existsSync(entrada)) throw erro; } // outro processo terminou antes
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
    }
  }
  return path.join(pasta, pacote.arquivos[0]);
}
