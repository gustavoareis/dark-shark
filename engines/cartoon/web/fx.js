// Flat 2D effect sprites (coin, bulb, bills, puff, sweat, sparkle, question...).
const INK = '#241726';
function P(g) { g.lineJoin = 'round'; g.lineCap = 'round'; }
function outlineFill(g, path, fill, lw = 9) { path(); g.fillStyle = fill; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); }
// ---- effect sprites ----
export function drawFx(g, kind, w, h) {
  P(g);
  if (kind === 'bulb') {
    // glow
    const gr = g.createRadialGradient(w / 2, h * 0.42, 10, w / 2, h * 0.42, w * 0.48);
    gr.addColorStop(0, 'rgba(255,240,150,.9)'); gr.addColorStop(1, 'rgba(255,240,150,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    outlineFill(g, () => { g.beginPath(); g.arc(w / 2, h * 0.4, w * 0.2, 0.75 * Math.PI, 0.25 * Math.PI); g.lineTo(w * 0.6, h * 0.66); g.lineTo(w * 0.4, h * 0.66); g.closePath(); }, '#ffe46b', 10);
    outlineFill(g, () => { g.beginPath(); g.rect(w * 0.39, h * 0.66, w * 0.22, h * 0.12); }, '#a9a9b8', 9);
    g.strokeStyle = '#e08a00'; g.lineWidth = 7; g.beginPath(); g.moveTo(w * 0.44, h * 0.6); g.lineTo(w * 0.47, h * 0.42); g.lineTo(w * 0.53, h * 0.48); g.lineTo(w * 0.56, h * 0.6); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 10;
    for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.05 + i * 0.15); g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * w * 0.27, h * 0.4 + Math.sin(a) * w * 0.27); g.lineTo(w / 2 + Math.cos(a) * w * 0.4, h * 0.4 + Math.sin(a) * w * 0.4); g.stroke(); }
  } else if (kind === 'coin') {
    outlineFill(g, () => { g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.4, h * 0.4, 0, 0, 7); }, '#f2c230', 10);
    g.fillStyle = '#c98f12'; g.font = `900 ${w * 0.45}px Georgia`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('F', w / 2, h / 2 + 3);
  } else if (kind === 'bill') {
    outlineFill(g, () => { g.beginPath(); g.rect(w * 0.06, h * 0.25, w * 0.88, h * 0.5); }, '#86c47a', 9);
    g.strokeStyle = '#3f7a45'; g.lineWidth = 6; g.strokeRect(w * 0.14, h * 0.32, w * 0.72, h * 0.36);
    g.fillStyle = '#3f7a45'; g.beginPath(); g.arc(w / 2, h / 2, h * 0.11, 0, 7); g.fill();
  } else if (kind === 'fakebill') {
    outlineFill(g, () => { g.beginPath(); g.rect(w * 0.04, h * 0.08, w * 0.92, h * 0.84); }, '#9fd18f', 10);
    g.strokeStyle = '#3f7a45'; g.lineWidth = 8; g.strokeRect(w * 0.1, h * 0.16, w * 0.8, h * 0.68);
    g.fillStyle = '#3f7a45'; g.font = `900 ${h * 0.3}px Georgia`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('100', w * 0.25, h * 0.5); g.fillText('100', w * 0.75, h * 0.5);
    // a cartoon portrait in the middle: it is Lustig's own mustache and monocle
    outlineFill(g, () => { g.beginPath(); g.ellipse(w / 2, h * 0.5, h * 0.22, h * 0.28, 0, 0, 7); }, '#d8eccd', 6);
    g.strokeStyle = '#2b2230'; g.lineWidth = 7; g.beginPath(); g.moveTo(w / 2 - 34, h * 0.56); g.quadraticCurveTo(w / 2, h * 0.5, w / 2 + 34, h * 0.56); g.stroke();
    g.strokeStyle = '#d9a72b'; g.lineWidth = 5; g.beginPath(); g.arc(w / 2 + 18, h * 0.43, 15, 0, 7); g.stroke();
    g.fillStyle = '#2b2230'; g.beginPath(); g.arc(w / 2 - 18, h * 0.43, 6, 0, 7); g.arc(w / 2 + 18, h * 0.43, 6, 0, 7); g.fill();
    g.fillStyle = '#26222e'; g.beginPath(); g.ellipse(w / 2, h * 0.27, h * 0.25, h * 0.06, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(w / 2, h * 0.25, h * 0.15, h * 0.1, 0, Math.PI, 0); g.fill();
  } else if (kind === 'puff') {
    g.fillStyle = '#efe6d8';
    for (const [x, y, r] of [[0.3, 0.6, 0.18], [0.5, 0.5, 0.24], [0.7, 0.6, 0.18], [0.5, 0.68, 0.18]]) { g.beginPath(); g.arc(w * x, h * y, w * r, 0, 7); g.fill(); }
    g.strokeStyle = INK; g.lineWidth = 8; g.stroke();
  } else if (kind === 'sweat') {
    outlineFill(g, () => { g.beginPath(); g.moveTo(w / 2, h * 0.1); g.quadraticCurveTo(w * 0.85, h * 0.6, w / 2, h * 0.85); g.quadraticCurveTo(w * 0.15, h * 0.6, w / 2, h * 0.1); }, '#8fd3ff', 9);
  } else if (kind === 'sparkle') {
    g.fillStyle = '#fff6b0'; g.strokeStyle = INK; g.lineWidth = 7;
    g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? w * 0.14 : w * 0.45; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke();
  } else if (kind === 'question') {
    g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 14; g.font = `900 ${h * 0.8}px Georgia`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText('?', w / 2, h / 2); g.fillText('?', w / 2, h / 2);
  }
}
