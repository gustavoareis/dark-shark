// Painted canvas textures: flat colour, dark seams, a little hand-made noise.
import * as THREE from 'three';

let seed = 7;
export function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
export function reseed(s) { seed = s; }

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function tex(c, repeat = [1, 1]) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  return t;
}
function speckle(g, w, h, n, cols, rmin = 1, rmax = 4, a = 0.25) {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = a * (0.4 + rnd() * 0.6);
    g.fillStyle = cols[(rnd() * cols.length) | 0];
    g.beginPath(); g.ellipse(rnd() * w, rnd() * h, rmin + rnd() * (rmax - rmin), rmin + rnd() * (rmax - rmin) * 0.6, rnd() * 3, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}

export function planks(base = '#b07a48', seam = '#5a3519') {
  const c = cv(512, 512), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  const rows = 8;
  for (let r = 0; r < rows; r++) {
    const y = r * 64, off = rnd() * 512;
    g.fillStyle = `rgba(0,0,0,${0.04 + rnd() * 0.1})`; g.fillRect(0, y, 512, 64);
    g.strokeStyle = 'rgba(90,50,20,.35)'; g.lineWidth = 2;
    for (let k = 0; k < 4; k++) { g.beginPath(); const yy = y + 10 + rnd() * 44; g.moveTo(0, yy); g.bezierCurveTo(170, yy + rnd() * 8 - 4, 340, yy + rnd() * 8 - 4, 512, yy); g.stroke(); }
    g.fillStyle = seam; g.fillRect(0, y, 512, 5);
    g.fillRect((off) % 512, y, 5, 64); g.fillRect((off + 256) % 512, y, 5, 64);
  }
  return c;
}

export function plaster(base = '#efe1c4', dark = '#c9b38c') {
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  speckle(g, 256, 256, 260, [dark, '#fff6e0'], 2, 10, 0.22);
  return c;
}

export function wallpaper(a = '#7d2f3a', b = '#8f3a45') {
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = a; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(i * 32, 0, 32, 256); }
  g.fillStyle = 'rgba(240,200,120,.45)';
  for (let y = 16; y < 256; y += 64) for (let x = 16; x < 256; x += 64) {
    g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 7, y); g.lineTo(x, y + 9); g.lineTo(x - 7, y); g.fill();
  }
  speckle(g, 256, 256, 80, ['#3a121a'], 2, 6, 0.12);
  return c;
}

export function grass() {
  const c = cv(512, 512), g = c.getContext('2d');
  g.fillStyle = '#6aa84f'; g.fillRect(0, 0, 512, 512);
  speckle(g, 512, 512, 700, ['#5a9a40', '#7fbf5a', '#4e8a38'], 3, 14, 0.5);
  return c;
}

export function cobble() {
  const c = cv(512, 512), g = c.getContext('2d');
  g.fillStyle = '#5b5257'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) for (let x = (y / 32) % 2 * 16; x < 512 + 32; x += 32) {
    const l = 150 + rnd() * 40;
    g.fillStyle = `rgb(${l},${l - 10},${l - 4})`;
    g.beginPath(); g.roundRect(x - 14, y + 2, 28, 28, 7); g.fill();
  }
  return c;
}

export function stone(base = '#d9c9a8', seam = '#8f7b5c') {
  const c = cv(512, 512), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  speckle(g, 512, 512, 300, ['#c4b28e', '#eadcbf'], 3, 12, 0.35);
  g.fillStyle = seam;
  for (let r = 0; r < 8; r++) { g.fillRect(0, r * 64, 512, 4); const o = r % 2 ? 0 : 64; for (let x = o; x < 512; x += 128) g.fillRect(x, r * 64, 4, 64); }
  return c;
}

export function roof() {
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#5d6b80'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 21) { g.fillStyle = 'rgba(30,35,55,.55)'; g.fillRect(0, y, 256, 3); for (let x = (y / 21 % 2) * 16; x < 256; x += 32) g.fillRect(x, y, 2, 21); }
  speckle(g, 256, 256, 80, ['#7e8ca3'], 2, 8, 0.3);
  return c;
}

