// Render do modo 3D (Chrome sem janela + Three.js).
// Uso:
//   node render.mjs <pasta-do-video> previa 0.5 4 12.5      -> <pasta>/previa/t_XX.jpg
//   node render.mjs <pasta-do-video> video [reels]    -> <pasta>/frames/<variante>_video.mp4 (sem som)
// Opcoes (antes do modo): --cenario rua  --plano holograma  --semtexto  --saida nome_prefixo
// Se o WebGL perder o contexto ("Context Lost", quadro preto), a pagina e reaberta e o quadro refeito sozinho.
// Adaptado de lowpoly-reel (c) 2026 Stochos, licenca MIT.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
function findIn(dir, names) {
  if (!fs.existsSync(dir)) return null;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { const f = findIn(p, names); if (f) return f; }
    else if (names.includes(e.name)) return p;
  }
  return null;
}
const CHROME = [process.env.CHROME_PATH, findIn(path.join(ROOT, 'chs'), ['chrome-headless-shell.exe', 'chrome-headless-shell']),
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
  .find(p => p && fs.existsSync(p));
if (!CHROME) throw new Error('Chrome nao encontrado: rode o preparar ou defina CHROME_PATH');
// placa de video: Mac = Metal (o d3d11 do original perde o contexto no Mac), Windows = D3D11, Linux = SwiftShader
const GL = process.env.GL_ARGS || (process.platform === 'darwin' ? '--use-angle=metal --enable-gpu --ignore-gpu-blocklist'
  : process.platform === 'win32' ? '--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --enable-unsafe-swiftshader'
  : '--use-angle=swiftshader --enable-unsafe-swiftshader');
const FPS = 30;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };

// argumentos
const argv = process.argv.slice(2);
const opts = {};
while (argv[0]?.startsWith('--')) { const k = argv.shift().slice(2); opts[k] = (argv[0] && !argv[0].startsWith('--') && !['previa', 'video'].includes(argv[0]) && k !== 'semtexto') ? argv.shift() : '1'; }
const PROJ = path.resolve(argv.shift() || '.');
const [mode, ...rest] = argv;
if (!fs.existsSync(PROJ) || !['previa', 'video'].includes(mode)) {
  console.log('uso: node render.mjs [--cenario x] [--plano x] <pasta-do-video> previa|video ...'); process.exit(2);
}

const server = http.createServer((req, res) => {
  let url = decodeURIComponent(req.url.split('?')[0]);
  let base = ROOT;
  if (url.startsWith('/projeto/')) { base = PROJ; url = url.slice('/projeto'.length); }
  const p = path.join(base, url);
  if (!p.startsWith(base) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;

const variant = mode === 'video' ? (rest[0] || 'reels') : 'reels';
const qs = new URLSearchParams({ variant });
for (const k of ['cenario', 'plano', 'semtexto']) if (opts[k]) qs.set(k, opts[k]);

let browser, page, perdeu = false;
async function abrir() {
  if (browser) { try { await browser.close(); } catch (e) { /* ja fechado */ } }
  for (let attempt = 1; ; attempt++) {
    try {
      browser = await puppeteer.launch({
        executablePath: CHROME, headless: true, userDataDir: path.join(os.tmpdir(), `pptr-3d-${process.pid}-${Date.now()}`),
        args: GL.split(' ').filter(Boolean),
      });
      break;
    } catch (e) {
      if (attempt >= 5) throw e;
      console.log(`Chrome nao abriu (tentativa ${attempt}), tentando de novo`);
      await new Promise(r => setTimeout(r, 2000));
    }
  }
  page = await browser.newPage();
  perdeu = false;
  page.on('console', m => {
    const t = m.text();
    if (/context lost/i.test(t)) { perdeu = true; console.log('[aviso] Context Lost'); }
    else if (!/GL Driver Message|GPU stall|Failed to load resource/.test(t)) console.log('[pagina]', t);
  });
  page.on('pageerror', e => console.log('[erro na pagina]', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/scene.html?${qs}`);
  await page.waitForFunction('window.ready === true', { timeout: 90000 });
}
// renderiza um quadro; se vier preto ou com contexto perdido, reabre e refaz (ate 4 vezes)
async function quadro(t, q) {
  for (let k = 0; k < 5; k++) {
    if (k > 0) { console.log(`refazendo quadro ${t.toFixed(2)} s (tentativa ${k + 1})`); await abrir(); }
    try {
      const b64 = await page.evaluate((t, q) => window.renderAt(t, q), t, q);
      const br = await page.evaluate('window.brilho()');
      if (!perdeu && br > 4) return { b64, br };
    } catch (e) { console.log('[erro]', e.message); }
  }
  throw new Error('Context Lost repetido: feche outros programas pesados e rode de novo');
}

await abrir();
const prefixo = opts.saida || 't';
if (mode === 'previa') {
  const dir = path.join(PROJ, 'previa'); fs.mkdirSync(dir, { recursive: true });
  let tempos = rest.map(Number).filter(x => !Number.isNaN(x));
  if (!tempos.length) { // automatico: meio de cada plano + cartao final
    const usados = await page.evaluate('window.PLANOS_USADOS');
    const dur = await page.evaluate('window.DURATION');
    tempos = usados.map(([a, b]) => Math.min(dur - 0.05, (a + Math.min(b, dur)) / 2)).filter(x => x >= 0);
    tempos.push(Math.max(0, dur - 0.3));
    console.log('planos:', usados.map(u => `${u[0]}-${u[1]} ${u[2]}`).join(' | '));
  }
  for (const t of tempos) {
    const { b64, br } = await quadro(t, 0.9);
    const f = path.join(dir, `${prefixo}_${t.toFixed(2)}.jpg`);
    fs.writeFileSync(f, Buffer.from(b64, 'base64'));
    console.log('ok', f, 'brilho', br.toFixed(0));
  }
} else {
  fs.mkdirSync(path.join(PROJ, 'frames'), { recursive: true });
  const dur = await page.evaluate('window.DURATION');
  const n = Math.round(dur * FPS);
  const outFile = path.join(PROJ, 'frames', `${variant}_video.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', outFile], { stdio: ['pipe', 'ignore', 'inherit'] });
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    const { b64 } = await quadro(i / FPS, 0.95);
    if (!ff.stdin.write(Buffer.from(b64, 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 60 === 0) {
      const s = (Date.now() - t0) / 1000, falta = i ? s / i * (n - i) : 0;
      console.log(`quadro ${i}/${n}  ${s.toFixed(0)} s  (faltam ~${Math.ceil(falta / 60)} min)`);
    }
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  console.log(`ok ${outFile}  (${((Date.now() - t0) / 1000).toFixed(0)} s de render para ${dur.toFixed(1)} s de video)`);
}
await browser.close();
server.close();
