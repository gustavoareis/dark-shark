// Cota da YouTube Data API: 10.000 unidades por dia por PROJETO do Google Cloud (a chave da pesquisa e o cliente
// OAuth do envio somam juntos quando são do mesmo projeto, como o docs/primeiro-uso.md manda). Zera à meia-noite
// do Pacífico. É grátis, mas não dá para pagar por mais: mais cota só pedindo ao Google (formulário da auditoria).
//
// O Google não informa quanto já foi gasto, então cada ferramenta anota aqui o que gastou (estimativa):
//   yt.mjs (pesquisa) e youtube.mjs (envio, capa, playlist, comentário). A YouTube Analytics API tem cota própria
//   e não entra na conta.
// Arquivo: DARK_SHARK_COTA, senão <pastaDosCanais>/.painel/cota.json (a pasta dos canais é a de cima do canal).
import { lerJSON, gravarJSON } from '../../core/arquivos.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export const COTA_DIARIA = 10000;
// custo de cada chamada da YouTube Data API v3 (tabela oficial de cotas); o que não está aqui custa 1
export const CUSTO = { search: 100, 'videos.insert': 1600, 'thumbnails.set': 50, 'playlistItems.insert': 50, 'commentThreads.insert': 50, 'videos.update': 50 };
export const CUSTO_ENVIO = CUSTO['videos.insert'] + CUSTO['thumbnails.set']; // um vídeo com capa
export const custoDe = (op) => CUSTO[op] ?? 1;

const dataPacifico = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' });
export const diaPacifico = (t = new Date()) => dataPacifico.format(t);
// quando a cota volta: a próxima meia-noite do Pacífico (ISO, UTC)
export function zeraEm(agora = new Date()) {
  const ofs = (Date.parse(agora.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })) - Date.parse(agora.toLocaleString('en-US', { timeZone: 'UTC' }))) / 6e4;
  const [y, m, d] = diaPacifico(agora).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1) - ofs * 6e4).toISOString();
}

export function arquivoCota({ canal } = {}) {
  if (process.env.DARK_SHARK_COTA) return path.resolve(process.env.DARK_SHARK_COTA);
  const raiz = canal ? path.dirname(path.resolve(canal)) : path.join(os.homedir(), 'canais');
  return path.join(raiz, '.painel', 'cota.json');
}

export function lerCota(arquivo = arquivoCota()) {
  const hoje = diaPacifico();
  let c = lerJSON(arquivo, null);
  if (!c || c.dia !== hoje) c = { dia: hoje, unidades: 0, porTipo: {} };
  return { ...c, limite: COTA_DIARIA, zeraEm: zeraEm() };
}

// soma o gasto de uma chamada; nunca derruba quem chamou (a conta é só uma estimativa)
export function registrarCota(op, { canal, arquivo, unidades } = {}) {
  try {
    const f = arquivo || arquivoCota({ canal }), u = unidades ?? custoDe(op);
    const c = lerCota(f);
    c.unidades += u; c.porTipo[op] = (c.porTipo[op] || 0) + u;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    gravarJSON(f, { dia: c.dia, unidades: c.unidades, porTipo: c.porTipo }, 1);
  } catch {}
}
