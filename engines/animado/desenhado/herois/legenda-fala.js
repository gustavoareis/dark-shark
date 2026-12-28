// =====================================================================
//  LEGENDA DA FALA (video-animado): a narração inteira legendada, em grupos curtos, com a palavra falada acesa.
//  Sempre ligada (regra do repositório). O build.mjs injeta este arquivo no fim do index.html e o kit/morph.js
//  chama legendaFala(t) depois de cada quadro, por cima de tudo, no tempo real da voz (não no "on 2s" do desenho).
//  Lê o VOICE (voice.json): o texto da tela vem do "text" de cada linha; os tempos, das palavras da fala.
//  piece.json -> "legenda": { "y": 1460, "max": 24, "tam": 58, "cor": "#ffffff", "fundo": "rgba(20,16,14,.82)", "destaque": "#ffd84a" }
//  Enquanto ela está ligada, as frases-resumo legenda('...') das cenas não são desenhadas (ocupariam o mesmo lugar).
// =====================================================================
var LEGENDA_FALA = (() => {
  if (typeof VOICE === 'undefined' || !VOICE.lines) return null;
  const O = Object.assign({ max: 24, tam: 58, cor: '#ffffff', fundo: 'rgba(20,16,14,.82)' }, typeof LEGENDA_CFG !== 'undefined' ? LEGENDA_CFG : {});
  const grupos = [];
  for (const L of VOICE.lines) {
    const ws = (L.words || []).filter((w) => String(w.w).trim());
    let cur = [];
    const fecha = () => { if (cur.length) grupos.push(cur); cur = []; };
    ws.forEach((w, i) => {
      cur.push(w);
      const txt = cur.map((x) => x.w).join(' ');
      const prox = ws[i + 1];
      if (/[.!?…]$/.test(w.w) || txt.length >= O.max || (prox && prox.t0 - w.t1 > 0.45)) fecha();
    });
    fecha();
  }
  // cada grupo fica na tela do começo da 1ª palavra até o começo do próximo (ou 0,5 s depois da última palavra)
  grupos.forEach((g, i) => { g.t0 = g[0].t0 - 0.05; const n = grupos[i + 1]; g.t1 = n && n[0].t0 - g[g.length - 1].t1 < 1.2 ? n[0].t0 - 0.05 : g[g.length - 1].t1 + 0.5; });
  return { grupos, O };
})();

function legendaFala(t) {
  if (!LEGENDA_FALA) return;
  const { grupos, O } = LEGENDA_FALA;
  const g = grupos.find((x) => t >= x.t0 && t < x.t1);
  if (!g) return;
  const wide = W > H;
  const tam = O.tam * (wide ? 0.95 : 1), y = O.y ?? (wide ? H - 120 : H - SAFE.bottom - 40);
  const cx = wide ? W / 2 : (typeof CX !== 'undefined' ? CX : W / 2), maxW = wide ? W * 0.8 : 820;
  const fonte = (s) => `800 ${s}px "Segoe UI", "Helvetica Neue", Arial, "Liberation Sans", sans-serif`;
  const dest = O.destaque || (typeof PAL !== 'undefined' && PAL.destaque) || '#ffd84a';
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none'; ctx.globalCompositeOperation = 'source-over';
  let s = tam; ctx.font = fonte(s);
  const larg = () => g.reduce((a, w, i) => a + ctx.measureText(w.w).width + (i ? ctx.measureText(' ').width : 0), 0);
  while (larg() > maxW && s > 34) { s -= 2; ctx.font = fonte(s); }
  const lw = larg(), pad = s * 0.45, bh = s * 1.5, x0 = cx - lw / 2;
  ctx.fillStyle = O.fundo; ctx.beginPath(); ctx.roundRect(x0 - pad, y - bh / 2, lw + pad * 2, bh, s * 0.35); ctx.fill();
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  let x = x0;
  g.forEach((w, i) => {
    if (i) x += ctx.measureText(' ').width;
    const prox = g[i + 1], aceso = t >= w.t0 - 0.02 && t < w.t1 + 0.15 && !(prox && t >= prox.t0 - 0.02); // só a palavra falada agora
    ctx.fillStyle = aceso ? dest : O.cor;
    ctx.globalAlpha = t >= w.t0 - 0.02 ? 1 : 0.55;
    ctx.fillText(w.w, x, y + s * 0.04);
    x += ctx.measureText(w.w).width;
  });
  ctx.restore();
}
