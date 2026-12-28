// 2D overlay layer drawn on top of the 3D frame (1080x1920): word captions, yellow title labels, onomatopoeia,
// speech bubbles, tags, ?/! marks, sparkles, confetti, hearts, Zzz, speed lines, UI cards (phone chat, progress,
// banners, REC frame, fast-forward), arrows and the end CTA. Every item is a pure function of its age t (frames).
export const W = 1080, H = 1920;
export const FONT = '"Poppins", "Segoe UI", "Arial Black", sans-serif';
export const YEL = '#ffd43b', INK = '#1d1206';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const backOut = (x) => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const pop = (t, d = 6) => (t < 0 ? 0 : backOut(t / d));
function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function wrap(g, text, maxW) {
  const words = String(text).split(' '); const lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
// outlined text: dark stroke + offset shadow + fill (reference caption/label look)
function inkText(g, s, x, y, { fill = '#fff', stroke = INK, lw = 10, shadow = 5 } = {}) {
  g.lineJoin = 'round'; g.miterLimit = 2;
  if (shadow) { g.lineWidth = lw; g.strokeStyle = 'rgba(0,0,0,.45)'; g.strokeText(s, x, y + shadow); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillText(s, x, y + shadow); }
  g.lineWidth = lw; g.strokeStyle = stroke; g.strokeText(s, x, y);
  g.fillStyle = fill; g.fillText(s, x, y);
}

// ---------- word caption: one word, Title-case, centred at 68.75 % of the height, hard swaps ----------
export function caption(g, { word, hl }) {
  if (!word) return;
  g.save(); g.font = `700 80px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  inkText(g, word, W / 2, 1320, { fill: hl ? YEL : '#ffffff', lw: 11, shadow: 5 });
  g.restore();
}

// ---------- yellow title label (named concept: "USINA NUCLEAR MINIATURA") ----------
export function label(g, { text, t = 99, x = W / 2, y = 330, size = 92, rot = -0.035, color = YEL, maxW = 920 }) {
  const s = pop(t, 7); if (s <= 0) return;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  g.font = `800 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lines = wrap(g, String(text).toUpperCase(), maxW); const lh = size * 0.98;
  lines.forEach((l, i) => inkText(g, l, 0, (i - (lines.length - 1) / 2) * lh, { fill: color, lw: size * 0.15, shadow: size * 0.07 }));
  g.restore();
}
// ---------- onomatopoeia near the action (POF! TOC! BUM! PÁ! SHH! CRASH!) ----------
export function sfxText(g, { text, t = 99, x, y, size = 96, rot = -0.12, color = YEL }) {
  const s = pop(t, 5) * (1 + 0.04 * Math.sin(t * 0.5)); if (s <= 0) return;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  inkText(g, text, 0, 0, { fill: color, lw: size * 0.16, shadow: size * 0.07 }); g.restore();
}
// ---------- speech bubble ----------
export function bubble(g, { text, t = 99, x, y, size = 34, maxW = 520, tail = 'down' }) {
  const s = pop(t, 5); if (s <= 0) return;
  g.save(); g.translate(x, y); g.scale(s, s);
  g.font = `800 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lines = wrap(g, text, maxW); const lh = size * 1.18;
  const tw = Math.max(...lines.map((l) => g.measureText(l).width)) + size * 1.2, th = lines.length * lh + size * 0.7;
  g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 5;
  rr(g, -tw / 2, -th, tw, th, Math.min(th / 2, 34)); g.fill(); g.stroke();
  if (tail) { const tx = tail === 'left' ? -tw * 0.25 : tail === 'right' ? tw * 0.25 : 0; g.beginPath(); g.moveTo(tx - 16, -3); g.lineTo(tx, 26); g.lineTo(tx + 14, -3); g.closePath(); g.fill(); g.beginPath(); g.moveTo(tx - 16, 0); g.lineTo(tx, 26); g.lineTo(tx + 14, 0); g.stroke(); }
  g.fillStyle = '#111'; lines.forEach((l, i) => g.fillText(l, 0, -th + size * 0.35 + lh * (i + 0.5)));
  g.restore();
}
// ---------- word tag (white rounded card, dark text; strike=true crosses it out in red) ----------
export function tag(g, { text, t = 99, x, y, size = 30, rot = 0, strike = false, accent = '#3a6fd8' }) {
  const s = pop(t, 5); if (s <= 0) return;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  g.font = `800 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const tw = g.measureText(text.toUpperCase()).width + size * 1.1, th = size * 1.7;
  g.fillStyle = '#fff'; g.strokeStyle = '#1b1b2b'; g.lineWidth = 4; rr(g, -tw / 2, -th / 2, tw, th, 12); g.fill(); g.stroke();
  g.fillStyle = accent; g.fillRect(-tw / 2 + 2, -th / 2 + 8, 7, th - 16);
  g.fillStyle = '#1b1b2b'; g.fillText(text.toUpperCase(), 4, 2);
  if (strike) { g.strokeStyle = '#e0333a'; g.lineWidth = 6; g.beginPath(); g.moveTo(-tw / 2 + 10, 2); g.lineTo(tw / 2 - 10, 2); g.stroke(); }
  g.restore();
}
// ---------- ? / ! marks (bouncing, yellow with dark outline) ----------
export function mark(g, { t = 99, x, y, char = '?', n = 1, size = 90 }) {
  const s = pop(t, 5); if (s <= 0) return;
  g.save(); g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const pos = n === 3 ? [[-size * 0.7, size * 0.15, 0.7], [0, -size * 0.1, 1], [size * 0.7, size * 0.15, 0.7]] : [[0, 0, 1]];
  pos.forEach(([dx, dy, k], i) => { g.save(); g.translate(x + dx, y + dy - 10 * Math.abs(Math.sin(t * 0.25 + i))); g.scale(s * k, s * k); inkText(g, char, 0, 0, { fill: YEL, lw: size * 0.16, shadow: 0 }); g.restore(); });
  g.restore();
}
// ---------- four-point sparkles around a point ----------
function star4(g, x, y, r) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, q = i % 2 ? r * 0.28 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
export function sparkles(g, { t = 0, x, y, r = 180, n = 6, seed = 1, color = '#fff6b8' }) {
  g.save(); g.fillStyle = color; g.shadowColor = 'rgba(255,230,120,.8)'; g.shadowBlur = 12;
  for (let i = 0; i < n; i++) {
    const ph = (t * 0.12 + hash(seed * 13 + i) * 6.28); const a = hash(seed + i * 7) * Math.PI * 2, d = r * (0.35 + 0.65 * hash(seed * 3 + i));
    const k = Math.max(0, Math.sin(ph)); star4(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 26 * k * (0.6 + hash(i + seed) * 0.6));
  }
  g.restore();
}
// ---------- confetti rain (PARABÉNS) ----------
export function confetti(g, { t = 0, n = 160, seed = 3 }) {
  const cols = ['#ff4d6d', '#ffd43b', '#4dabf7', '#51cf66', '#cc5de8', '#ff922b', '#ffffff'];
  g.save();
  for (let i = 0; i < n; i++) {
    const x0 = hash(seed + i) * W, v = 9 + hash(i * 3 + seed) * 10, y = -60 + (t - hash(i * 5) * 12) * v; if (y < -60 || y > H + 40) continue;
    const x = x0 + Math.sin(t * 0.15 + i) * 30, a = t * 0.2 * (hash(i) - 0.5) * 4 + i;
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = cols[i % cols.length]; g.fillRect(-7, -3.5 * (1 + Math.cos(t * 0.3 + i)), 14, 7 * Math.abs(Math.cos(t * 0.3 + i)) + 2); g.restore();
  }
  g.restore();
}
export function hearts(g, { t = 0, x, y, n = 6, seed = 2 }) {
  g.save(); g.fillStyle = '#ff4d79'; g.strokeStyle = '#7a1030'; g.lineWidth = 3;
  for (let i = 0; i < n; i++) {
    const tt = (t + hash(i + seed) * 30) % 40, k = tt / 40; const hx = x + (hash(i * 9) - 0.5) * 240 + Math.sin(tt * 0.2 + i) * 14, hy = y - k * 260, s = 22 * (1 - k * 0.4);
    g.globalAlpha = 1 - k; g.beginPath(); g.moveTo(hx, hy + s * 0.9); g.bezierCurveTo(hx - s * 1.6, hy - s * 0.2, hx - s * 0.6, hy - s * 1.3, hx, hy - s * 0.35); g.bezierCurveTo(hx + s * 0.6, hy - s * 1.3, hx + s * 1.6, hy - s * 0.2, hx, hy + s * 0.9); g.fill(); g.stroke();
  }
  g.restore();
}
export function zzz(g, { t = 0, x, y }) {
  g.save(); g.font = `900 56px ${FONT}`; g.textAlign = 'center';
  for (let i = 0; i < 3; i++) { const k = ((t * 0.03 + i / 3) % 1); g.globalAlpha = Math.sin(k * Math.PI); inkText(g, 'Z', x + k * 60 + i * 10, y - k * 160, { fill: '#fff', lw: 8, shadow: 0 }); }
  g.restore();
}
export function speedLines(g, { t = 0, x, y, dir = 1, n = 5, len = 120 }) {
  g.save(); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 9; g.lineCap = 'round';
  for (let i = 0; i < n; i++) { const yy = y + (i - n / 2) * 34, off = ((t * 18 + i * 40) % 80); g.beginPath(); g.moveTo(x - dir * (off + 20), yy); g.lineTo(x - dir * (off + 20 + len * (0.6 + 0.4 * hash(i))), yy); g.stroke(); }
  g.restore();
}
// ---------- UI cards ----------
export function ffIcon(g, { kind = 'ff', text }) {
  g.save(); g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 8;
  const x = kind === 'ff' ? W - 120 : 70, y = 90;
  const tri = (ox, d) => { g.beginPath(); g.moveTo(ox, y - 22); g.lineTo(ox + d * 32, y); g.lineTo(ox, y + 22); g.closePath(); g.fill(); };
  if (kind === 'ff') { tri(x, 1); tri(x + 30, 1); } else { tri(x + 32, -1); tri(x + 62, -1); }
  if (text) { g.font = `800 34px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = kind === 'ff' ? 'right' : 'left'; g.fillText(text, kind === 'ff' ? x - 20 : x + 80, y); }
  g.restore();
}
export function recFrame(g, { t = 0 }) {
  g.save(); g.strokeStyle = '#fff'; g.lineWidth = 7; const m = 60, L = 90;
  for (const [x, y, dx, dy] of [[m, m + 40, 1, 1], [W - m, m + 40, -1, 1], [m, H - m - 200, 1, -1], [W - m, H - m - 200, -1, -1]]) { g.beginPath(); g.moveTo(x, y + dy * L); g.lineTo(x, y); g.lineTo(x + dx * L, y); g.stroke(); }
  if ((t >> 4) % 2 === 0) { g.fillStyle = '#ff2b2b'; g.beginPath(); g.arc(m + 40, m + 85, 14, 0, 7); g.fill(); }
  g.fillStyle = '#fff'; g.font = `800 36px ${FONT}`; g.textBaseline = 'middle'; g.fillText('REC', m + 66, m + 86); g.restore();
}
export function banner(g, { text, color = '#e03131', y = 150 }) {
  g.save(); g.fillStyle = color; g.fillRect(0, y - 40, W, 80);
  g.fillStyle = 'rgba(0,0,0,.25)'; for (let x = -80; x < W; x += 80) { g.beginPath(); g.moveTo(x, y - 40); g.lineTo(x + 40, y - 40); g.lineTo(x, y + 40); g.lineTo(x - 40, y + 40); g.fill(); }
  g.fillStyle = '#fff'; g.font = `800 40px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`⚠ ${text} ⚠`, W / 2, y + 2); g.restore();
}
export function progress(g, { text, p = 0.5, x = W / 2, y = 700, t = 99 }) {
  const s = pop(t, 5); if (s <= 0) return;
  g.save(); g.translate(x, y); g.scale(s, s);
  rr(g, -230, -60, 460, 120, 22); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#1b1b2b'; g.stroke();
  g.fillStyle = '#1b1b2b'; g.font = `800 30px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(`${text} ${Math.round(p * 100)}%`, -200, -18);
  rr(g, -200, 14, 400, 24, 12); g.fillStyle = '#dde3ee'; g.fill(); rr(g, -200, 14, Math.max(24, 400 * p), 24, 12); g.fillStyle = '#3a8cf0'; g.fill();
  g.restore();
}
export function badge(g, { text, x = W / 2, y = 600, t = 99, size = 64, bg = '#fff', fg = '#1b1b2b', rot = 0 }) {
  const s = pop(t, 5); if (s <= 0) return;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const tw = g.measureText(text).width + size * 0.8, th = size * 1.4;
  rr(g, -tw / 2, -th / 2, tw, th, 18); g.fillStyle = bg; g.fill(); g.lineWidth = 6; g.strokeStyle = '#1b1b2b'; g.stroke(); g.fillStyle = fg; g.fillText(text, 0, 4); g.restore();
}
// translation / footnote box at the bottom (dark card with a small heading)
export function subBox(g, { head = 'TRADUÇÃO', text, y = 1450, t = 99 }) {
  const s = pop(t, 5); if (s <= 0) return;
  g.save(); g.translate(W / 2, y); g.scale(s, s); g.font = `700 36px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lines = wrap(g, text, 760); const th = 70 + lines.length * 44;
  rr(g, -430, 0, 860, th, 20); g.fillStyle = 'rgba(28,22,38,.92)'; g.fill(); g.strokeStyle = YEL; g.lineWidth = 3; g.stroke();
  g.fillStyle = YEL; g.font = `800 22px ${FONT}`; g.fillText(`— ${head} —`, 0, 30);
  g.fillStyle = '#fff'; g.font = `700 36px ${FONT}`; lines.forEach((l, i) => g.fillText(l, 0, 72 + i * 44)); g.restore();
}
// red arrow pointing at a screen point (from above-left by default)
export function arrow(g, { x, y, t = 99, color = '#e03131', len = 150, ang = -2.3 }) {
  const s = pop(t, 5); if (s <= 0) return; const b = 8 * Math.sin(t * 0.3);
  g.save(); g.translate(x + Math.cos(ang) * b, y + Math.sin(ang) * b); g.rotate(ang); g.scale(s, s);
  g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 12; g.lineCap = 'round';
  g.beginPath(); g.moveTo(len, 0); g.lineTo(30, 0); g.stroke(); g.beginPath(); g.moveTo(0, 0); g.lineTo(40, -26); g.lineTo(40, 26); g.closePath(); g.fill(); g.restore();
}
// phone chat card (big phone in the middle): msgs [{who:'me'|'them', text}|{audio:'02:52'}]
export function phoneCard(g, { title = 'Amigo', status = 'online', msgs = [], t = 99, y = 860 }) {
  const s = pop(t, 6); if (s <= 0) return;
  g.save(); g.translate(W / 2, y); g.scale(s, s);
  rr(g, -250, -430, 500, 860, 50); g.fillStyle = '#1b1b1f'; g.fill();
  rr(g, -228, -408, 456, 816, 36); g.fillStyle = '#f4f1ea'; g.fill();
  g.fillStyle = '#2bb24c'; g.beginPath(); g.arc(-180, -350, 22, 0, 7); g.fill();
  g.fillStyle = '#1b1b1f'; g.font = `800 32px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(title, -145, -360);
  g.font = `600 20px ${FONT}`; g.fillStyle = '#777'; g.fillText(status, -145, -330);
  let yy = -270;
  for (const m of msgs) {
    const me = m.who === 'me'; g.font = `600 26px ${FONT}`;
    const w = m.audio ? 340 : Math.min(360, g.measureText(m.text).width + 40), h = m.audio ? 90 : 56, x = me ? 200 - w : -200;
    rr(g, x, yy, w, h, 16); g.fillStyle = me ? '#d9fdd3' : '#fff'; g.fill();
    g.fillStyle = '#1b1b1f';
    if (m.audio) { g.beginPath(); g.moveTo(x + 22, yy + 28); g.lineTo(x + 46, yy + 45); g.lineTo(x + 22, yy + 62); g.fill(); for (let i = 0; i < 26; i++) { const bh = 8 + 30 * hash(i + 3); g.fillRect(x + 62 + i * 10, yy + 45 - bh / 2, 5, bh); } g.font = `600 18px ${FONT}`; g.fillText(m.audio, x + 62, yy + 80); }
    else g.fillText(m.text, x + 20, yy + 29);
    yy += h + 22;
  }
  g.restore();
}
// ---------- end CTA: title on top, optional down arrow, slight darkening ----------
export function cta(g, { text, t = 99, arrowDown = false, dim = 0 }) {
  if (dim) { g.save(); g.fillStyle = `rgba(0,0,0,${dim})`; g.fillRect(0, 0, W, H); g.restore(); }
  label(g, { text, t, y: 150, size: 84, rot: -0.02 });
  if (arrowDown) { const b = 10 * Math.sin(t * 0.3); g.save(); g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(W / 2 - 22, 220 + b); g.lineTo(W / 2 + 22, 220 + b); g.lineTo(W / 2, 250 + b); g.closePath(); g.stroke(); g.fill(); g.restore(); }
}
export function flash(g, a, color = '#fff') { if (a <= 0) return; g.save(); g.globalAlpha = clamp(a); g.fillStyle = color; g.fillRect(0, 0, W, H); g.restore(); }
export function vignette(g, a = 0.35) { const gr = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${a})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }

export const DRAW = { caption, label, sfx: sfxText, bubble, tag, mark, sparkles, confetti, hearts, zzz, speed: speedLines, ff: ffIcon, rec: recFrame, banner, progress, badge, sub: subBox, arrow, phone: phoneCard, cta, flash: (g, o) => flash(g, o.a, o.color), vignette: (g, o) => vignette(g, o.a) };
