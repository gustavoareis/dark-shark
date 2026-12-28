// Utilitarios compartilhados pelo motor e pelos cenarios (estilo low-poly, flatShading).
// Adaptado de lowpoly-reel (c) 2026 Stochos, licenca MIT.
import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const lerp = (a, b, k) => a + (b - a) * k;
export const ramp = (t, a, b) => smooth((t - a) / (b - a));
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// chaves [[t, v], ...] interpoladas com suavidade
export function kf(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
      return lerp(v0, v1, smooth((t - t0) / (t1 - t0)));
    }
  }
  return keys[keys.length - 1][1];
}

// gerador aleatorio com semente (mesma cena em todo render)
export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0, ...o });
export const luzMat = (color, intensidade = 1.4) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensidade, flatShading: true });

export function box(w, h, d, m, x = 0, y = 0, z = 0, parent) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
  if (parent) parent.add(mesh);
  return mesh;
}
export function cyl(rt, rb, h, seg, m, x = 0, y = 0, z = 0, parent) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
  if (parent) parent.add(mesh);
  return mesh;
}
export function cone(r, h, seg, m, x = 0, y = 0, z = 0, parent) {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
  if (parent) parent.add(mesh);
  return mesh;
}
export function ico(r, det, m, x = 0, y = 0, z = 0, parent) {
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(r, det), m);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
  if (parent) parent.add(mesh);
  return mesh;
}

// ceu em degrade (plano grande atras da cena)
export function ceu(scene, cores, pos = [0, 50, -90], rotY = 0, tam = [400, 160]) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256);
  cores.forEach(([p, cor]) => g.addColorStop(p, cor));
  x.fillStyle = g; x.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(tam[0], tam[1]), new THREE.MeshBasicMaterial({ map: t, fog: false }));
  m.position.set(...pos); m.rotation.y = rotY; scene.add(m);
  return m;
}

// textura de janelas acesas para predios
export function texJanelas(seed, acesas = 0.28, cores = ['#ffe9b8', '#ffc477', '#9fb8ff', '#3a4462'], fundo = '#000') {
  const r = rng(seed); const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = fundo; x.fillRect(0, 0, 64, 128);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 8; i++) {
    const v = r(); if (v < 1 - acesas) continue;
    x.fillStyle = cores[Math.floor(r() * cores.length)];
    x.fillRect(i * 8 + 2, j * 8 + 2, 4, 5);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter; return t;
}

// planta em vaso (folhas em cone)
export function planta(parent, x, z, escala = 1, corVaso = '#3a3433', corFolha = '#2f5a3c', seed = 3, y = 0) {
  const r = rng(seed); const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(escala); parent.add(g);
  cyl(0.16, 0.12, 0.3, 7, mat(corVaso), 0, 0.15, 0, g);
  const fm = mat(corFolha);
  for (let i = 0; i < 9; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.6 + r() * 0.4, 4), fm);
    const a = (i / 9) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.08, 0.6, Math.sin(a) * 0.08);
    leaf.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); leaf.castShadow = true; g.add(leaf);
  }
  return g;
}

// arvore low-poly (tronco + copa em icosaedros)
export function arvore(parent, x, z, escala = 1, cor = '#3f6b3a', seed = 5) {
  const r = rng(seed); const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(escala); parent.add(g);
  cyl(0.08, 0.12, 1.6, 6, mat('#5a4030'), 0, 0.8, 0, g);
  const fm = mat(cor);
  for (let i = 0; i < 4; i++) ico(0.55 + r() * 0.25, 0, fm, (r() - 0.5) * 0.6, 1.9 + r() * 0.5, (r() - 0.5) * 0.6, g);
  return g;
}

// moldura com "foto"/quadro (canvas)
export function quadro(parent, w, h, desenho, x, y, z, rotY = 0, corMoldura = '#2a2420') {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; parent.add(g);
  box(w + 0.06, h + 0.06, 0.03, mat(corMoldura), 0, 0, 0, g);
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w);
  desenho(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
  p.position.z = 0.017; g.add(p);
  return g;
}

// sombra de uma luz direcional com area ajustada
export function sombra(luz, area = 3, mapa = 2048) {
  luz.castShadow = true; luz.shadow.mapSize.set(mapa, mapa);
  Object.assign(luz.shadow.camera, { left: -area, right: area, top: area, bottom: -area, near: 0.5, far: 30 });
  luz.shadow.bias = -0.0005;
}

// mesa padrao: tampo centrado em x=0, z=-0.05 (1.5 x 0.78), altura y
export function mesa(parent, y = 0.745, corTampo = '#b98b5f', corPe = '#0e1018', larg = 1.5, prof = 0.78) {
  box(larg, 0.04, prof, mat(corTampo, { roughness: 0.7 }), 0, y - 0.02, -0.05, parent);
  const hx = larg / 2 - 0.05, hz = prof / 2 - 0.05;
  for (const [x, z] of [[-hx, -0.05 - hz], [hx, -0.05 - hz], [-hx, -0.05 + hz], [hx, -0.05 + hz]]) box(0.05, y - 0.04, 0.05, mat(corPe), x, (y - 0.04) / 2, z, parent);
}
// cadeira padrao atras da mesa (onde a pessoa senta)
export function cadeira(parent, cor = '#24262e', corPe = '#0e1018') {
  const m = mat(cor);
  box(0.48, 0.07, 0.46, m, 0, 0.44, -0.72, parent);
  const enc = box(0.46, 0.55, 0.06, m, 0, 0.8, -0.98, parent); enc.rotation.x = -0.12;
  box(0.05, 0.4, 0.05, mat(corPe), 0, 0.2, -0.72, parent);
}
