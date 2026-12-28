// =====================================================================
//  herois/logos.js: logos de verdade (Simple Icons, CC0) como figurinhas de papel. O build.mjs inclui este arquivo sozinho
//  quando a cena chama logo('...'), baixa os SVGs (cache em ~/.video-skills/logos), põe em assets/logo_*.svg e injeta LOGOS.
//
//  logo(nome, x, y, tam, o)   desenha o logo centrado em (x, y), tam = lado da figurinha em px (padrão 220)
//  nome: 'instagram', 'tiktok', 'youtube', 'whatsapp', 'claude', 'google', 'googlegemini', 'facebook', 'telegram', ...
//        (o slug da Simple Icons; apelidos: 'gemini', 'zap', 'yt', 'insta', 'ig' ...)
//  o: em     tempo em que entra (padrão E0 + 0,1): pulinho de papel
//     rot    inclinação (padrão: uma pequena, diferente por logo)
//     estilo 'cor' (o logo na cor da marca sobre papel branco, padrão) | 'app' (ícone de app: fundo na cor, símbolo branco)
//     nome   true = escreve o nome da marca embaixo
//  O logo do PRÓPRIO usuário: logo('arquivo:~/Documents/Mascote/marca/logo.png', x, y, tam) (PNG sem fundo: scripts/marca.py).
//  Marca que não existe na Simple Icons (ChatGPT/OpenAI, Canva, CapCut, LinkedIn...): plano B = o nome escrito numa
//  etiqueta de papel. Nunca desenhe logo à mão. Retorna [x, y] (o centro, para o avatar apontar: aponta: logo(...)).
// =====================================================================
const LOGO_APELIDO = { gemini: 'googlegemini', zap: 'whatsapp', wpp: 'whatsapp', yt: 'youtube', insta: 'instagram', ig: 'instagram', tt: 'tiktok', fb: 'facebook', gpt: 'chatgpt', 'chat gpt': 'chatgpt' };
const LOGO_INSTA = ['#FEDA75', '#FA7E1E', '#D62976', '#962FBF', '#4F5BD5'];
function logoInfo(nome) {
  if (/^arquivo:/i.test(nome)) return (typeof LOGOS !== 'undefined' && LOGOS[nome]) || { t: String(nome).replace(/^.*[\\/]/, '').replace(/\.[a-z]+$/i, ''), falta: true };
  const k = String(nome).toLowerCase().replace(/\s+/g, ''), s = LOGO_APELIDO[k] || LOGO_APELIDO[String(nome).toLowerCase()] || k;
  return (typeof LOGOS !== 'undefined' && LOGOS[s]) || { t: String(nome), falta: true };
}
function logoImg(a) { return typeof ASSETS !== 'undefined' && ASSETS[a] && ASSETS[a].complete ? ASSETS[a] : null; }
function logo(nome, x, y, tam = 220, o = {}) {
  const L = logoInfo(nome), t0 = o.em ?? (E0 + 0.1), k = popS(t0);
  if (k <= 0) return [x, y];
  const seed = [...String(nome)].reduce((a, c) => a + c.charCodeAt(0), 0);
  const rot = (o.rot ?? ((seed % 7) - 3) * 0.018) + Math.sin(TT * TAU * 0.4 + seed) * 0.012;
  const img = L.falta ? null : logoImg(o.estilo === 'app' || L.app ? L.branco : L.arq);
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k);
  if (!img) {   // plano B: o nome numa etiqueta de papel
    const sz = Math.max(46, tam * 0.3);
    if (typeof tag === 'function') tag(L.t, 0, 0, sz, { rot: 0, tape: true });
    else { ctx.font = `700 ${sz}px ${typeof HAND !== 'undefined' ? HAND : 'sans-serif'}`; const w = ctx.measureText(L.t).width + sz; ctx.fillStyle = '#fffdf7'; ctx.shadowColor = 'rgba(40,25,10,0.3)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 8; ctx.beginPath(); ctx.roundRect(-w / 2, -sz * 0.8, w, sz * 1.6, 10); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.fillStyle = '#2b2622'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(L.t, 0, 0); }
    ctx.restore(); return [x, y];
  }
  const h = tam / 2, r = tam * 0.24, app = o.estilo === 'app' || L.app;
  // figurinha: papel branco com sombra suave (borda de recorte)
  ctx.save(); ctx.shadowColor = 'rgba(40,25,10,0.32)'; ctx.shadowBlur = tam * 0.09; ctx.shadowOffsetX = tam * 0.025; ctx.shadowOffsetY = tam * 0.05;
  // o logo do usuário: o papel acompanha o formato (logo largo = papel largo, até 2,2x), sem esticar a imagem
  const iw = L.marca ? img.naturalWidth || img.width || 1 : 1, ih = L.marca ? img.naturalHeight || img.height || 1 : 1;
  const pw = L.marca ? tam * clamp(iw / ih, 1, 2.2) : tam, ph = tam;
  ctx.fillStyle = '#fffdf7'; ctx.beginPath(); ctx.roundRect(-pw / 2, -ph / 2, pw, ph, r); ctx.fill(); ctx.restore();
  if (L.marca) { const e = Math.min(pw * 0.84 / iw, ph * 0.74 / ih); ctx.drawImage(img, -iw * e / 2, -ih * e / 2, iw * e, ih * e); } else if (app) {   // ícone de app: fundo na cor da marca (Instagram com o degradê dele), símbolo branco
    const m = tam * 0.07, g = L.slug === 'instagram' ? (() => { const gr = ctx.createLinearGradient(-h, h, h, -h); LOGO_INSTA.forEach((c, i) => gr.addColorStop(i / 4, c)); return gr; })() : '#' + L.hex;
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-h + m, -h + m, tam - 2 * m, tam - 2 * m, r * 0.8); ctx.fill();
    const q = tam * 0.5; ctx.drawImage(img, -q / 2, -q / 2, q, q);
  } else { const q = tam * 0.66; ctx.drawImage(img, -q / 2, -q / 2, q, q); }
  if (o.nome) { const sz = Math.max(30, tam * 0.16); ctx.font = `700 ${sz}px ${typeof HAND !== 'undefined' ? HAND : 'sans-serif'}`; ctx.fillStyle = typeof PAL !== 'undefined' ? PAL.ink : '#2b2622'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(L.t, 0, h + sz * 0.35); }
  ctx.restore();
  return [x, y];
}
