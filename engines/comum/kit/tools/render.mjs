// node tools/render.mjs <outDir> "<list or a-b>"   (RESUME=1 skips existing frames; GL=swiftshader forces CPU WebGL)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))); // project root
const [outDir = 'frames', spec = '0'] = process.argv.slice(2);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/web/index.html';
  const file = path.join(root, p.startsWith('/node_modules') ? p : (p.startsWith('/web') ? p : '/web' + p));
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' }); res.end(data);
  });
}).listen(0);
const port = server.address().port;

function parse(s) {
  const out = [];
  for (const part of s.split(',')) { const [a, b] = part.split('-').map(Number); if (b === undefined) out.push(a); else for (let i = a; i <= b; i++) out.push(i); }
  return out;
}
const frames = parse(spec);
// RENDER_OPTS='{"legenda":false,"overlays":false,"cam":{"pos":[x,y,z],"tgt":[x,y,z],"fov":35}}' gera frames limpos para capa
const ROPTS = process.env.RENDER_OPTS ? JSON.parse(process.env.RENDER_OPTS) : {};
fs.mkdirSync(path.join(root, outDir), { recursive: true });

const GPU = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] : process.platform === 'darwin' ? ['--use-angle=metal', '--ignore-gpu-blocklist'] : ['--use-angle=gl', '--ignore-gpu-blocklist'];
const CPU = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
let browser = await chromium.launch({ args: process.env.GL === 'swiftshader' ? CPU : GPU });
{ // fall back to CPU WebGL when the GPU path has no WebGL2
  const p = await browser.newPage(); const ok = await p.evaluate(() => !!document.createElement('canvas').getContext('webgl2')); await p.close();
  if (!ok) { await browser.close(); browser = await chromium.launch({ args: CPU }); console.log('GPU WebGL unavailable: using SwiftShader (3-10 s/frame)'); }
}
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`http://localhost:${port}/web/index.html`);
await page.waitForFunction(() => window.ready === true, null, { timeout: 120000 });
const t0 = Date.now(); let n = 0;
for (const f of frames) {
  const file = path.join(root, outDir, `f${String(f).padStart(4, '0')}.jpg`);
  if (process.env.RESUME && fs.existsSync(file)) continue;
  const url = await page.evaluate(([f, o]) => window.renderFrame(f, o), [f, ROPTS]);
  fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
  n++;
  if (n % 30 === 0) console.log(`frame ${f} (${n}/${frames.length}) ${((Date.now() - t0) / n / 1000).toFixed(2)} s/frame`);
}
console.log(`done ${n} frames in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
await browser.close(); server.close();
