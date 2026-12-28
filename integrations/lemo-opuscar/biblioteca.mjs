import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

export const catalogo = JSON.parse(fs.readFileSync(new URL('./catalogo.json', import.meta.url), 'utf8'));
const porId = new Map(catalogo.map((e) => [e.id, e]));
const executar = promisify(execFile);
const setup = fileURLToPath(new URL('./setup.sh', import.meta.url));
const imagensExternas = new Set(['text-flash-cuts', 'comic-history', 'manga-panels']);

export function estilo(id) {
  const item = porId.get(id);
  if (!item) throw Object.assign(new Error('Estilo desconhecido.'), { status: 400 });
  return item;
}

// Prefere o tema do vídeo ao nicho geral do canal. A escolha é reproduzível e funciona sem rede.
const regras = [
  ['map-explainer', /geografia|fronteira|mapa|paises|territorio|continente/],
  ['pixel-rpg', /videogame|video game|games?|jogos?|rpg|pixel/],
  ['dataviz', /economia|financ|dinheiro|bolsa|investi|estatistica|mercado|dados/],
  ['hologram-hud', /tecnologia|inteligencia artificial|\bia\b|futur|robot|computador/],
  ['ascii-crt', /programa[cç]ao|codigo|terminal|software/],
  ['newsreel', /historia|guerra|imperio|arqueolog|antiguidade/],
  ['watercolor', /natureza|oceano|marinh|animal|floresta|jardim/],
  ['microscope', /microsc|celula|microbio|bacteria/],
  ['telestrator', /esporte|futebol|basquete/],
  ['blueprint', /engenharia|construcao|arquitetura|maquina/],
  ['cel-anime-80s', /anime|motivacao|superacao|aventura/],
  ['crayon-book', /infantil|crianca|fabula/],
  ['whiteboard', /como funciona|ciencia|fisica|matematica|universo|planeta/],
];
export function escolherEstilo(...temas) {
  for (const tema of temas) {
    const texto = String(tema || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    const regra = regras.find(([, re]) => re.test(texto));
    if (regra) return regra[0];
  }
  return 'whiteboard';
}

export function biblioteca(raiz = process.env.LEMO_OPUSCAR_HOME || path.join(os.homedir(), 'lemo-opuscar')) {
  const lib = path.resolve(raiz);
  const existe = (...partes) => fs.existsSync(path.join(lib, ...partes));
  const instalada = () => existe('core', 'render') && existe('AGENTS.md');
  const dependencias = () => existe('node_modules', '.lemo-ok') && existe('.venv', '.lemo-core');
  const poster = (id) => path.join(lib, 'styles', estilo(id).id, 'poster.jpg');
  const baixado = (id) => existe('styles', id, 'STYLE.md') && existe('styles', id, 'demo', 'build.sh');

  function listar() {
    return {
      instalada: instalada(), dependencias: dependencias(),
      estilos: catalogo.map((e) => ({
        ...e, baixado: baixado(e.id), previa: fs.existsSync(poster(e.id)), requerImagens: imagensExternas.has(e.id),
      })),
    };
  }

  // Uma alteração de sparse-checkout por vez, mesmo com vários vídeos em produção.
  let fila = Promise.resolve();
  const pendentes = new Map();
  function enfileirar(chave, acao) {
    if (pendentes.has(chave)) return pendentes.get(chave);
    const p = fila.then(acao).finally(() => pendentes.delete(chave));
    pendentes.set(chave, p);
    fila = p.catch(() => {});
    return p;
  }

  async function instalar(...args) {
    const bash = process.platform === 'win32'
      ? [process.env.ProgramFiles, process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs')]
        .filter(Boolean).map((p) => path.join(p, 'Git/bin/bash.exe')).find((f) => fs.existsSync(f))
      : 'sh';
    if (!bash) throw new Error('Instale o Git para Windows com Git Bash.');
    try {
      await executar(bash, [setup, ...args], {
        env: { ...process.env, LEMO_OPUSCAR_HOME: lib, GIT_TERMINAL_PROMPT: '0' },
        windowsHide: true, timeout: 600000, maxBuffer: 8 * 1024 * 1024,
      });
    } catch (e) {
      const detalhe = (e.stderr || e.stdout || e.message).trim().split('\n').at(-1);
      throw Object.assign(new Error(`Falha ao preparar a Lemo-Opuscar. ${detalhe}`), { status: 503 });
    }
  }

  function previas() {
    return enfileirar('previas', async () => {
      if (!catalogo.every((e) => fs.existsSync(poster(e.id)))) await instalar('previas');
      const dados = listar();
      if (!dados.estilos.some((e) => e.previa)) throw new Error('Nenhuma prévia encontrada. Verifique a biblioteca.');
      return dados;
    });
  }

  function preparar(id) {
    estilo(id);
    return enfileirar(id, async () => {
      if (!instalada() || !dependencias()) await instalar('deps');
      if (!baixado(id)) await instalar('demo', id);
      if (!baixado(id) || !dependencias()) throw new Error(`A instalação de ${id} está incompleta.`);
      return { id, baixado: true };
    });
  }

  function ambiente() {
    const env = { LEMO_OPUSCAR_HOME: lib };
    if (!process.env.PLAYWRIGHT_CHROME && existe('.chrome-path')) {
      const chrome = fs.readFileSync(path.join(lib, '.chrome-path'), 'utf8').trim();
      if (fs.existsSync(chrome)) env.PLAYWRIGHT_CHROME = chrome;
    }
    return env;
  }
  return { lib, listar, poster, preparar, previas, ambiente };
}
