// =====================================================================
//  herois/marca.js: as CORES DA MARCA do usuário no papel recortado. O build.mjs põe este arquivo
//  (logo depois do kit do estilo, antes das cenas) e injeta const MARCA do cores.json (<reel>/cores.json ou ~/Documents/Mascote/marca/cores.json).
//  Sem MARCA: nada muda (só cria PAL.destaque e PAL.festa com as cores de sempre).
//  Com MARCA: troca as cores de parede/etiqueta/confete do PAL por tons derivados da principal, da secundária e da clara,
//  com papel levemente tingido e texto sempre com contraste. Pele, madeira e os logos (cores oficiais) não mudam.
//  Nas cenas: PAL.destaque (a palavra de destaque do CTA, legível no papel branco), PAL.festa (lista para confete/bandeirinhas),
//  corA(cor, alfa) (a cor com transparência, ex. raios de fundo).
// =====================================================================
function corRGB(h) { h = String(h).replace('#', ''); if (h.length === 3) h = [...h].map((c) => c + c).join(''); const n = parseInt(h.slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function corHex(r) { return '#' + r.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join(''); }
function corMix(a, b, t) { const A = corRGB(a), Bc = corRGB(b); return corHex(A.map((v, i) => v + (Bc[i] - v) * t)); }
function corA(c, a) { const [r, g, b] = corRGB(c); return `rgba(${r},${g},${b},${a})`; }
function corLum(c) { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; const [r, g, b] = corRGB(c); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); }
function corContraste(a, b) { const x = corLum(a), y = corLum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
// escurece (ou clareia) c até ter contraste mínimo com o fundo
function corLegivel(c, fundo, min = 3) { let x = c; for (let i = 0; i < 20 && corContraste(x, fundo) < min; i++) x = corMix(x, corLum(fundo) > 0.4 ? '#000000' : '#ffffff', 0.12); return x; }
if (typeof PAL !== 'undefined') {
  if (typeof MARCA !== 'undefined' && MARCA && MARCA.principal) {
    const P = MARCA.principal, S = MARCA.secundaria || corMix(P, '#000000', 0.75), C = MARCA.clara || corMix(P, '#ffffff', 0.9);
    const branco = '#ffffff';
    Object.assign(PAL, {
      // papel e tinta: papel com um toque da cor clara; tinta = texto da marca, se for escura o bastante
      paper: corMix('#fbf6ea', C, 0.5), cream: corMix('#f3ead6', C, 0.5),
      ink: MARCA.texto && corContraste(MARCA.texto, '#fbf6ea') >= 7 ? MARCA.texto : PAL.ink,
      // paredes claras: tons claros da principal (nunca chapados: o kit põe grão e padrão por cima)
      pinkL: corMix(P, branco, 0.72), mint: corMix(P, C, 0.6), sky: corMix(C, P, 0.18), snow: corMix(C, branco, 0.5), ice: corMix(P, branco, 0.55),
      pink: corMix(P, branco, 0.4), yellow: corMix(P, branco, 0.5),
      // paredes médias: a principal, um tom mais fundo dela e (no lugar do verde-água) a secundária com um toque da principal
      orange: P, teal: corMix(S, P, 0.1), blue: corMix(P, S, 0.18), purple: corMix(S, P, 0.35), mustard: corMix(P, S, 0.25), orangeD: corMix(P, S, 0.4),
      // paredes escuras: a secundária
      navy: corMix(S, P, 0.06), night: S, charcoal: corMix(S, branco, 0.15),
    });
    PAL.destaque = corLegivel(P, PAL.paper, 3);
    PAL.festa = [P, corMix(P, branco, 0.45), S, corMix(P, S, 0.35), C];
  } else {
    PAL.destaque = PAL.destaque || '#d4473f';
    PAL.festa = PAL.festa || [PAL.pink, PAL.yellow, PAL.teal, PAL.purple, PAL.mint];
  }
}
