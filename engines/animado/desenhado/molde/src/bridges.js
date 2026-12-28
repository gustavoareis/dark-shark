// =====================================================================
//  CÂMERAS E PONTES: lidas pelo kit/morph.js do animate.
//  Reel narrado: corte seco entre as cenas (BRIDGES = []). pieceCam dá um zoom lento em cada cena (vida no quadro parado).
//  CAM_FOCO[i] = o ponto do mundo que a câmera mantém no lugar (o rosto do herói, de preferência).
// =====================================================================
const ERA_BG = CENAS.map(() => STYLE.paper);
const CAM_FOCO = CENAS.map(() => [470, 900]);
function pieceCam(era, t) {
  const [a, b] = ERA_LIST[era], p = CAM_FOCO[era] || [470, 900];
  const u = EZ.io(seg(t, a, b));
  return camOf({ z: 1 + 0.06 * u, p, to: p });
}
const BRIDGES = [];