// Haussmann facade: cream stone, rows of tall windows with iron balconies.
export function facade(floors = 5, cols = 4, tint = '#eadbbd') {
  const c = cv(512, 640), g = c.getContext('2d');
  g.fillStyle = tint; g.fillRect(0, 0, 512, 640);
  speckle(g, 512, 640, 200, ['#d2c09c', '#f6ead2'], 2, 10, 0.3);
  const fh = 640 / floors, cw = 512 / cols;
  for (let f = 0; f < floors; f++) {
    g.fillStyle = 'rgba(120,95,60,.45)'; g.fillRect(0, f * fh, 512, 5);
    for (let k = 0; k < cols; k++) {
      const x = k * cw + cw * 0.28, y = f * fh + fh * 0.18, w = cw * 0.44, h = fh * 0.62;
      g.fillStyle = '#3c3f5c'; g.fillRect(x, y, w, h);
      g.fillStyle = '#7f9bc4'; g.fillRect(x + 5, y + 5, w / 2 - 7, h - 10); g.fillRect(x + w / 2 + 2, y + 5, w / 2 - 7, h - 10);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 7, y + 7, 6, h * 0.5);
      if (f >= 1 && f % 2 === 1) { g.fillStyle = '#2b2733'; g.fillRect(x - 6, y + h - 14, w + 12, 4); for (let b = 0; b <= 6; b++) g.fillRect(x - 6 + b * (w + 12) / 6, y + h - 14, 2, 14); g.fillRect(x - 6, y + h - 2, w + 12, 3); }
    }
  }
  g.fillStyle = '#3a2d2a'; g.fillRect(0, 640 - fh * 0.9, 512, 6);
  return c;
}

// Iron lattice for the tower, with transparency between the girders.
export function lattice(rust = 0) {
  const c = cv(256, 256), g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  const iron = '#8a5a3c', dark = '#3a2016';
  g.lineCap = 'square';
  const line = (x0, y0, x1, y1, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  for (const [w, col] of [[22, dark], [14, iron]]) {
    line(0, 0, 0, 256, w + 6, col); line(256, 0, 256, 256, w + 6, col);
    line(0, 0, 256, 0, w, col); line(0, 256, 256, 256, w, col);
    line(0, 0, 256, 256, w - 4, col); line(256, 0, 0, 256, w - 4, col);
    line(0, 128, 256, 128, w - 8, col);
  }
  g.fillStyle = 'rgba(255,220,170,.35)'; g.fillRect(0, 0, 4, 256);
  if (rust > 0) {
    g.globalCompositeOperation = 'source-atop';
    reseed(11);
    speckle(g, 256, 256, 40 * rust, ['#d0641e', '#e07b2a', '#a8441a'], 6, 22, 0.9);
    g.globalCompositeOperation = 'source-over';
  }
  return c;
}

export function cloth(base = '#f4efe2') {
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(160,140,110,.25)'; g.lineWidth = 2;
  for (let i = 0; i < 256; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
  return c;
}

export function water() {
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#4f86b8'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(220,240,255,.55)'; g.lineWidth = 3;
  for (let i = 0; i < 26; i++) { const x = rnd() * 256, y = rnd() * 256, w = 14 + rnd() * 30; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 4, x + w, y); g.stroke(); }
  return c;
}

// Sign / poster texture with text; text is drawn normally so it reads correctly on a front-facing plane.
export function sign(lines, { w = 512, h = 256, bg = '#f3e6c4', fg = '#3b1f3a', border = '#3b1f3a', font = 'Georgia', size = 80, weight = '900' } = {}) {
  const c = cv(w, h), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = border; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((l, i) => { const s = Array.isArray(size) ? size[i] : size; g.font = `${weight} ${s}px ${font}`; g.fillText(l, w / 2, h * (i + 0.5) / n + 4); });
  return c;
}

export function skyGrad(top, mid, bot) {
  const c = cv(4, 512), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, top); gr.addColorStop(0.62, mid); gr.addColorStop(1, bot);
  g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function cloud() {
  const c = cv(512, 256), g = c.getContext('2d');
  const puffs = [[130, 170, 70], [210, 130, 95], [310, 140, 85], [390, 175, 60], [250, 190, 70]];
  g.fillStyle = '#5e4b6e';
  for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x, y, r + 7, 0, 7); g.fill(); }
  g.fillStyle = '#ffffff';
  for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.fillStyle = '#dfe3f3';
  for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x + 6, y + r * 0.45, r * 0.6, 0, Math.PI); g.fill(); }
  g.fillRect(70, 186, 380, 12);
  g.fillStyle = '#5e4b6e'; g.fillRect(70, 196, 380, 7);
  return c;
}
