// node tools/charsheet.mjs stills/chars.png  - renders web/charsheet.html (edit its list to test new outfits/poses)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright';
const root = process.cwd();
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(d); }); }).listen(0);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 2400, height: 1100 } });
p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto(`http://localhost:${srv.address().port}/web/charsheet.html`); await p.waitForFunction(() => window.done, null, { timeout: 20000 });
await p.screenshot({ path: process.argv[2] || 'stills/chars.png' }); await b.close(); srv.close();
