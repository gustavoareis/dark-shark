// Engine: flat-shaded low-poly world (three.js) + 2D overlay layer (captions, labels, UI) -> one 1080x1920 frame.
// The story (story.js) builds its sets once and describes every shot as pure functions of the frame.
import * as THREE from 'three';
import * as LP from './lowpoly.js';
import * as O from './overlay.js';
import * as A from './anim.js';
import { STORY } from './story.js';

const W = 1080, H = 1920;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.05, 2000);

// ---------- lights + environments ----------
const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 2); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.5); scene.add(sun); scene.add(sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
const fill = new THREE.DirectionalLight(0xffffff, 0.5); scene.add(fill); scene.add(fill.target);

function gradTex(stops, pattern) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 512; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512); stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s)); g.fillStyle = gr; g.fillRect(0, 0, 64, 512);
  if (pattern === 'zigzag') { c.width = 540; c.height = 960; const z = c.getContext('2d'); const gr2 = z.createLinearGradient(0, 0, 0, 960); stops.forEach((s, i) => gr2.addColorStop(i / (stops.length - 1), s)); z.fillStyle = gr2; z.fillRect(0, 0, 540, 960); z.strokeStyle = 'rgba(255,255,255,.08)'; z.lineWidth = 34; for (let y = -200; y < 1100; y += 150) { z.beginPath(); for (let x = -60; x <= 600; x += 90) z.lineTo(x, y + ((x / 90) % 2 ? 60 : 0)); z.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// env presets: bg (color or gradient), hemi [sky, ground, intensity], sun [color, intensity, azimuth, elevation], fog [near, far] | null
export const ENVS = {
  day: { bg: ['#6fb6ec', '#a9dcf7'], hemi: ['#ffffff', '#9d8f78', 2.1], sun: ['#fff6e6', 2.4, 0.7, 0.95], fog: [70, 260] },
  room: { bg: '#d8c6a6', hemi: ['#ffffff', '#a08a70', 2.2], sun: ['#fff3e2', 1.9, 0.55, 0.9], fog: null },
  studio: { bg: '#c9b8e8', hemi: ['#ffffff', '#8f82a8', 2.2], sun: ['#ffffff', 2.0, 0.5, 0.9], fog: null },
  night: { bg: ['#0e1433', '#27306b'], hemi: ['#8fa2ff', '#2a2440', 1.2], sun: ['#b8c8ff', 1.4, -0.6, 0.8], fog: null },
  space: { bg: '#0b1030', hemi: ['#c8d4ff', '#1a1a3a', 1.3], sun: ['#fff3d6', 2.8, -1.0, 0.35], fog: null },
  sunset: { bg: ['#6b62c8', '#f2a36b', '#ffd59a'], hemi: ['#ffd6a8', '#6a5a96', 1.9], sun: ['#ffc27a', 2.4, -0.9, 0.4], fog: [60, 240] },
  neon: { bg: ['#140a2e', '#3a1360'], hemi: ['#ff9df0', '#2a1a5a', 1.6], sun: ['#9df6ff', 1.8, 0.6, 0.8], fog: null },
  cta: { bg: ['#4b1fa8', '#6c34d6'], pattern: 'zigzag', hemi: ['#ffffff', '#6b5a9a', 2.2], sun: ['#ffffff', 2.0, 0.4, 0.85], fog: null },
  sea: { bg: ['#5fb0ea', '#bfe6fb'], hemi: ['#ffffff', '#6a9ab8', 2.1], sun: ['#fff6e6', 2.3, 0.7, 0.9], fog: [80, 300] },
};
// channel branding: the story may recolour the CTA background (STORY.brand.ctaBg = [top, bottom], ctaPattern = 'zigzag' | null)
if (STORY.brand && STORY.brand.ctaBg) ENVS.cta.bg = STORY.brand.ctaBg;
if (STORY.brand && 'ctaPattern' in STORY.brand) ENVS.cta.pattern = STORY.brand.ctaPattern;
const bgCache = new Map();
function applyEnv(name, focus) {
  const E = typeof name === 'string' ? ENVS[name] : { ...ENVS.day, ...name };
  const key = JSON.stringify([E.bg, E.pattern]);
  if (!bgCache.has(key)) bgCache.set(key, Array.isArray(E.bg) ? gradTex(E.bg, E.pattern) : new THREE.Color(E.bg));
  scene.background = bgCache.get(key);
  hemi.color.set(E.hemi[0]); hemi.groundColor.set(E.hemi[1]); hemi.intensity = E.hemi[2];
  sun.color.set(E.sun[0]); sun.intensity = E.sun[1];
  const az = E.sun[2], el = E.sun[3];
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const span = focus.span || 10, fc = new THREE.Vector3(...focus.c);
  sun.target.position.copy(fc); sun.position.copy(fc).addScaledVector(dir, span * 3);
  const sc = sun.shadow.camera; sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.near = 0.1; sc.far = span * 8; sc.updateProjectionMatrix();
  fill.position.copy(fc).add(new THREE.Vector3(-dir.x, 0.4, -dir.z).multiplyScalar(span)); fill.target.position.copy(fc); fill.intensity = (E.fillI ?? 0.45) * E.sun[1] / 2.4;
  const fogC = Array.isArray(E.bg) ? E.bg[E.bg.length - 1] : E.bg;
  scene.fog = E.fog ? new THREE.Fog(fogC, E.fog[0], E.fog[1]) : null;
}

// ---------- build the story's world ----------
const sets = {};
const api = {
  THREE, LP, A, O, scene, camera, W, H,
  set(name, pos = [0, 0, 0]) { if (!sets[name]) { const g = new THREE.Group(); g.position.set(...pos); g.name = name; scene.add(g); sets[name] = g; } return sets[name]; },
  toScreen(v, dy = 0) { const p = (v.isObject3D ? v.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(...v)).project(camera); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H + dy, behind: p.z > 1 }; },
  world(obj, local = [0, 0, 0]) { return obj.localToWorld(new THREE.Vector3(...local)).toArray(); },
};
STORY.build(api);
// remember every object's base transform so each frame starts from the same state (frames render in any order)
const base = [];
scene.traverse((o) => { if (o === camera) return; base.push([o, o.position.clone(), o.rotation.clone(), o.scale.clone(), o.visible]); });
function restore() { for (const [o, p, r, s, v] of base) { o.position.copy(p); o.rotation.copy(r); o.scale.copy(s); o.visible = v; } }

// ---------- fonts (Poppins if setup fetched it, otherwise Segoe UI / Arial Black) ----------
async function loadFonts() {
  for (const [wt, file] of [[700, 'Poppins-Bold.ttf'], [800, 'Poppins-ExtraBold.ttf'], [900, 'Poppins-Black.ttf'], [600, 'Poppins-SemiBold.ttf']]) {
    try { const f = new FontFace('Poppins', `url(./fonts/${file})`, { weight: String(wt) }); await f.load(); document.fonts.add(f); } catch { /* fallback font */ }
  }
}

// ---------- frame ----------
const out = document.createElement('canvas'); out.width = W; out.height = H; const og = out.getContext('2d');
function shotAt(f) { const S = STORY.shots; for (let i = S.length - 1; i >= 0; i--) if (f >= S[i].a) return S[i]; return S[0]; }

// o (opcional, para capas): { legenda: false, overlays: false, cam: { pos, tgt, fov, roll } }
function renderFrame(f, o = {}) {
  const S = shotAt(f), lf = f - S.a;
  restore();
  for (const k in sets) sets[k].visible = k === S.set || (S.also || []).includes(k);
  if (S.act) S.act(f, lf, api);
  scene.updateMatrixWorld(true);
  const cam = S.cam(f, lf, api);                 // after act: a camera may follow an object (api.world)
  if (o.cam) Object.assign(cam, o.cam);
  applyEnv(S.env || 'day', S.light || { c: cam.tgt, span: 10 });
  camera.position.set(...cam.pos); camera.up.set(0, 1, 0); camera.lookAt(new THREE.Vector3(...cam.tgt));
  if (cam.roll) camera.rotateZ(cam.roll);
  camera.fov = cam.fov ?? 40; camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  og.clearRect(0, 0, W, H); og.drawImage(renderer.domElement, 0, 0);
  // overlays: shot items, then the word caption on top
  const items = S.ov && o.overlays !== false ? S.ov(f, lf, api) || [] : [];
  for (const it of items) { if (!it) continue; const fn = O.DRAW[it.k]; if (!fn) throw new Error('unknown overlay ' + it.k); if (it.at) { const s = api.toScreen(it.at, it.dy || 0); if (s.behind) continue; it.x = s.x; it.y = s.y; } fn(og, it); }
  if (STORY.captions !== false && o.legenda !== false && !S.noCaption) { const wd = A.wordAt(f); if (wd && f < wd.b + 45) O.caption(og, { word: wd.cap, hl: wd.hl }); }
  if (S.post) S.post(og, f, lf, api);
  return out.toDataURL('image/jpeg', 0.94);
}
window.renderFrame = renderFrame;
window.TOTAL = A.TOTAL;
loadFonts().then(() => document.fonts.ready).then(() => { window.ready = true; });
