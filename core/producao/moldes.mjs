// Moldes de gancho: o "tipo" da 1ª frase falada. Medir por molde (e não por frase) permite somar vídeos diferentes
// e descobrir que tipo de abertura segura o público no canal. Usado pelo lote.mjs (grava no histórico), pelo
// youtube.mjs metricas e pelo semana.mjs da skill canal-painel.
//
// No serie.json, cada vídeo pode ter "molde": "<id>" (quem escreve o roteiro escolhe). Sem ele, o molde é
// adivinhado pela frase (moldeDaFrase) e fica marcado como automático no histórico.

export const MOLDES = {
  'pergunta':    { nome: 'Pergunta',              ex: 'Por que o céu de Marte fica azul no pôr do sol?' },
  'numero':      { nome: 'Número exato',          ex: 'Esse cara ficou 29 anos escondido na selva.' },
  'e-se':        { nome: 'E se…',                 ex: 'E se a Lua sumisse amanhã?' },
  'erro-comum':  { nome: 'A maioria erra',        ex: 'Se você lava o arroz assim, está fazendo errado.' },
  'segredo':     { nome: 'Ninguém te conta',      ex: 'Ninguém te conta o que tem embaixo do Louvre.' },
  'contraste':   { nome: 'Parece X, mas é Y',     ex: 'Parece uma pedra, mas está vivo.' },
  'historia':    { nome: 'História real',         ex: 'Em mil novecentos e vinte e cinco, um homem vendeu a Torre Eiffel.' },
  'afirmacao':   { nome: 'Fato absurdo',          ex: 'Os polvos sonham enquanto dormem.' },
};

const sem = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const NUM = /\b(\d+|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|catorze|quatorze|quinze|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|duzentos|trezentos|mil|milhao|milhoes|bilhao|bilhoes|por cento)\b/;

// adivinha o molde pela 1ª frase; a ordem importa (o mais específico primeiro)
export function moldeDaFrase(frase) {
  const f = sem(frase).trim();
  if (!f) return null;
  if (/^e se\b/.test(f)) return 'e-se';
  if (/\?/.test(f)) return 'pergunta';
  if (/\b(ninguem|segredo|proibid|nao querem que|nao te contam|pouca gente sabe)/.test(f)) return 'segredo';
  if (/\b(a maioria|todo mundo|quase todo mundo|voce (esta|ta) fazendo|errado|erro)\b/.test(f)) return 'erro-comum';
  if (/^(em (\d{3,4}|mil)|certa vez|um (homem|garoto|menino|soldado|rei)|uma (mulher|menina|garota|rainha))\b/.test(f)) return 'historia';
  if (/\b(parece|mas na verdade|na verdade)\b/.test(f)) return 'contraste';
  if (NUM.test(f)) return 'numero';
  return 'afirmacao';
}

export const nomeMolde = (id) => MOLDES[id]?.nome || id || '—';

// 1ª frase de um texto corrido
export function primeiraFrase(t) {
  t = String(t || '').replace(/\s+/g, ' ').trim();
  return (/^(.{10,160}?[.!?…])(\s|$)/.exec(t)?.[1] || t.slice(0, 140)).trim();
}
