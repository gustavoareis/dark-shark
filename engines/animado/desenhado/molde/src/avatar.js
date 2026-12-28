// =====================================================================
//  herois/avatar-cut-paper.js: o AVATARZINHO do usuário em papel recortado (estilo cut-paper do animate).
//  Copie para <reel>/src/avatar.js e liste em piece.json: "scenes": ["src/avatar.js", "src/scenes.js"].
//  Usa o kit do cut-paper (cut, rect, ellipsePts, capsulePts, ink, dot, PAL) e, se existir, o VOICE (boca mexe com a fala).
//
//  avatar(x, y, s, o)   busto com ombros em (x, y); s = escala (1 = cabeça de ~170 px de largura)
//  o: chave     texto único por avatar na cena (semente do papel rasgado)
//     pele      cor da pele                     (padrão PAL.skin2)
//     cabelo    'curto' | 'longo' | 'cacheado' | 'coque' | 'careca' | 'raspado' | 'franja'
//     corCabelo cor do cabelo                   (padrão castanho escuro)
//     barba     '' | 'cheia' | 'curta' | 'cavanhaque' | 'bigode'
//     corBarba  cor da barba (padrão = corCabelo)
//     oculos    true | false
//     roupa     'camiseta' | 'moletom' | 'camisa' | 'regata'
//     corRoupa  cor da roupa                    (laranja é do "spark": evite)
//     estampa   'listras' | 'bolinhas' | ''     (padrão sem)
//     humor     'smile' | 'happy' | 'wow' | 'sad' | 'focus'
//     fala      true = a boca abre e fecha nas palavras do VOICE (padrão true); ou um id de linha (só fala nela)
//     acena     true = um braço acenando (CTA)
//  Retorna o centro da cabeça [x, y] (para pôr balão de fala, seta etc.).
// =====================================================================
function avFalaAbertura(linha) {
  if (typeof VOICE === 'undefined' || !VOICE.lines) return 0;
  for (const L of VOICE.lines) {
    if (linha && linha !== true && L.id !== linha) continue;
    if (TT < L.t0 - 0.02 || TT > L.t1 + 0.02) continue;
    for (const w of L.words) {
      if (TT < w.t0 || TT > w.t1) continue;
      const vog = Math.max(1, (w.w.normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[aeiouy]+/gi) || []).length);
      const u = (TT - w.t0) / Math.max(0.05, (w.t1 - w.t0) / vog);
      return 0.35 + 0.65 * Math.abs(Math.sin(Math.PI * u));   // uma "sílaba" por vogal
    }
    return 0.12;   // entre palavras da mesma frase: quase fechada
  }
  return 0;
}
function avatar(x, y, s, o = {}) {
  const k = o.chave ?? 'av', pele = o.pele ?? PAL.skin2, cc = o.corCabelo ?? '#3a2a20', cb = o.corBarba ?? cc;
  const corR = o.corRoupa ?? PAL.teal, cab = o.cabelo ?? 'curto', hx = x, hy = y - 116 * s;
  y += Math.sin(TT * TAU * 0.7 + k.length) * 3 * s;   // respira
  const hy2 = y - 116 * s;
  const est = o.estampa === 'listras' ? pat.stripes('rgba(255,255,255,0.22)', 10 * s, 34 * s, 0) : o.estampa === 'bolinhas' ? pat.dots('rgba(255,255,255,0.28)', 6 * s, 30 * s) : undefined;
  // cabelo de trás (longo e coque ficam atrás da cabeça)
  if (cab === 'longo') cut([[x - 92 * s, hy2 - 40 * s], [x - 96 * s, y + 40 * s], [x - 40 * s, y + 20 * s], [x + 40 * s, y + 20 * s], [x + 96 * s, y + 40 * s], [x + 92 * s, hy2 - 40 * s], [x, hy2 - 100 * s]], cc, { key: k + 'hb', sb: 6 });
  if (cab === 'coque') cut(ellipsePts(x + 10 * s, hy2 - 104 * s, 40 * s, 36 * s, 0, 22), cc, { key: k + 'cq', sb: 5 });
  // braço acenando (atrás do corpo)
  if (o.acena) {
    const a = -1.25 + Math.sin(TT * TAU * 1.6) * 0.28, ex = x + 110 * s, ey = y + 70 * s, hx2 = ex + Math.cos(a) * 190 * s, hy3 = ey + Math.sin(a) * 190 * s;
    cut(capsulePts(ex, ey, hx2, hy3, 70 * s, 4), corR, { key: k + 'ab', pat: est });
    cut(ellipsePts(hx2 + Math.cos(a) * 30 * s, hy3 + Math.sin(a) * 30 * s, 36 * s, 30 * s, a, 18), pele, { key: k + 'mao' });
  }
  // tronco e roupa
  const ombro = o.roupa === 'regata' ? 70 : 125;
  cut(rect(x - ombro * s, y, ombro * 2 * s, 330 * s, 80 * s), corR, { key: k + 'tr', pat: est });
  if (o.roupa === 'regata') { cut(capsulePts(x - 110 * s, y + 60 * s, x - 100 * s, y + 300 * s, 70 * s), pele, { key: k + 'bl', sb: 4 }); cut(capsulePts(x + 110 * s, y + 60 * s, x + 100 * s, y + 300 * s, 70 * s), pele, { key: k + 'br', sb: 4 }); }
  if (o.roupa === 'moletom') { cut(ellipsePts(x, y + 8 * s, 92 * s, 36 * s, 0, 24), corR, { key: k + 'cap', sb: 4 }); ink([[x - 18 * s, y + 30 * s], [x - 22 * s, y + 110 * s]], { w: 4 * s, color: PAL.paper, key: k + 'c1' }); ink([[x + 18 * s, y + 30 * s], [x + 22 * s, y + 110 * s]], { w: 4 * s, color: PAL.paper, key: k + 'c2' }); }
  if (o.roupa === 'camisa') { cut([[x - 46 * s, y - 6 * s], [x, y + 50 * s], [x - 20 * s, y + 70 * s], [x - 60 * s, y + 20 * s]], PAL.paper, { key: k + 'g1', sb: 3 }); cut([[x + 46 * s, y - 6 * s], [x, y + 50 * s], [x + 20 * s, y + 70 * s], [x + 60 * s, y + 20 * s]], PAL.paper, { key: k + 'g2', sb: 3 }); [90, 150, 210].forEach((d, i) => dot(x, y + d * s, 5 * s, PAL.paper)); }
  // pescoço, orelhas, cabeça
  cut(rect(x - 24 * s, y - 46 * s, 48 * s, 66 * s, 12 * s), pele, { key: k + 'n', shadow: false });
  cut(ellipsePts(x - 74 * s, hy2 + 4 * s, 14 * s, 20 * s, 0, 14), pele, { key: k + 'el' });
  cut(ellipsePts(x + 74 * s, hy2 + 4 * s, 14 * s, 20 * s, 0, 14), pele, { key: k + 'er' });
  cut(ellipsePts(x, hy2, 76 * s, 86 * s, 0, 30), pele, { key: k + 'h' });
  // barba (antes da boca, para a boca ficar por cima)
  const bar = o.barba ?? '';
  if (bar === 'cheia') cut([[x - 76 * s, hy2 - 4 * s], [x - 70 * s, hy2 + 56 * s], [x - 30 * s, hy2 + 88 * s], [x + 30 * s, hy2 + 88 * s], [x + 70 * s, hy2 + 56 * s], [x + 76 * s, hy2 - 4 * s], [x + 52 * s, hy2 + 36 * s], [x - 52 * s, hy2 + 36 * s]], cb, { key: k + 'bd', shadow: false });
  if (bar === 'curta') cut([[x - 74 * s, hy2 + 10 * s], [x - 62 * s, hy2 + 58 * s], [x - 26 * s, hy2 + 84 * s], [x + 26 * s, hy2 + 84 * s], [x + 62 * s, hy2 + 58 * s], [x + 74 * s, hy2 + 10 * s], [x + 50 * s, hy2 + 46 * s], [x - 50 * s, hy2 + 46 * s]], cb, { key: k + 'bc', shadow: false, crayon: 'rgba(0,0,0,0.25)' });
  if (bar === 'cavanhaque') cut([[x - 26 * s, hy2 + 50 * s], [x + 26 * s, hy2 + 50 * s], [x + 18 * s, hy2 + 86 * s], [x - 18 * s, hy2 + 86 * s]], cb, { key: k + 'cv', shadow: false });
  if (bar === 'bigode' || bar === 'cavanhaque' || bar === 'cheia') cut([[x - 34 * s, hy2 + 30 * s], [x, hy2 + 22 * s], [x + 34 * s, hy2 + 30 * s], [x + 26 * s, hy2 + 40 * s], [x, hy2 + 34 * s], [x - 26 * s, hy2 + 40 * s]], cb, { key: k + 'bg', shadow: false });
  // cabelo da frente
  if (cab === 'curto' || cab === 'longo' || cab === 'coque') cut([[x - 80 * s, hy2 - 4 * s], [x - 82 * s, hy2 - 54 * s], [x - 40 * s, hy2 - 98 * s], [x + 40 * s, hy2 - 98 * s], [x + 84 * s, hy2 - 52 * s], [x + 80 * s, hy2 - 6 * s], [x + 60 * s, hy2 - 44 * s], [x - 50 * s, hy2 - 50 * s]], cc, { key: k + 'hr', sb: 4 });
  if (cab === 'franja') cut([[x - 82 * s, hy2 - 0 * s], [x - 84 * s, hy2 - 56 * s], [x - 40 * s, hy2 - 100 * s], [x + 44 * s, hy2 - 98 * s], [x + 84 * s, hy2 - 54 * s], [x + 80 * s, hy2 - 4 * s], [x + 70 * s, hy2 - 30 * s], [x + 30 * s, hy2 - 24 * s], [x - 20 * s, hy2 - 30 * s], [x - 70 * s, hy2 - 24 * s]], cc, { key: k + 'fr', sb: 4 });
  if (cab === 'raspado') cut([[x - 78 * s, hy2 - 20 * s], [x - 70 * s, hy2 - 66 * s], [x, hy2 - 90 * s], [x + 70 * s, hy2 - 66 * s], [x + 78 * s, hy2 - 20 * s], [x + 60 * s, hy2 - 54 * s], [x - 60 * s, hy2 - 54 * s]], cc, { key: k + 'rp', sb: 3, grain: 1.6 });
  if (cab === 'cacheado') { const R = RNG('cachos', k); for (let i = 0; i < 15; i++) { const a = Math.PI * (1.02 + 0.96 * i / 14), rr = 84 * s + R.r(-6, 10) * s; cut(ellipsePts(x + Math.cos(a) * rr, hy2 - 10 * s + Math.sin(a) * rr * 1.05, 30 * s, 28 * s, 0, 14), cc, { key: k + 'cc' + i, sb: 4 }); } }
  // rosto: olhos (piscam), bochechas, boca
  const humor = o.humor ?? 'smile', I = PAL.ink, fs = s * 1.25, ey = hy2 - 2 * s;
  const pisca = (B + k.length * 7) % 41 < 2;
  [-16, 16].forEach((dx) => {
    const ex = x + dx * fs;
    if (humor === 'happy' || pisca) ink(arcPts(ex, ey + 5 * fs, 8 * fs, Math.PI * 1.15, Math.PI * 1.85, 8), { w: 3.6 * fs, color: I, amt: 0.2, key: k + 'ef' + dx });
    else if (humor === 'focus') ink([[ex - 7 * fs, ey], [ex + 7 * fs, ey]], { w: 3.6 * fs, color: I, amt: 0.2, key: k + 'eo' + dx });
    else { dot(ex, ey, (humor === 'wow' ? 7.5 : 6) * fs, I); dot(ex + 2 * fs, ey - 2.4 * fs, 2 * fs, '#fff'); }
  });
  ctx.fillStyle = 'rgba(240,110,120,0.45)'; ctx.beginPath(); ctx.ellipse(x - 27 * fs, ey + 11 * fs, 7 * fs, 4.5 * fs, 0, 0, TAU); ctx.ellipse(x + 27 * fs, ey + 11 * fs, 7 * fs, 4.5 * fs, 0, 0, TAU); ctx.fill();
  if (humor === 'sad') { ink([[x - 24 * fs, ey - 13 * fs], [x - 10 * fs, ey - 9 * fs]], { w: 3 * fs, color: I, amt: 0.2, key: k + 'sl' }); ink([[x + 24 * fs, ey - 13 * fs], [x + 10 * fs, ey - 9 * fs]], { w: 3 * fs, color: I, amt: 0.2, key: k + 'sr' }); }
  if (o.oculos) { ctx.strokeStyle = I; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.arc(x - 21 * s, ey, 17 * s, 0, TAU); ctx.moveTo(x + 38 * s, ey); ctx.arc(x + 21 * s, ey, 17 * s, 0, TAU); ctx.moveTo(x - 4 * s, ey - 2 * s); ctx.lineTo(x + 4 * s, ey - 2 * s); ctx.stroke(); }
  const ab = o.fala === false ? 0 : avFalaAbertura(o.fala ?? true), my = ey + 22 * fs;
  if (ab > 0.05) {   // falando: boca aberta do tamanho da sílaba
    ctx.fillStyle = I; ctx.beginPath(); ctx.ellipse(x, my, (8 + 3 * ab) * fs, (2.5 + 8 * ab) * fs, 0, 0, TAU); ctx.fill();
    if (ab > 0.45) { ctx.fillStyle = '#e8707a'; ctx.beginPath(); ctx.ellipse(x, my + (3 + 4 * ab) * fs, 5 * fs, 2.6 * ab * fs, 0, 0, TAU); ctx.fill(); }
  } else if (humor === 'happy') { ctx.fillStyle = I; ctx.beginPath(); ctx.arc(x, my - 10 * fs, 10 * fs, 0, Math.PI); ctx.closePath(); ctx.fill(); }
  else if (humor === 'wow') { ctx.fillStyle = I; ctx.beginPath(); ctx.ellipse(x, my - 4 * fs, 5 * fs, 7 * fs, 0, 0, TAU); ctx.fill(); }
  else if (humor === 'sad') ink(arcPts(x, my + 2 * fs, 8 * fs, Math.PI * 1.2, Math.PI * 1.8, 8), { w: 3.2 * fs, color: I, amt: 0.2, key: k + 'ms' });
  else ink(arcPts(x, my - 14 * fs, 8 * fs, Math.PI * 0.2, Math.PI * 0.8, 8), { w: 3.2 * fs, color: I, amt: 0.2, key: k + 'mm' });
  SPARK_AT = toScreen(x, hy2);   // o review usa como "âncora" do herói
  return [x, hy2];
}
// legenda de reel: maior que o capStrip do animate (lê no celular) e encolhe sozinha para caber em x 60-880
function legenda(str, o = {}) {
  if (typeof LEGENDA_FALA !== 'undefined' && LEGENDA_FALA && !o.forcar) return;   // a legenda da fala ocupa este lugar
  const f = () => {
    let size = o.size ?? 68; while (size > 44 && handW(str, size) + size * 0.9 > 800) size -= 2;
    tag(str, CX, o.y ?? (H - SAFE.bottom - 70), size, { rot: o.rot ?? 0.012, tape: false, frac: ev(E0 + (o.at ?? 0.3), 0.5), fill: o.fill });
  };
  if (DEFER) DEFER.push(f); else f();
}
