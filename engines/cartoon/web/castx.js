
// ===================== cast extension (appended to toonbase.js; same module scope) =====================
// Story cast built on the Pen library: measured proportions (3.5 head-heights, bean head h/w .94, stick limbs, ink-dot
// hands, plum thick-thin outline, no catchlights). Adds free arm poses, hats (bowler, beret, top hat, cap, bald),
// monocle, beard, glasses, apron, tie/bow tie and hand props. Rebuild with: node tools/build-toon.mjs
// Edit OUTFITS / POSES / extra FACE entries / drawProp for each new story.

// extra expressions (eyes [back, front], brows [inner, outer], mouth)
Object.assign(FACE, {
  sly: { eye: ["lid", "lid"], brow: [3, -3], mouth: "smirk" },
  smirk: { eye: ["dot", "lid"], brow: [2, -2], mouth: "smirk" },
  doubt: { eye: ["lid", "small"], brow: [3, -4], mouth: "dash" },
  greedy: { eye: ["small", "small"], brow: [-4, -4], mouth: "grin" },
  worried: { eye: ["small", "small"], brow: [-4, 3], mouth: "wave" },
  embarrassed: { eye: ["squeeze", "squeeze"], brow: [-3, 2], mouth: "wave" },
  sad: { eye: ["lid", "lid"], brow: [-3, 3], mouth: "frown" },
  idea: { eye: ["small", "small"], brow: [-7, -6], mouth: "smile" },
});

export const OUTFITS = {
  lustig: { jacket: "#4b5068", pants: "#3a3e55", boots: "#1f1b24", hat: "bowler", hatCol: "#26222e", hatBand: "#c8323c", hair: "#2b2230", moustache: "#2b2230", monocle: true, tie: "#c8323c" },
  poisson: { jacket: "#8a5a38", pants: "#6f4529", boots: "#3a2418", hat: "bald", hair: "#9c9aa3", moustache: "#8f8c96", build: "stout", bow: "#2f5a8a" },
  d1: { jacket: "#3f6d8f", pants: "#2f5672", boots: "#2a2020", hat: "cap", cap: "#5a6b4e", beard: "#6b4024" },
  d2: { jacket: "#2d2a33", pants: "#1f1d25", boots: "#141218", hat: "tophat", glasses: true, tie: "#6e2f7a", skin: "#f5c9a0" },
  d3: { jacket: "#6c8a4a", pants: "#56713a", boots: "#3a2418", hat: "beret", hatCol: "#b8322f", hair: "#c9662c", moustache: "#c9662c", apron: "#d8c9a8", skin: "#ecd0b6" },
  d4: { jacket: "#7a3f4a", pants: "#62303a", boots: "#2a2020", hat: "bowler", hatCol: "#6a4a2e", hatBand: "#3a2a1e", hair: "#3a2a1e", moustache: "#3a2a1e", tie: "#e0b84a", build: "stout" },
  d5: { jacket: "#8f8574", pants: "#756b5b", boots: "#2a2020", hat: "hair", hair: "#1e1a1a", moustache: "#1e1a1a", tie: "#3a6e5a", skin: "#c99067" },
};

// right-arm poses: [elbow, hand] offsets from the shoulder in head-heights (HH); left arm mirrors x. f = hand in front of the body
const POSES = {
  hang: { e: [0.15, 0.48], h: [0.18, 0.92] },
  hip: { e: [0.36, 0.36], h: [0.1, 0.68] },
  point: { e: [0.34, -0.06], h: [0.7, -0.24] },
  up2: { e: [0.3, -0.2], h: [0.36, -0.7], two: true },
  hold: { e: [0.22, 0.5], h: [-0.18, 0.55], f: true },
  holdHigh: { e: [0.25, 0.3], h: [-0.15, 0.18], f: true },
  give: { e: [0.32, 0.3], h: [0.66, 0.32], f: true },
  face: { e: [0.2, 0.25], h: [-0.14, -0.6], f: true },
  chin: { e: [0.28, 0.42], h: [-0.04, -0.12], f: true },
  shrug: { e: [0.36, 0.18], h: [0.56, -0.12] },
  stamp: { e: [0.32, -0.18], h: [0.24, -0.6], stamp: 1 },
  stampDown: { e: [0.3, 0.35], h: [0.05, 0.66], f: true, stamp: 2 },
  wave: { e: [0.36, -0.2], h: [0.46, -0.66] },
};

