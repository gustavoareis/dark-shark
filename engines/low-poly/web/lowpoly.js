// Low-poly kit: flat-shaded materials, primitives, the cast (kid + variants, animals, faces on objects) and props.
// Everything is built from three.js primitives with flatShading, no textures except canvas signs/screens.
// Units: metres. The kid is ~1.3 m tall with a big head (reference proportions).
import * as THREE from 'three';

// ---------- materials ----------
const matCache = new Map();
export function M(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!o.unique && matCache.has(k)) return matCache.get(k);
  const { unique, ei, ...rest } = o;
  const m = new THREE.MeshLambertMaterial({ color, flatShading: true, ...rest });
  if (o.emissive) m.emissiveIntensity = ei ?? 1;
  if (!unique) matCache.set(k, m);
  return m;
}
export const glow = (color, op = 1) => new THREE.MeshBasicMaterial({ color, transparent: op < 1, opacity: op, depthWrite: op >= 1 });

// ---------- primitives (all return the mesh, already added to parent) ----------
export function mesh(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scl) {
  const m = new THREE.Mesh(geo, typeof mat === 'string' || typeof mat === 'number' ? M(mat) : mat);
  m.position.set(...pos); m.rotation.set(...rot); if (scl) (Array.isArray(scl) ? m.scale.set(...scl) : m.scale.setScalar(scl));
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
export const box = (p, w, h, d, c, pos, rot) => mesh(p, new THREE.BoxGeometry(w, h, d), c, pos, rot);
export const ico = (p, r, c, pos, rot, detail = 1, scl) => mesh(p, new THREE.IcosahedronGeometry(r, detail), c, pos, rot, scl);
export const cyl = (p, rt, rb, h, c, pos, rot, seg = 8) => mesh(p, new THREE.CylinderGeometry(rt, rb, h, seg), c, pos, rot);
export const cone = (p, r, h, c, pos, rot, seg = 8) => mesh(p, new THREE.ConeGeometry(r, h, seg), c, pos, rot);
export const torus = (p, r, t, c, pos, rot, seg = 10) => mesh(p, new THREE.TorusGeometry(r, t, 6, seg), c, pos, rot);
export function group(parent, pos = [0, 0, 0], rot = [0, 0, 0]) { const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); parent.add(g); return g; }

// cylinder whose bottom edge is zig-zag (the torn shirt/shorts hem of the reference look)
export function jagCyl(rt, rb, h, seg = 12, tooth = 0.03) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, false);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getY(i) + h / 2) > 1e-4) continue;
    const a = Math.atan2(p.getX(i), p.getZ(i));
    const k = Math.round(((a + Math.PI) / (2 * Math.PI)) * seg) % 2;
    if (Math.hypot(p.getX(i), p.getZ(i)) > 1e-4 && k) p.setY(i, p.getY(i) + tooth);
  }
  g.computeVertexNormals(); return g;
}

