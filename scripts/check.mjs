// Mesma checagem de sintaxe no Windows, macOS, Linux e GitHub Actions.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

function* modulos(pasta) {
  for (const item of fs.readdirSync(pasta, { withFileTypes: true })) {
    if (item.name === 'node_modules' || item.name.startsWith('.')) continue;
    const arquivo = path.join(pasta, item.name);
    if (item.isDirectory()) yield* modulos(arquivo);
    else if (/\.[cm]js$/.test(item.name) || (pasta === path.join('app', 'frontend') && item.name.endsWith('.js'))) yield arquivo;
  }
}

// Os demais .js de animação incluem trechos que só formam um programa depois da montagem.
const pastas = ['app', 'core', 'engines', 'integrations', 'skills', 'scripts', 'tests'];
const arquivos = pastas.flatMap((pasta) => [...modulos(pasta)]);
for (const arquivo of arquivos) {
  execFileSync(process.execPath, ['--check', arquivo], { stdio: 'inherit' });
}
console.log(`Sintaxe verificada em ${arquivos.length} arquivos.`);