const BOWLER = (p, cx, crown, W, HH, col, band, thick, ow) => {
  const u = W / 100, yb = crown + 0.2 * HH;
  const dome = ellPts(cx, yb, 0.36 * W, 0.34 * HH, 180, 360);
  p.shadedFill(dome, col, mul(col, SH_FELT), DEF_LIGHT, 0.36 * W, 0.4);
  if (band) p.clip(dome, () => p.band([[cx - 0.4 * W, yb - 0.06 * HH], [cx + 0.4 * W, yb - 0.06 * HH]], band, 0.07 * HH, 0));
  p.poly(dome, null, ow);
  p.ell(cx, yb + 0.01 * HH, 0.52 * W, 0.06 * HH, shade(col, 0.85), ow);
  p.arc(cx - 0.12 * W, yb - 0.22 * HH, 0.08 * W, 0.04 * HH, 200, 300, 2 * u, "rgba(255,255,255,.25)");
};

function figure(p, o, s) {
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, light = DEF_LIGHT, seed = s.seed ?? 3;
  const H = headBlob(seed, Bd.a, 0), W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975;
  const two = Math.PI * 2, walking = !!s.walk, phase = (s.walk || 0) / two;
  const tall = (1 + Bd.torso + Bd.legs) * HH;
  const bob = walking ? 0.015 * tall * Math.cos(2 * two * phase) : 0;
  const torsoBot = sole - Bd.legs * HH + bob, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hipY = torsoBot - 0.12 * HH;
  const thick = thickAngle(light), ow = 5 * u;
  const legCol = mix(o.pants, INK, 0.55), armCol = mix(o.jacket, INK, 0.5), legW = 5.8 * u, footW = 7.5 * u;
  p.rot = null;
  // legs
  const L = walking ? 33 : 0;
  for (const [side, ph] of [[-1, 0], [1, 0.5]]) {
    const up = Math.max(0, Math.sin(two * (phase + ph))) * L;
    const hx = 300 + side * 15 * u, fx = 300 + side * 22 * u, fy = sole - 4 * u - up;
    p.stroke(curve([hx, hipY], [(hx + fx) / 2 + side * 1.5 * u, (hipY + fy) / 2], [fx, fy]), legW, legCol);
    footStroke(p, [fx - side * 3 * u, fy], [fx + side * 13 * u, fy + 0.5 * u], footW, o.boots);
  }
  // torso
  const T = { a: ((Bd.tw / 2) * W) / 1.06, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: o.build === "stout" ? 0.17 : 0.12, asym: 0, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const sh = (side) => [tcx + side * 0.85 * T.a, chin + 0.12 * HH];
  const arms = (s.arms || ["hang", "hang"]).map((k, i) => {
    const side = i ? 1 : -1, P = POSES[k] || POSES.hang, S = sh(side);
    return { k, P, side, pts: [S, [S[0] + side * P.e[0] * HH, S[1] + P.e[1] * HH], [S[0] + side * P.h[0] * HH, S[1] + P.h[1] * HH]] };
  });
  const drawArm = (a) => {
    p.stroke(curve(a.pts[0], a.pts[1], a.pts[2]), 5.2 * u, armCol);
    const [hx, hy] = a.pts[2];
    if (a.P.two) { for (const d of [-1, 1]) p.stroke([[hx + d * 2 * u, hy], [hx + d * 3.5 * u, hy - 14 * u]], 3.4 * u, INK); }
    if (a.P.stamp) {
      const dy = a.P.stamp === 1 ? 1 : -1;
      p.poly(rrect(hx - 3 * u, hy + dy * 3 * u - (dy > 0 ? 0 : 16 * u), hx + 3 * u, hy + dy * 3 * u + (dy > 0 ? 16 * u : 0), 2 * u), "#6b3f22", 1.8 * u);
      const by = hy + dy * 19 * u;
      p.poly(rrect(hx - 9 * u, by - 4 * u, hx + 9 * u, by + 4 * u, 2 * u), "#c8323c", 1.8 * u);
    }
    p.dot(hx, hy, 5.5 * u);
  };
  for (const a of arms) if (!a.P.f) drawArm(a);
  p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
  p.clip(tp, () => {
    // collar V + tie
    const cy0 = chin - 0.04 * HH;
    p.poly([[tcx - 9 * u, cy0], [tcx, cy0 + 0.32 * HH], [tcx + 9 * u, cy0]], "#fbf6ea", 1.6 * u);
    if (o.tie) p.poly([[tcx - 2.4 * u, cy0 + 2 * u], [tcx + 2.4 * u, cy0 + 2 * u], [tcx + 3.4 * u, cy0 + 0.28 * HH], [tcx, cy0 + 0.33 * HH], [tcx - 3.4 * u, cy0 + 0.28 * HH]], o.tie, 1.4 * u);
    if (o.apron) p.poly(rrect(tcx - 0.62 * T.a, chin + 0.42 * HH, tcx + 0.62 * T.a, torsoBot + 10 * u, 6 * u), o.apron, 1.8 * u);
    for (let i = 0; i < 3; i++) { const y = chin + 0.42 * HH + i * 0.2 * HH; if (o.apron) break; p.dot(tcx + 7 * u, y, 2.6 * u, INK); p.dot(tcx + 7 * u, y, 1.8 * u, shade(o.jacket, 0.7)); }
  });
  p.inkRing(tp, ow, thick);
  if (o.bow) { const by = chin + 0.04 * HH; p.poly([[tcx, by], [tcx - 9 * u, by - 5 * u], [tcx - 9 * u, by + 5 * u]], o.bow, 1.6 * u); p.poly([[tcx, by], [tcx + 9 * u, by - 5 * u], [tcx + 9 * u, by + 5 * u]], o.bow, 1.6 * u); }
  // head
  const hp = blobPts(300, hc, H);
  if (o.hat === "tophat" || o.hat === "cap" || o.hat === "hair") hatBehind(p, o, H, 300, hc, light, thick, ow, false);
  if (o.hat === "bowler" || o.hat === "bald" || o.hat === "beret") for (const sd of [-1, 1]) p.ell(300 + sd * 0.47 * W, hc - 0.02 * HH, 0.09 * W, 0.17 * HH, o.hair || "#2b2230", 1.6 * u);
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  p.inkRing(hp, ow, thick);
  if (o.beard) { const bp = ellPts(300, hc + 0.3 * HH, 0.42 * W, 0.26 * HH, 0, 180); p.poly(bp, o.beard, 2 * u); }
  if (o.hat === "bald") { p.arc(300 - 0.12 * W, crown + 0.12 * HH, 0.1 * W, 0.04 * HH, 200, 320, 3 * u, "rgba(255,255,255,.45)"); }
  else if (o.hat === "tophat" || o.hat === "cap" || o.hat === "hair") { if (!s.noHat) hatOn(p, o, hp, H, 300, hc, light, seed, 0, false); }
  const blush = s.blush || 0;
  if (blush > 0) for (const sd of [-1, 1]) p.ell(300 + sd * 0.27 * W, hc + 0.12 * HH, 0.12 * W, 0.06 * HH, `rgba(232,80,90,${Math.min(0.8, 0.45 * blush)})`, 0);
  const brim = o.hat === "bowler" || o.hat === "tophat" || o.hat === "beret";
  const lid = s.blink ? 1 : 0;
  faceFront(p, 300, hc, W, s.face || "neutral", 0, s.look || 0, lid, brim, skin, o.moustache, o.build === "stout");
  if (o.glasses) { for (const sd of [-1, 1]) p.ell(300 + sd * 13 * u, hc, 11 * u, 10 * u, null, 2.4 * u); p.stroke([[300 - 2 * u, hc], [300 + 2 * u, hc]], 2.4 * u); }
  if (o.monocle && !lid) {
    p.ell(300 + 13 * u, hc, 12 * u, 12 * u, null, 4.2 * u); // ink rim
    p.arc(300 + 13 * u, hc, 12 * u, 12 * u, 0, 360, 2.4 * u, "#e0b03a");
    p.stroke(curve([300 + 22 * u, hc + 8 * u], [300 + 36 * u, chin], [300 + 24 * u, chin + 0.35 * HH]), 1.6 * u, "#c99a2a");
  }
  if (!s.noHat) {
    if (o.hat === "bowler") BOWLER(p, 300, crown, W, HH, o.hatCol, o.hatBand, thick, ow);
    if (o.hat === "beret") { p.ell(300 - 0.04 * W, crown + 0.12 * HH, 0.5 * W, 0.16 * HH, o.hatCol, ow, 0, 360, -6); p.ell(300 + 0.02 * W, crown - 0.04 * HH, 0.04 * W, 0.05 * HH, o.hatCol, 2 * u); }
  }
  // hands in front + props
  for (const a of arms) if (a.P.f) drawArm(a);
  drawProp(p, s, arms, u, HH, chin, tcx);
}

function drawProp(p, s, arms, u, HH, chin, tcx) {
  const g = p.g, prop = s.prop; if (!prop) return;
  const hand = (i) => arms[i].pts[2];
  const txt = (t, x, y, size, col = INK, font = "Georgia") => { g.fillStyle = col; g.font = `900 ${size}px ${font}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y); };
  if (prop === "newspaper") {
    const y0 = chin - 0.1 * HH, w = 0.95 * HH, h = 0.78 * HH;
    p.poly(rrect(tcx - w, y0, tcx + w, y0 + h, 3), "#efe8d6", 2.4 * u);
    txt("LE JOURNAL", tcx, y0 + 0.12 * h, 0.17 * HH);
    p.stroke([[tcx - 0.85 * w, y0 + 0.22 * h], [tcx + 0.85 * w, y0 + 0.22 * h]], 1.6 * u);
    txt("LA TOUR", tcx, y0 + 0.36 * h, 0.12 * HH); txt("COÛTE CHER!", tcx, y0 + 0.5 * h, 0.12 * HH);
    g.fillStyle = "rgba(36,23,38,.35)"; for (let y = y0 + 0.62 * h; y < y0 + 0.92 * h; y += 0.07 * h) { g.fillRect(tcx - 0.85 * w, y, 0.8 * w, 0.025 * h); g.fillRect(tcx + 0.05 * w, y, 0.8 * w, 0.025 * h); }
    for (const sd of [-1, 1]) p.dot(tcx + sd * 0.9 * w, y0 + 0.55 * h, 5.5 * u);
  } else if (prop === "document") {
    const [hx, hy] = hand(0), x0 = hx - 2 * u, y0 = hy - 0.5 * HH;
    p.poly([[x0, y0], [x0 + 0.48 * HH, y0], [x0 + 0.48 * HH, y0 + 0.62 * HH], [x0, y0 + 0.62 * HH]], "#fbf6ea", 1.8 * u);
    g.fillStyle = "rgba(36,23,38,.4)"; for (let k = 0; k < 5; k++) g.fillRect(x0 + 0.06 * HH, y0 + 0.08 * HH + k * 0.07 * HH, 0.36 * HH, 0.025 * HH);
    if (s.stamped) { g.save(); g.translate(x0 + 0.24 * HH, y0 + 0.5 * HH); g.rotate(-0.2); g.strokeStyle = "#c8323c"; g.lineWidth = 2.2 * u; g.strokeRect(-0.2 * HH, -0.06 * HH, 0.4 * HH, 0.12 * HH); txt("OFICIAL", 0, 1, 0.08 * HH, "#c8323c"); g.restore(); }
    p.dot(hx, hy, 5.5 * u);
  } else if (prop === "briefcase") {
    const [hx, hy] = hand(1);
    p.poly(rrect(hx - 0.3 * HH, hy + 6 * u, hx + 0.3 * HH, hy + 6 * u + 0.42 * HH, 3 * u), "#6b3f22", 2.2 * u);
    p.arc(hx, hy + 5 * u, 7 * u, 6 * u, 180, 360, 2.4 * u);
    p.poly(rrect(hx - 4 * u, hy + 0.12 * HH, hx + 4 * u, hy + 0.12 * HH + 6 * u, 1), "#d9a72b", 1.2 * u);
    p.dot(hx, hy, 5.5 * u);
  } else if (prop === "envelope") {
    const [hx, hy] = hand(1), w = 0.26 * HH, h = 0.17 * HH;
    p.g.save(); p.g.translate(hx, hy - h * 0.4); p.g.rotate(-0.12);
    p.poly([[-w, -h], [w, -h], [w, h], [-w, h]], "#efe1b0", 1.8 * u);
    p.stroke([[-w, -h], [0, 0.15 * h], [w, -h]], 1.4 * u);
    p.poly([[-0.7 * w, -1.5 * h], [-0.1 * w, -1.5 * h], [-0.1 * w, -h], [-0.7 * w, -h]], "#86c47a", 1.2 * u);
    p.poly([[0.05 * w, -1.6 * h], [0.65 * w, -1.6 * h], [0.65 * w, -h], [0.05 * w, -h]], "#86c47a", 1.2 * u);
    p.g.restore();
    p.dot(hx, hy, 5.5 * u);
  }
}

// ---- public API used by main.js ----
export function drawChar(g, spec) {
  const o = OUTFITS[spec.who];
  const p = new Pen(g);
  figure(p, o, { ...spec, seed: spec.seed ?? ({ lustig: 5, poisson: 9, d1: 2, d2: 4, d3: 6, d4: 8, d5: 10 }[spec.who] || 3) });
}

export function specKey(s) {
  return [s.who, s.face, s.arms?.join('/'), s.blink ? 1 : 0, (s.look || 0).toFixed(1), s.prop || '', s.stamped ? 1 : 0, (s.blush || 0).toFixed(1), (s.walk || 0).toFixed(1), s.noHat ? 1 : 0].join('|');
}