// canvas texture plane (signs, screens, posters). draw(ctx, w, h) paints it; returns mesh with .redraw(fn)
export function canvasPlane(parent, w, h, draw, pos = [0, 0, 0], rot = [0, 0, 0], px = 512, o = {}) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const mat = o.lit ? new THREE.MeshLambertMaterial({ map: t, transparent: !!o.alpha }) : new THREE.MeshBasicMaterial({ map: t, transparent: !!o.alpha, toneMapped: false });
  const m = mesh(parent, new THREE.PlaneGeometry(w, h), mat, pos, rot);
  m.castShadow = false;
  m.redraw = (fn) => { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); fn(g, c.width, c.height); t.needsUpdate = true; };
  m.redraw(draw); return m;
}
export const FONT = '"Poppins", "Segoe UI", "Arial", sans-serif';
export function textSign(g, w, h, text, { bg = '#f6e7b4', fg = '#7a2418', border = '#7a2418', weight = 800, size } = {}) {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = Math.max(6, w * 0.02); g.strokeRect(g.lineWidth / 2 + 6, g.lineWidth / 2 + 6, w - g.lineWidth - 12, h - g.lineWidth - 12); }
  const lines = String(text).split('\n'); const fs = size || Math.min(h / (lines.length + 0.6), w / (Math.max(...lines.map((l) => l.length)) * 0.62));
  g.fillStyle = fg; g.font = `${weight} ${fs}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * fs * 1.05));
}

// ---------- palette (sampled from the reference frames) ----------
export const C = {
  skin: '#e9bb93', skinDark: '#b07a52', hair: '#6a3d1e', hairGray: '#b9b9b9', shirt: '#f2c12e', shorts: '#2f63b3', shoe: '#4a2a18',
  eye: '#111111', mouth: '#7b1d22', brow: '#4b2a17', white: '#f4f4f0', black: '#1b1b1f',
  grass: '#7ccf5a', sky: '#7fc2ee', wall: '#d9c3a0', floor: '#b7875a', wood: '#8a5a32', red: '#c9443a', roof: '#c85a3c',
  space: '#0b1030', purple: '#5b2db8', wizard: '#5a2fc2', star: '#f6d23a', pink: '#f29ab1', cow: '#f3f1ee', pig: '#f2a2b3',
};

// ---------- the kid (protagonist) and other people ----------
// opts: shirt, shorts, skin, hair ('short'|'long'|'bun'|'bald'|'curly'), hairColor, scale, hat, glasses, mustache, bowtie, monocle
export function makeKid(parent, opts = {}) {
  const o = { shirt: C.shirt, shorts: C.shorts, skin: C.skin, hair: 'short', hairColor: C.hair, shoe: C.shoe, scale: 1, ...opts };
  const root = group(parent); root.scale.setScalar(o.scale);
  const body = group(root);                         // bob/lean pivot at the feet
  // legs (pivot at hip)
  const legL = group(body, [0.09, 0.5, 0]), legR = group(body, [-0.09, 0.5, 0]);
  for (const L of [legL, legR]) {
    cyl(L, 0.05, 0.05, 0.44, o.skin, [0, -0.22, 0]);
    box(L, 0.12, 0.08, 0.2, o.shoe, [0, -0.45, 0.03]);
  }
  // shorts + shirt (jagged hems)
  mesh(body, jagCyl(0.165, 0.19, 0.2, 12, 0.03), o.shorts, [0, 0.56, 0]);
  const torso = group(body, [0, 0.66, 0]);          // lean pivot at the waist
  mesh(torso, jagCyl(0.155, 0.2, 0.38, 12, 0.035), o.shirt, [0, 0.19, 0]);
  if (o.tie) box(torso, 0.05, 0.2, 0.02, o.tie, [0, 0.24, 0.17], [0.08, 0, 0]);
  if (o.coat) { mesh(torso, jagCyl(0.17, 0.23, 0.46, 12, 0.0), o.coat, [0, 0.15, 0]); }
  if (o.bowtie) { cone(torso, 0.04, 0.07, o.bowtie, [-0.035, 0.37, 0.15], [0, 0, Math.PI / 2], 4); cone(torso, 0.04, 0.07, o.bowtie, [0.035, 0.37, 0.15], [0, 0, -Math.PI / 2], 4); }
  // arms (pivot at the shoulder; rotation.z raises sideways, rotation.x swings forward)
  const armL = group(torso, [0.205, 0.31, 0]), armR = group(torso, [-0.205, 0.31, 0]);
  for (const [A, s] of [[armL, 1], [armR, -1]]) {
    ico(A, 0.085, o.sleeve || o.coat || o.shirt, [0, -0.01, 0], [0, 0, 0], 1);
    const fore = group(A, [0, 0, 0]);
    cyl(fore, 0.042, 0.042, 0.36, o.skin, [0, -0.2, 0]);
    ico(fore, 0.058, o.skin, [0, -0.4, 0], [0, 0, 0], 1);
    A.userData.hand = [0, -0.4, 0];
  }
  // head (pivot at the neck)
  const head = group(torso, [0, 0.4, 0]);
  const skull = ico(head, 0.235, o.skin, [0, 0.21, 0], [0, 0, 0], 2);
  // face: eyes, brows, nose, mouth on the +z side
  const face = group(head, [0, 0.21, 0]);
  const eyeL = ico(face, 0.036, C.eye, [0.08, 0.02, 0.215], [0, 0, 0], 1, [1, 1, 0.6]);
  const eyeR = ico(face, 0.036, C.eye, [-0.08, 0.02, 0.215], [0, 0, 0], 1, [1, 1, 0.6]);
  const lidL = box(face, 0.08, 0.012, 0.02, C.eye, [0.08, 0.02, 0.228]), lidR = box(face, 0.08, 0.012, 0.02, C.eye, [-0.08, 0.02, 0.228]);
  const browL = box(face, 0.085, 0.02, 0.02, C.brow, [0.085, 0.1, 0.205]), browR = box(face, 0.085, 0.02, 0.02, C.brow, [-0.085, 0.1, 0.205]);
  ico(face, 0.03, o.skin, [0, -0.025, 0.235], [0, 0, 0], 1);
  const mouth = box(face, 0.075, 0.05, 0.03, C.mouth, [0, -0.1, 0.212]);
  // hair
  const hairG = group(head, [0, 0.21, 0]);
  const hc = o.hairColor;
  if (o.hair === 'short' || o.hair === 'long' || o.hair === 'bun') {
    mesh(hairG, new THREE.SphereGeometry(0.252, 12, 7, 0, Math.PI * 2, 0, 1.38), hc, [0, 0.0, -0.005], [-0.3, 0, 0]);   // dome down to the brows, lower at the back
    if (o.hair === 'long') mesh(hairG, new THREE.CylinderGeometry(0.24, 0.28, 0.36, 10, 1, true, Math.PI * 0.62, Math.PI * 1.76), hc, [0, -0.14, -0.02]);
    if (o.hair === 'bun') ico(hairG, 0.1, hc, [0, 0.2, -0.16], [0, 0, 0], 1);
  } else if (o.hair === 'curly') {
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; ico(hairG, 0.085, hc, [Math.sin(a) * 0.19, 0.13 + 0.05 * Math.cos(a * 3), Math.cos(a) * 0.17 - 0.03]); }
    ico(hairG, 0.12, hc, [0, 0.21, -0.02]);
  }
  const acc = group(head, [0, 0.21, 0]);
  const rig = { root, body, torso, head, face, armL, armR, legL, legR, eyeL, eyeR, lidL, lidR, browL, browR, mouth, acc, skull, o };
  if (o.hat) addHat(rig, o.hat);
  if (o.glasses) addGlasses(rig, o.glasses);
  if (o.mustache) box(face, 0.16, 0.035, 0.03, o.mustacheColor || C.brow, [0, -0.06, 0.225]);
  if (o.monocle) { torus(face, 0.045, 0.008, '#d8b23a', [-0.08, 0.02, 0.235]); }
  pose(rig, {});
  return rig;
}

export function addHat(rig, kind, color) {
  const a = rig.acc; const g = group(a); g.name = 'hat:' + kind;
  if (kind === 'wizard') {
    cyl(g, 0.38, 0.38, 0.025, color || C.wizard, [0, 0.2, 0], [-0.12, 0, 0], 12);
    const c = cone(g, 0.25, 0.58, color || C.wizard, [0, 0.49, -0.04], [-0.2, 0, 0], 10);
    for (const [x, y, z] of [[0.08, 0.32, 0.17], [-0.1, 0.42, 0.1], [0.03, 0.58, 0.04], [0.12, 0.25, -0.05], [-0.06, 0.66, -0.07]]) ico(g, 0.035, C.star, [x, y, z], [0, 0, 0], 0);
    ico(g, 0.05, C.star, [0, 0.72, -0.15], [0, 0, 0], 0);
  } else if (kind === 'crown') {
    cyl(g, 0.2, 0.2, 0.09, '#f2c230', [0, 0.22, 0], [-0.1, 0, 0], 10);
    for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; cone(g, 0.045, 0.12, '#f2c230', [Math.sin(t) * 0.19, 0.31, Math.cos(t) * 0.19], [-0.1, 0, 0], 4); }
    ico(g, 0.03, '#d23b3b', [0, 0.23, 0.2]);
  } else if (kind === 'tophat') {
    cyl(g, 0.3, 0.3, 0.02, C.black, [0, 0.19, 0], [-0.08, 0, 0], 12); cyl(g, 0.19, 0.19, 0.3, C.black, [0, 0.35, -0.01], [-0.08, 0, 0], 12); cyl(g, 0.195, 0.195, 0.05, '#b8262b', [0, 0.23, 0], [-0.08, 0, 0], 12);
  } else if (kind === 'chef') {
    cyl(g, 0.21, 0.21, 0.12, C.white, [0, 0.22, 0], [-0.1, 0, 0], 10); for (const [x, z] of [[0.09, 0], [-0.09, 0], [0, 0.08], [0, -0.08]]) ico(g, 0.12, C.white, [x, 0.36, z], [0, 0, 0], 1);
  } else if (kind === 'cap') {
    mesh(g, new THREE.SphereGeometry(0.245, 10, 5, 0, Math.PI * 2, 0, 1.3), color || '#d23b3b', [0, 0.03, 0], [-0.2, 0, 0]); box(g, 0.26, 0.02, 0.18, color || '#d23b3b', [0, 0.13, 0.25], [-0.15, 0, 0]);
  } else if (kind === 'laurel') {
    for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; if (Math.abs(Math.sin(t)) < 0.15 && Math.cos(t) > 0) continue; ico(g, 0.045, '#3f8a3a', [Math.sin(t) * 0.235, 0.12, Math.cos(t) * 0.235], [0, 0, 0], 0, [1, 0.6, 1]); }
  } else if (kind === 'party') {
    cone(g, 0.12, 0.3, color || '#e94c8b', [0, 0.36, 0], [0, 0, 0.15], 8); ico(g, 0.035, C.star, [0.022, 0.52, 0]);
  }
  return g;
}
export function addGlasses(rig, kind = 'round') {
  const f = rig.face; const g = group(f); g.name = 'glasses';
  if (kind === 'sun') { box(g, 0.13, 0.07, 0.02, C.black, [0.08, 0.02, 0.232]); box(g, 0.13, 0.07, 0.02, C.black, [-0.08, 0.02, 0.232]); box(g, 0.06, 0.015, 0.02, C.black, [0, 0.04, 0.236]); }
  else { torus(g, 0.052, 0.01, C.black, [0.08, 0.02, 0.232]); torus(g, 0.052, 0.01, C.black, [-0.08, 0.02, 0.232]); box(g, 0.06, 0.012, 0.012, C.black, [0, 0.025, 0.236]); }
  return g;
}
export function removeAcc(rig, name) { for (const c of [...rig.acc.children, ...rig.face.children]) if (c.name && c.name.startsWith(name)) c.parent.remove(c); }

// ---------- pose ----------
// p: { armL:[raise,fwd], armR:[raise,fwd], walk: phase (radians) | undefined, lean, tilt, turn, face:'neutral'|..., blink, talk:0..1, bob, squash, jump }
// raise: 0 = arm down, 1 = arm horizontal, 1.8 = arm up. fwd: swing forward (radians).
export const ARMS = {
  down: [[0.1, 0], [0.1, 0]], hips: [[0.6, -0.3], [0.6, -0.3]], wave: [[0.1, 0], [2.4, 0.1]], up: [[2.6, 0], [2.6, 0]], cheer: [[2.3, 0.1], [2.3, 0.1]],
  point: [[0.1, 0], [1.2, 1.2]], hold: [[0.35, 0.9], [0.35, 0.9]], shrug: [[0.9, 0.5], [0.9, 0.5]], tpose: [[1.5, 0], [1.5, 0]], think: [[0.1, 0], [0.5, 2.2]],
  facepalm: [[0.1, 0], [0.3, 2.6]], fwd: [[0.1, 1.5], [0.1, 1.5]], cover: [[0.4, 2.4], [0.4, 2.4]],
};
export const FACES = {
  //        mouth h, mouth w, mouth y, brow tilt, brow y, eye scaleY, eye size
  neutral: [0.022, 0.075, -0.1, 0, 0.1, 1, 1],
  open: [0.06, 0.075, -0.105, 0, 0.11, 1, 1],
  shock: [0.1, 0.085, -0.115, -0.25, 0.13, 1, 1.2],
  happy: [0.045, 0.11, -0.1, 0, 0.12, 0.55, 1],
  angry: [0.03, 0.085, -0.105, 0.4, 0.085, 1, 1],
  sad: [0.02, 0.06, -0.11, -0.4, 0.105, 0.9, 1],
  worried: [0.035, 0.07, -0.11, -0.3, 0.11, 1, 1],
  sleep: [0.02, 0.05, -0.105, 0, 0.09, 0.1, 1],
  smug: [0.022, 0.09, -0.1, 0.2, 0.095, 0.5, 1],
  dizzy: [0.05, 0.06, -0.11, -0.2, 0.12, 1, 0.7],
};
export function pose(rig, p = {}) {
  const arms = typeof p.arms === 'string' ? ARMS[p.arms] : p.arms || ARMS.down;
  const [aL, aR] = arms;
  rig.armL.rotation.set(-(aL[1] || 0), 0, aL[0]);
  rig.armR.rotation.set(-(aR[1] || 0), 0, -aR[0]);
  // walk cycle
  if (p.walk !== undefined) {
    const s = Math.sin(p.walk), amp = p.stride ?? 0.55;
    rig.legL.rotation.x = s * amp; rig.legR.rotation.x = -s * amp;
    if (!p.arms) { rig.armL.rotation.x = -s * amp * 0.8; rig.armR.rotation.x = s * amp * 0.8; }
    rig.body.position.y = Math.abs(Math.cos(p.walk)) * 0.035;
  } else { rig.legL.rotation.x = p.legL || 0; rig.legR.rotation.x = p.legR || 0; rig.body.position.y = 0; }
  if (p.sit) { rig.legL.rotation.x = rig.legR.rotation.x = -1.45; rig.body.position.y = -0.04; }
  rig.body.position.y += (p.bob || 0) + (p.jump || 0);
  rig.torso.rotation.set(p.lean || 0, 0, p.sway || 0);
  rig.head.rotation.set(p.nod || 0, p.turn || 0, p.tilt || 0);
  const sq = p.squash || 0; rig.body.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
  // face
  const F = FACES[p.face || 'neutral'] || FACES.neutral;
  let mh = F[0]; if (p.talk) mh = Math.max(mh, 0.02 + 0.05 * p.talk);
  rig.mouth.scale.set(F[1] / 0.075, mh / 0.05, 1); rig.mouth.position.y = F[2];
  rig.browL.rotation.z = F[3]; rig.browR.rotation.z = -F[3]; rig.browL.position.y = rig.browR.position.y = F[4];
  const blink = p.blink ? 0.1 : F[5];
  for (const e of [rig.eyeL, rig.eyeR]) e.scale.set(F[6], F[6] * blink, 0.6);
  rig.lidL.visible = rig.lidR.visible = blink < 0.3;
  for (const e of [rig.eyeL, rig.eyeR]) e.visible = blink >= 0.3;
}

// ---------- googly face for any object (toilets, printers, coffee grinders, planets...) ----------
// returns {g, set(expr, blink)}; place it with pos on the object's front (+z). size ~ eye radius
export function addFace(parent, { pos = [0, 0, 0], size = 0.12, gap = 2.6, pupil = 0.55, mouth = true, brows = true, rot = [0, 0, 0], white = C.white } = {}) {
  const g = group(parent, pos, rot);
  const eyes = [-1, 1].map((s) => {
    const e = group(g, [s * size * gap / 2, 0, 0]);
    ico(e, size, white, [0, 0, 0], [0, 0, 0], 1, [1, 1, 0.5]);
    const pu = ico(e, size * pupil, C.eye, [0, 0, size * 0.42], [0, 0, 0], 1, [1, 1, 0.5]);
    return { e, pu };
  });
  const br = brows ? [-1, 1].map((s) => box(g, size * 1.6, size * 0.3, size * 0.3, C.brow, [s * size * gap / 2, size * 1.35, 0.02])) : [];
  const mo = mouth ? box(g, size * 1.6, size * 0.5, size * 0.3, C.mouth, [0, -size * 1.7, 0]) : null;
  const set = (expr = 'neutral', blink = false, look = [0, 0]) => {
    const F = FACES[expr] || FACES.neutral;
    eyes.forEach(({ e, pu }) => { e.scale.set(1, blink ? 0.12 : F[5], 1); pu.position.x = look[0] * size * 0.3; pu.position.y = look[1] * size * 0.3; });
    br.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * F[3]; });
    if (mo) mo.scale.set(F[1] / 0.075, F[0] / 0.03, 1);
  };
  set(); return { g, set, eyes, brows: br, mouth: mo };
}

// ---------- animals ----------
export function makeCow(parent, pos = [0, 0, 0], s = 1) {
  const g = group(parent, pos); g.scale.setScalar(s);
  box(g, 0.9, 0.55, 0.5, C.cow, [0, 0.75, 0]);
  box(g, 0.3, 0.25, 0.02, C.black, [0.12, 0.85, 0.255]); box(g, 0.2, 0.2, 0.02, C.black, [-0.25, 0.7, -0.255]); box(g, 0.02, 0.2, 0.25, C.black, [0.455, 0.8, 0.05]);
  const head = group(g, [0.5, 0.95, 0]);
  box(head, 0.36, 0.36, 0.36, C.cow, [0.1, 0, 0]); box(head, 0.1, 0.2, 0.3, '#f1a7b5', [0.3, -0.08, 0]);
  ico(head, 0.035, C.eye, [0.29, 0.08, 0.1], [0, 0, 0], 0); ico(head, 0.035, C.eye, [0.29, 0.08, -0.1], [0, 0, 0], 0);
  cone(head, 0.04, 0.12, '#e8dccb', [0.05, 0.22, 0.15], [0, 0, -0.3], 5); cone(head, 0.04, 0.12, '#e8dccb', [0.05, 0.22, -0.15], [0, 0, -0.3], 5);
  const legs = [[0.32, 0.17], [0.32, -0.17], [-0.32, 0.17], [-0.32, -0.17]].map(([x, z]) => { const l = group(g, [x, 0.5, z]); box(l, 0.12, 0.5, 0.12, C.cow, [0, -0.25, 0]); box(l, 0.13, 0.08, 0.13, C.black, [0, -0.47, 0]); return l; });
  return { g, head, legs };
}
export function makePig(parent, pos = [0, 0, 0], s = 1) {
  const g = group(parent, pos); g.scale.setScalar(s);
  ico(g, 0.32, C.pig, [0, 0.42, 0], [0, 0, 0], 1, [1.25, 1, 1]);
  const head = group(g, [0.36, 0.52, 0]);
  ico(head, 0.22, C.pig, [0, 0, 0], [0, 0, 0], 1);
  cyl(head, 0.09, 0.09, 0.08, '#e98aa0', [0.2, -0.03, 0], [0, 0, Math.PI / 2], 10);
  ico(head, 0.02, '#8a3d4d', [0.245, -0.01, 0.035], [0, 0, 0], 0); ico(head, 0.02, '#8a3d4d', [0.245, -0.01, -0.035], [0, 0, 0], 0);
  ico(head, 0.04, C.eye, [0.15, 0.08, 0.1], [0, 0, 0], 1); ico(head, 0.04, C.eye, [0.15, 0.08, -0.1], [0, 0, 0], 1);
  cone(head, 0.06, 0.1, '#e98aa0', [-0.02, 0.2, 0.1], [0.4, 0, 0], 4); cone(head, 0.06, 0.1, '#e98aa0', [-0.02, 0.2, -0.1], [-0.4, 0, 0], 4);
  const legs = [[0.2, 0.13], [0.2, -0.13], [-0.2, 0.13], [-0.2, -0.13]].map(([x, z]) => { const l = group(g, [x, 0.2, z]); cyl(l, 0.055, 0.055, 0.2, C.pig, [0, -0.1, 0]); box(l, 0.09, 0.04, 0.09, '#6e2f39', [0, -0.2, 0]); return l; });
  return { g, head, legs };
}
export function makeCat(parent, pos = [0, 0, 0], s = 1, color = '#e98a2c') {
  const g = group(parent, pos); g.scale.setScalar(s);
  ico(g, 0.26, color, [0, 0.38, -0.12], [0, 0, 0], 1, [0.9, 0.9, 1.3]);
  const head = group(g, [0, 0.62, 0.18]);
  ico(head, 0.25, color, [0, 0, 0], [0, 0, 0], 1);
  for (const s2 of [-1, 1]) { cone(head, 0.08, 0.16, color, [s2 * 0.14, 0.22, 0], [0, 0, -s2 * 0.3], 4); ico(head, 0.075, '#7fd14a', [s2 * 0.09, 0.04, 0.2], [0, 0, 0], 1); box(head, 0.02, 0.07, 0.02, C.eye, [s2 * 0.09, 0.04, 0.27]); }
  ico(head, 0.03, '#e77b8f', [0, -0.04, 0.245], [0, 0, 0], 0);
  const tail = group(g, [0, 0.4, -0.42]); cyl(tail, 0.04, 0.04, 0.45, color, [0, 0.2, 0], [-0.3, 0, 0], 6);
  const legs = [[0.1, 0.05], [-0.1, 0.05], [0.1, -0.28], [-0.1, -0.28]].map(([x, z]) => { const l = group(g, [x, 0.25, z]); cyl(l, 0.045, 0.045, 0.25, color, [0, -0.12, 0]); return l; });
  return { g, head, tail, legs };
}
export function makeBird(parent, pos = [0, 0, 0], s = 1, color = '#8f97a3') {
  const g = group(parent, pos); g.scale.setScalar(s);
  ico(g, 0.3, color, [0, 0.42, 0], [0, 0, 0], 1, [1, 1.15, 1]);
  ico(g, 0.2, '#6f9e8f', [0, 0.62, 0.05], [0, 0, 0], 1, [1.2, 0.6, 1.1]);
  const head = group(g, [0, 0.78, 0.05]);
  ico(head, 0.18, color, [0, 0, 0], [0, 0, 0], 1);
  cone(head, 0.05, 0.12, '#f0a030', [0, -0.02, 0.2], [Math.PI / 2, 0, 0], 5);
  const face = addFace(head, { pos: [0, 0.05, 0.14], size: 0.055, gap: 2.4, mouth: false, brows: false });
  const wings = [-1, 1].map((sd) => { const w = group(g, [sd * 0.27, 0.5, 0]); ico(w, 0.16, color, [sd * 0.03, -0.05, 0], [0, 0, 0], 1, [0.4, 1, 0.8]); return w; });
  for (const sd of [-1, 1]) { cyl(g, 0.02, 0.02, 0.15, '#f0a030', [sd * 0.08, 0.08, 0.02]); box(g, 0.07, 0.02, 0.09, '#f0a030', [sd * 0.08, 0.01, 0.05]); }
  return { g, head, face, wings };
}

export function makePenguin(parent, pos = [0, 0, 0], s = 1) {
  const g = group(parent, pos); g.scale.setScalar(s);
  const body = group(g);
  ico(body, 0.26, '#1f2430', [0, 0.36, 0], [0, 0, 0], 1, [1, 1.35, 0.95]);
  ico(body, 0.2, C.white, [0, 0.33, 0.14], [0, 0, 0], 1, [1, 1.3, 0.8]);
  cone(body, 0.05, 0.12, '#f39a1e', [0, 0.56, 0.24], [Math.PI / 2, 0, 0], 5);
  for (const sd of [-1, 1]) { ico(body, 0.035, C.eye, [sd * 0.07, 0.63, 0.19], [0, 0, 0], 1); box(body, 0.1, 0.03, 0.14, '#f39a1e', [sd * 0.08, 0.015, 0.05]); }
  const wings = [-1, 1].map((sd) => { const wg = group(body, [sd * 0.24, 0.45, 0]); ico(wg, 0.13, '#1f2430', [sd * 0.02, -0.1, 0], [0, 0, 0], 1, [0.3, 1, 0.6]); return wg; });
  return { g, body, wings };
}
export function makeOctopus(parent, pos = [0, 0, 0], s = 1, color = '#a35bd6') {
  const g = group(parent, pos); g.scale.setScalar(s);
  const head = group(g, [0, 0.75, 0]);
  const skull = ico(head, 0.42, color, [0, 0.1, 0], [0, 0, 0], 2, [1, 1.15, 1]);
  const face = addFace(head, { pos: [0, 0.05, 0.36], size: 0.09, gap: 2.8 });
  const arms = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2, root = group(g, [Math.sin(a) * 0.28, 0.42, Math.cos(a) * 0.28], [0, a, 0]);
    let p = root; const segs = [];
    for (let k = 0; k < 4; k++) { const sg = group(p, k ? [0, 0, 0.17] : [0, 0, 0]); cyl(sg, 0.08 - k * 0.015, 0.09 - k * 0.015, 0.2, color, [0, 0, 0.08], [Math.PI / 2, 0, 0], 6); segs.push(sg); p = sg; }
    arms.push({ root, segs });
  }
  return { g, head, skull, face, arms, curl: (f, amp = 0.35, ph = 0) => arms.forEach(({ segs }, i) => segs.forEach((sg, k) => { sg.rotation.x = (k ? 0.35 : 0.6) + amp * Math.sin(f * 0.12 + i * 0.8 + k * 0.7 + ph); })) };
}
export function fridge(parent, pos = [0, 0, 0], rot = 0, c = '#eef2f4') {
  const g = group(parent, pos, [0, rot, 0]);
  box(g, 1.0, 2.0, 0.85, c, [0, 1.0, 0]);
  const door = group(g, [-0.5, 0, 0.43]);
  box(door, 1.0, 1.3, 0.08, c, [0.5, 1.33, 0.04]); box(door, 0.06, 0.45, 0.06, '#9aa3ab', [0.9, 1.25, 0.11]);
  const low = box(g, 1.0, 0.62, 0.08, c, [0, 0.33, 0.47]); box(g, 0.06, 0.3, 0.06, '#9aa3ab', [0.4, 0.42, 0.53]);
  const face = addFace(door, { pos: [0.5, 1.45, 0.1], size: 0.11, gap: 2.8 });
  return { g, door, face, low };
}
export function umbrella(parent, pos = [0, 0, 0], rot = [0, 0, 0], c = '#e03a5a') {
  const g = group(parent, pos, rot);
  cyl(g, 0.015, 0.015, 1.0, '#3a2a1a', [0, 0.5, 0]); torus(g, 0.06, 0.015, '#3a2a1a', [0.06, 0, 0], [0, 0, 0], 8);
  const top = cone(g, 0.6, 0.3, c, [0, 1.05, 0], [0, 0, 0], 8); return g;
}
export function fish(parent, pos = [0, 0, 0], s = 1, c = '#f08a24') { const g = group(parent, pos); g.scale.setScalar(s); ico(g, 0.12, c, [0, 0, 0], [0, 0, 0], 1, [1.4, 1, 0.6]); cone(g, 0.08, 0.12, c, [-0.2, 0, 0], [0, 0, Math.PI / 2], 4); ico(g, 0.02, C.eye, [0.1, 0.03, 0.06], [0, 0, 0], 0); return g; }
export function beret(parent, pos = [0, 0.2, 0], c = '#c0303a') { const g = group(parent.acc || parent, pos); g.name = 'hat:beret'; mesh(g, new THREE.CylinderGeometry(0.24, 0.2, 0.06, 12), c, [0.03, 0.02, 0], [0, 0, 0.18]); cyl(g, 0.01, 0.01, 0.05, c, [0.04, 0.07, 0]); return g; }

// ---------- props ----------
export function tree(p, pos = [0, 0, 0], s = 1, leaf = '#4cae4f') { const g = group(p, pos); g.scale.setScalar(s); cyl(g, 0.12, 0.16, 1.2, C.wood, [0, 0.6, 0]); ico(g, 0.75, leaf, [0, 1.75, 0], [0, 0.4, 0], 0); return g; }
export function palm(p, pos = [0, 0, 0], s = 1) { const g = group(p, pos); g.scale.setScalar(s); for (let i = 0; i < 5; i++) cyl(g, 0.11 - i * 0.01, 0.12 - i * 0.01, 0.6, '#9a6a3c', [i * 0.06, 0.3 + i * 0.55, 0], [0, 0, -0.1]); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; box(g, 1.1, 0.04, 0.3, '#3e9a43', [0.3 + Math.sin(a) * 0.45, 2.95, Math.cos(a) * 0.45], [0, -a + Math.PI / 2, -0.35]); } return g; }
export function bush(p, pos = [0, 0, 0], s = 1, c = '#46a84a') { const g = group(p, pos); g.scale.setScalar(s); ico(g, 0.45, c, [0, 0.35, 0], [0, 0.5, 0], 0); ico(g, 0.32, c, [0.4, 0.25, 0.1], [0, 0, 0], 0); return g; }
export function plant(p, pos = [0, 0, 0], s = 1) { const g = group(p, pos); g.scale.setScalar(s); cyl(g, 0.2, 0.15, 0.32, '#b8643a', [0, 0.16, 0]); ico(g, 0.32, '#3fa34a', [0, 0.55, 0], [0, 0, 0], 0); return g; }
export function cloud(p, pos = [0, 0, 0], s = 1) { const g = group(p, pos); g.scale.setScalar(s); for (const [x, y, r] of [[0, 0, 0.6], [0.6, -0.1, 0.45], [-0.6, -0.12, 0.45], [0.25, 0.3, 0.42]]) { const m = ico(g, r, '#ffffff', [x, y, 0], [0, 0, 0], 0); m.castShadow = false; } return g; }
export function rock(p, pos = [0, 0, 0], s = 1, c = '#8d8d94') { return ico(p, 0.5 * s, c, [pos[0], pos[1] + 0.25 * s, pos[2]], [0.3, 0.7, 0], 0, [1, 0.7, 1]); }
export function house(p, pos = [0, 0, 0], { w = 3, h = 2.4, d = 3, wall = '#e3c79a', roof = C.roof, rot = 0, door = '#8a4f2a' } = {}) {
  const g = group(p, pos, [0, rot, 0]);
  box(g, w, h, d, wall, [0, h / 2, 0]);
  const r = mesh(g, new THREE.CylinderGeometry(0.001, w * 0.78, h * 0.55, 4, 1), roof, [0, h + h * 0.27, 0], [0, Math.PI / 4, 0]); r.scale.set(1, 1, d / w);
  box(g, 0.7, 1.3, 0.06, door, [w * 0.18, 0.65, d / 2 + 0.02]);
  box(g, 0.7, 0.6, 0.06, '#8fc3e8', [-w * 0.22, h * 0.6, d / 2 + 0.02]);
  return g;
}
export function building(p, pos = [0, 0, 0], { w = 4, h = 10, d = 4, c = '#b48ad6', win = '#8fc3e8', rot = 0 } = {}) {
  const g = group(p, pos, [0, rot, 0]); box(g, w, h, d, c, [0, h / 2, 0]);
  for (let y = 1.2; y < h - 0.6; y += 1.4) for (let x = -w / 2 + 0.7; x < w / 2 - 0.3; x += 1.1) box(g, 0.6, 0.8, 0.05, win, [x, y, d / 2 + 0.02]);
  return g;
}
export function table(p, pos = [0, 0, 0], { w = 1.4, d = 0.8, h = 0.75, c = C.wood } = {}) { const g = group(p, pos); box(g, w, 0.08, d, c, [0, h, 0]); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(g, 0.07, h, 0.07, c, [x * (w / 2 - 0.08), h / 2, z * (d / 2 - 0.08)]); return g; }
export function chair(p, pos = [0, 0, 0], rot = 0, c = '#7a4a2a') { const g = group(p, pos, [0, rot, 0]); box(g, 0.5, 0.06, 0.5, c, [0, 0.46, 0]); box(g, 0.5, 0.55, 0.06, c, [0, 0.75, -0.22]); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(g, 0.05, 0.46, 0.05, c, [x * 0.21, 0.23, z * 0.21]); return g; }
export function sofa(p, pos = [0, 0, 0], rot = 0, c = '#2e9c8a') { const g = group(p, pos, [0, rot, 0]); box(g, 2.0, 0.42, 0.85, c, [0, 0.25, 0]); box(g, 2.0, 0.6, 0.22, c, [0, 0.62, -0.32]); box(g, 0.22, 0.55, 0.85, c, [0.9, 0.42, 0]); box(g, 0.22, 0.55, 0.85, c, [-0.9, 0.42, 0]); return g; }
export function bed(p, pos = [0, 0, 0], rot = 0) { const g = group(p, pos, [0, rot, 0]); box(g, 1.2, 0.35, 2.1, C.wood, [0, 0.18, 0]); box(g, 1.15, 0.18, 2.0, '#b8344a', [0, 0.44, 0.05]); box(g, 0.8, 0.14, 0.4, C.white, [0, 0.58, -0.75]); box(g, 1.2, 0.9, 0.1, C.wood, [0, 0.45, -1.05]); return g; }
export function tv(p, pos = [0, 0, 0], rot = 0, draw) {
  const g = group(p, pos, [0, rot, 0]);
  box(g, 1.0, 0.75, 0.6, '#2b2b33', [0, 0.375, 0]);
  const scr = canvasPlane(g, 0.78, 0.56, draw || ((x, w, h) => { const gr = x.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.7); gr.addColorStop(0, '#f6c6ff'); gr.addColorStop(1, '#b36fe0'); x.fillStyle = gr; x.fillRect(0, 0, w, h); }), [-0.04, 0.39, 0.305], [0, 0, 0], 256);
  cyl(g, 0.008, 0.008, 0.5, '#9a9aa2', [0.12, 0.95, 0], [0, 0, -0.45]); cyl(g, 0.008, 0.008, 0.5, '#9a9aa2', [-0.08, 0.95, 0], [0, 0, 0.45]);
  ico(g, 0.025, '#d23b3b', [0.42, 0.15, 0.31], [0, 0, 0], 0);
  return { g, screen: scr };
}
export function wallClock(p, pos = [0, 0, 0], rot = [0, 0, 0], r = 0.35) {
  const g = group(p, pos, rot);
  cyl(g, r, r, 0.06, C.white, [0, 0, 0], [Math.PI / 2, 0, 0], 20); torus(g, r, 0.025, '#3a2a5a', [0, 0, 0.03], [0, 0, 0], 24);
  const hh = group(g, [0, 0, 0.05]); box(hh, 0.03, r * 0.5, 0.02, C.black, [0, r * 0.25, 0]);
  const mh = group(g, [0, 0, 0.06]); box(mh, 0.022, r * 0.8, 0.02, C.black, [0, r * 0.4, 0]);
  return { g, set: (hours) => { hh.rotation.z = -(hours / 12) * Math.PI * 2; mh.rotation.z = -(hours % 1) * Math.PI * 2; } };
}
export function car(p, pos = [0, 0, 0], rot = 0, c = '#2f63b3') {
  const g = group(p, pos, [0, rot, 0]);
  box(g, 1.9, 0.55, 1.0, c, [0, 0.5, 0]); box(g, 1.1, 0.45, 0.92, c, [-0.1, 0.98, 0]); box(g, 1.0, 0.36, 0.94, '#9fd0ef', [-0.1, 0.98, 0]);
  for (const [x, z] of [[0.6, 0.5], [0.6, -0.5], [-0.6, 0.5], [-0.6, -0.5]]) cyl(g, 0.22, 0.22, 0.16, C.black, [x, 0.24, z], [Math.PI / 2, 0, 0], 10);
  return g;
}
export function planet(p, pos = [0, 0, 0], r = 1, kind = 'earth') {
  const g = group(p, pos);
  if (kind === 'earth') {
    const geo = new THREE.IcosahedronGeometry(r, 2); const col = []; const P = geo.attributes.position;
    for (let i = 0; i < P.count; i += 3) { const y = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3, x = P.getX(i), z = P.getZ(i); const n = Math.sin(x * 3.1 / r) + Math.cos(z * 2.7 / r + y * 1.3 / r); const c = new THREE.Color(Math.abs(y) > r * 0.82 ? '#f4f4f4' : n > 0.55 ? '#5cbf4a' : n > 0.35 ? '#e1c77d' : '#2e7fd1'); for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    mesh(g, geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  } else if (kind === 'moon') { ico(g, r, '#d9d9df', [0, 0, 0], [0, 0, 0], 2); for (const [x, y, z, s] of [[0.5, 0.4, 0.75, 0.22], [-0.4, -0.3, 0.85, 0.16], [0.1, -0.6, 0.78, 0.12]]) ico(g, r * s, '#b9b9c2', [x * r, y * r, z * r], [0, 0, 0], 1, [1, 1, 0.4]); }
  else if (kind === 'sun') { const m = ico(g, r, '#ffd54a', [0, 0, 0], [0, 0, 0], 1); m.material = new THREE.MeshBasicMaterial({ color: '#ffd54a' }); m.castShadow = false; }
  else { ico(g, r, kind, [0, 0, 0], [0, 0, 0], 2); }
  return g;
}
export function stars(p, n = 300, R = 80, seed = 1) {
  const pos = []; let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n; i++) { const u = rnd() * 2 - 1, t = rnd() * Math.PI * 2, r = R * (0.8 + rnd() * 0.2); pos.push(Math.sqrt(1 - u * u) * Math.cos(t) * r, u * r, Math.sqrt(1 - u * u) * Math.sin(t) * r); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 3, sizeAttenuation: false })); p.add(pts); return pts;
}
export function book(p, pos = [0, 0, 0], rot = [0, 0, 0], c = '#2e5fb5', s = 1) { const g = group(p, pos, rot); g.scale.setScalar(s); box(g, 0.32, 0.07, 0.44, c, [0, 0.035, 0]); box(g, 0.3, 0.055, 0.42, '#f6f1e2', [0.012, 0.035, 0]); return g; }
export function mug(p, pos = [0, 0, 0], c = C.white, s = 1) { const g = group(p, pos); g.scale.setScalar(s); cyl(g, 0.09, 0.08, 0.2, c, [0, 0.1, 0], [0, 0, 0], 12); cyl(g, 0.078, 0.078, 0.01, '#4a2a18', [0, 0.195, 0], [0, 0, 0], 12); torus(g, 0.05, 0.016, c, [0.1, 0.1, 0], [0, 0, 0], 8); return g; }
export function door(p, pos = [0, 0, 0], rot = 0, c = '#8a4f2a') { const g = group(p, pos, [0, rot, 0]); box(g, 1.0, 2.1, 0.1, '#5a3a22', [0, 1.05, 0]); const leaf = group(g, [-0.45, 0, 0.06]); box(leaf, 0.9, 2.0, 0.06, c, [0.45, 1.0, 0]); ico(leaf, 0.04, '#e0c04a', [0.8, 1.0, 0.05], [0, 0, 0], 0); return { g, leaf }; }
export function windowFrame(p, pos = [0, 0, 0], rot = 0, w = 1.4, h = 1.2) { const g = group(p, pos, [0, rot, 0]); box(g, w, h, 0.04, '#9fd0ef', [0, 0, 0]); box(g, w + 0.12, 0.08, 0.12, C.white, [0, -h / 2 - 0.04, 0.04]); return g; }
export function sign(p, pos, rot, w, h, text, style, post = true) { const g = group(p, pos, rot); if (post) box(g, 0.08, pos[1] > 0 ? 0 : 1.2, 0.08, C.wood, [0, -0.6, -0.05]); const s = canvasPlane(g, w, h, (x, W, H) => textSign(x, W, H, text, style), [0, 0, 0], [0, 0, 0], 512); return { g, s }; }
export function phone(p, pos = [0, 0, 0], rot = [0, 0, 0], s = 1, draw) { const g = group(p, pos, rot); g.scale.setScalar(s); box(g, 0.36, 0.72, 0.04, C.black, [0, 0, 0]); const scr = canvasPlane(g, 0.32, 0.64, draw || ((x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }), [0, 0, 0.022], [0, 0, 0], 256); return { g, screen: scr }; }

// ---------- sets: rooms and outdoors ----------
// room: floor + back wall + left wall, open to the camera (+z). Returns group with .floorY 0
export function room(parent, pos = [0, 0, 0], { w = 8, d = 7, h = 3.6, wall = '#dccab0', floor = '#b98a5e', rug, side = true, win = true } = {}) {
  const g = group(parent, pos);
  box(g, w, 0.1, d, floor, [0, -0.05, 0]);
  box(g, w, h, 0.12, wall, [0, h / 2, -d / 2]);
  if (side) box(g, 0.12, h, d, wall, [-w / 2, h / 2, 0]);
  box(g, w, 0.14, 0.06, '#f4efe6', [0, 0.07, -d / 2 + 0.09]);
  if (win) windowFrame(g, [-w * 0.18, h * 0.62, -d / 2 + 0.07], 0, 1.4, 1.1);
  if (rug) box(g, 2.6, 0.02, 1.8, rug, [0.3, 0.01, 0.6]);
  return g;
}
export function ground(parent, pos = [0, 0, 0], { size = 200, color = C.grass, road } = {}) {
  const g = group(parent, pos);
  const m = mesh(g, new THREE.CircleGeometry(size, 24), color, [0, 0, 0], [-Math.PI / 2, 0, 0]); m.castShadow = false;
  if (road) { const r = box(g, road.w || 3, 0.02, size * 1.6, road.c || '#9a9aa0', [road.x || 0, 0.01, 0], [0, road.rot || 0, 0]); r.castShadow = false; }
  return g;
}
