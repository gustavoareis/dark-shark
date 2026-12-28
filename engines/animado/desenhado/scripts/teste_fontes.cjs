// Abre o Chromium do Playwright e confere se alguma fonte de mão da lista tem á ã ç é ô (sai com erro se nenhuma tiver).
//   node scripts/teste_fontes.cjs     (NODE_PATH = ~/.video-skills/desenhado/node_modules)
const path = require('path');
const os = require('os');
let pw;
try { pw = require('playwright'); } catch { pw = require(path.join(process.env.ANIMATE_NODE_MODULES || path.join(os.homedir(), '.video-skills', 'desenhado', 'node_modules'), 'playwright')); }
(async () => {
  // sem o Chromium do Playwright (CDN bloqueado), usa o Chrome ou o Edge do computador
  const abrir = async () => {
    if (process.env.PLAYWRIGHT_CHROME) return pw.chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME });
    try { return await pw.chromium.launch(); } catch (e) {
      for (const channel of ['chrome', 'msedge']) { try { const b = await pw.chromium.launch({ channel }); console.log(`(usando o ${channel} do computador)`); return b; } catch {} }
      throw e;
    }
  };
  const b = await abrir(); const p = await b.newPage();
  const r = await p.evaluate(() => {
    const fonts = ['Ink Free', 'Segoe Print', 'Bradley Hand', 'Chalkboard SE', 'Comic Sans MS', 'Comic Neue', 'Marker Felt', 'Arial Black', 'Helvetica Neue', 'Arial'];
    const chars = 'áàâãéêíóôõúçÁÂÃÉÊÍÓÔÕÚÇ', c = document.createElement('canvas').getContext('2d');
    const w = (f, fb, s) => { c.font = `60px ${f ? `"${f}", ` : ''}${fb}`; return c.measureText(s).width; };
    const out = {};
    for (const f of fonts) {
      const inst = w(f, 'monospace', 'mmmwwwiii') === w(f, 'serif', 'mmmwwwiii') && w(f, 'monospace', 'mmmwwwiii') !== w('', 'monospace', 'mmmwwwiii');
      if (!inst) continue;
      const falta = [...chars].filter((ch) => Math.abs(w(f, 'monospace', ch) - w(f, 'serif', ch)) > 0.01);
      out[f] = falta.length ? 'faltam ' + falta.join('') : 'ok';
    }
    return out;
  });
  await b.close();
  const boas = Object.entries(r).filter(([, v]) => v === 'ok').map(([k]) => k);
  console.log('fontes instaladas:', JSON.stringify(r));
  console.log(boas.length ? `acentos ok em: ${boas.join(', ')}` : 'NENHUMA fonte de mão com acento: instale a Comic Neue (fonts.google.com/specimen/Comic+Neue)');
  process.exit(boas.length ? 0 : 1);
})().catch((e) => { console.error('Chromium não abriu:', e.message); process.exit(1); });
