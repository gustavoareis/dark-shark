import fs from 'node:fs';

export function ler(arquivo) {
  try { return fs.readFileSync(arquivo, 'utf8'); }
  catch { return ''; }
}

export function lerJSON(arquivo, padrao) {
  try { return JSON.parse(fs.readFileSync(arquivo, 'utf8')); }
  catch { return padrao; }
}

// No Windows, outro processo pode manter o destino aberto por alguns milissegundos.
// Em caso de bloqueio persistente, mantém o original e devolve o erro ao chamador.
function substituir(tmp, destino) {
  for (let tentativa = 0; ; tentativa++) {
    try {
      fs.renameSync(tmp, destino);
      return;
    } catch (erro) {
      if (!['EPERM', 'EACCES', 'EBUSY'].includes(erro.code) || tentativa >= 4) throw erro;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10 * 2 ** tentativa);
    }
  }
}

// Escreve ao lado do destino para que a troca seja atômica, inclusive entre processos.
export function gravarAtomico(arquivo, texto) {
  const tmp = `${arquivo}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, texto);
    substituir(tmp, arquivo);
  } catch (erro) {
    fs.rmSync(tmp, { force: true, maxRetries: 3 });
    throw erro;
  }
}

export function gravarJSON(arquivo, dados, espacos = 2) {
  gravarAtomico(arquivo, JSON.stringify(dados, null, espacos) + '\n');
}
