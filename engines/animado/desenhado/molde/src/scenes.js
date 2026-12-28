// =====================================================================
//  CENAS (molde, estilo cut-paper): troque pelas cenas do seu reel. Uma função por item de CENAS (src/head.html).
//  Cada cena: parede cheia, o avatar falando, 3+ detalhes de vida, tag no alto (yearTag) e legenda (legenda).
//  Exemplo completo e testado: exemplos/voce-nao-precisa-aparecer/src/scenes.js
// =====================================================================
const EU = { chave: 'eu', cabelo: 'curto', corCabelo: '#3a2a20', barba: '', roupa: 'camiseta', corRoupa: PAL.teal, pele: PAL.skin1 };
function fundo(c, key) { cut(rect(-30, -30, W + 60, H + 60, 0), c, { key, shadow: false, tear: 0, shade: false, pat: pat.dots('rgba(255,255,255,0.25)', 6, 60) }); cut(rect(-30, 1330, W + 60, 700, 0), PAL.wood, { key: key + 'm', tear: 0, pat: pat.grainWood('rgba(120,60,20,0.18)'), sy: -6 }); }
function cena1() { fundo(PAL.pinkL, 'c1'); clock(820, 470, 70, 10, 10, 'ck'); mug(160, 1250, 0.9, PAL.blue, 'mg'); avatar(470, 1300, 1.3, { ...EU, humor: 'wow' }); yearTag('gancho'); legenda(VL('l1').text.slice(0, 24)); }
function cena2() { fundo(PAL.mint, 'c2'); plant(150, 1290, 1, PAL.mustard, 'pl'); avatar(470, 1300, 1.3, EU); yearTag('2'); legenda('segunda'); }
function cena3() { fundo(PAL.sky, 'c3'); cat(800, 1360, 0.9, PAL.charcoal, 'ct'); avatar(470, 1300, 1.3, EU); yearTag('3'); legenda('terceira'); }
function cena4() { fundo(PAL.yellow, 'c4'); avatar(470, 1300, 1.3, { ...EU, humor: 'happy', acena: true }); tag('Se inscreve', 470, 640, 80, { s: popS(E0 + 0.1) }); legenda('amanhã tem mais'); }
