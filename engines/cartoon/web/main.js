// Engine: toon world + canvas cards + ink/grade/DOF post + 2D caption overlay.
import * as THREE from 'three';
import * as P from './paint.js';
import { drawChar, specKey } from './toon.js';
import { drawFx } from './fx.js';
import { STORY } from './story.js';
import { buildWorld } from './world.js';

const W = 1080, H = 1920;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 3000);
camera.rotation.order = 'YXZ';

// ---------- toon materials ----------
const grad = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 255, 255, 255, 255]), 2, 1, THREE.RGBAFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
function toon(opts = {}) { return new THREE.MeshToonMaterial({ gradientMap: grad, ...opts }); }
function texR(canvas, rx, ry) { const t = P.tex(canvas, [rx, ry]); t.updateMatrix(); return t; }

// add a mesh with shadows
function add(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], opts = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos); m.rotation.set(...rot);
  m.castShadow = opts.cast !== false; m.receiveShadow = opts.receive !== false;
  parent.add(m); return m;
}
// box with constant texel density: UVs scaled by face size / texel
function tbox(parent, w, h, d, canvas, density, pos, opts = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv, nrm = geo.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i));
    const sx = nx > 0.5 ? d : w, sy = ny > 0.5 ? d : h;
    uv.setXY(i, uv.getX(i) * sx / density, uv.getY(i) * sy / density);
  }
  const t = P.tex(canvas); t.updateMatrix();
  return add(parent, geo, toon({ map: t, color: opts.color || 0xffffff }), pos, opts.rot || [0, 0, 0], opts);
}

// ---------- world (story-specific, web/world.js) ----------
// light shafts: additive painted beams (window light pools / moonbeam), never inked
function shaft(parent, pos, rot, w, h, col, op) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 256);
  const hz = x.createLinearGradient(0, 0, 64, 0); hz.addColorStop(0, 'rgba(0,0,0,1)'); hz.addColorStop(0.2, 'rgba(0,0,0,0)'); hz.addColorStop(0.8, 'rgba(0,0,0,0)'); hz.addColorStop(1, 'rgba(0,0,0,1)');
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = hz; x.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, -h / 2, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.position.set(...pos); m.rotation.set(...rot); m.userData.cloud = true; m.castShadow = false; m.receiveShadow = false; parent.add(m); return m;
}
// sky + clouds
const SKY = {
  day: P.skyGrad('#5f9ee0', '#a9d2f2', '#e6f0f0'),
  golden: P.skyGrad('#6b78c4', '#f2a86b', '#ffd9a0'),
  night: P.skyGrad('#0d1430', '#24335e', '#3a4a78'),
};
const { sets, anim, clouds } = buildWorld({ THREE, P, add, tbox, toon, texR, shaft });
for (const g of Object.values(sets)) scene.add(g);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 1.0); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.6); scene.add(sun); scene.add(sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
const LIGHTS = {
  day: { sky: 'day', fog: '#dfeaf0', fogN: 160, fogF: 900, hemi: ['#d8ecff', '#7c86a8', 1.35], sun: ['#fff4e0', 2.7, 0.55, 0.85], card: [1, 1, 1], sat: 1.12, gain: 1.0, lift: 0.0 },
  golden: { sky: 'golden', fog: '#f3c99a', fogN: 120, fogF: 700, hemi: ['#ffd8a8', '#5a5a96', 1.2], sun: ['#ffc27a', 2.8, -0.9, 0.35], card: [1.04, 0.93, 0.82], sat: 1.15, gain: 1.0, lift: 0.01 },
  room: { sky: 'golden', fog: '#c98a5a', fogN: 40, fogF: 200, hemi: ['#ffe0b0', '#5a4a86', 1.4], sun: ['#ffc27a', 2.2, 0.7, 0.55], card: [1.02, 0.94, 0.85], sat: 1.12, gain: 1.02, lift: 0.0 },
  night: { sky: 'night', fog: '#1c2444', fogN: 30, fogF: 160, hemi: ['#6a7ac8', '#2a2440', 1.0], sun: ['#a8c0ff', 1.8, 0.4, 0.75], card: [0.72, 0.78, 1.0], sat: 1.0, gain: 1.0, lift: 0.02 },
};
scene.fog = new THREE.Fog(0xffffff, 100, 800);
let curLight = null;
function applyLight(name, focus) {
  const L = LIGHTS[name];
  curLight = L;
  scene.background = SKY[L.sky];
  scene.fog.color.set(L.fog); scene.fog.near = L.fogN; scene.fog.far = L.fogF;
  hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2];
  sun.color.set(L.sun[0]); sun.intensity = L.sun[1];
  const az = L.sun[2], el = L.sun[3];
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const span = focus.span || 30, fc = new THREE.Vector3(...focus.c);
  sun.target.position.copy(fc);
  sun.position.copy(fc).addScaledVector(dir, span * 3);
  const sc = sun.shadow.camera; sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.near = 0.5; sc.far = span * 7; sc.updateProjectionMatrix();
}

// ---------- cards ----------
const CARD_W = 1.35, CARD_H = 2.25;
const cardGeo = new THREE.PlaneGeometry(CARD_W, CARD_H); cardGeo.translate(0, CARD_H / 2, 0);
const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const gr = x.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(40,20,40,.55)'); gr.addColorStop(1, 'rgba(40,20,40,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const cards = new Map();
function getCard(id) {
  if (cards.has(id)) return cards.get(id);
  const c = document.createElement('canvas'); c.width = 1200; c.height = 2000;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(cardGeo, new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide }));
  m.rotation.order = 'YXZ'; m.castShadow = true; m.userData.card = true;
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.38), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.userData.blob = true;
  scene.add(m); scene.add(blob);
  const rec = { mesh: m, canvas: c, tex: t, key: '', blob };
  cards.set(id, rec); return rec;
}

const fxTex = new Map();
function getFxTex(kind) {
  if (fxTex.has(kind)) return fxTex.get(kind);
  const c = document.createElement('canvas'); c.width = 256; c.height = kind === 'fakebill' ? 128 : 256;
  if (kind === 'fakebill') { c.width = 512; c.height = 256; }
  drawFx(c.getContext('2d'), kind, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; fxTex.set(kind, t); return t;
}
const fxPool = [];
function getFx(i) {
  while (fxPool.length <= i) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.05, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.order = 'YXZ'; m.userData.card = true; m.renderOrder = 5; scene.add(m); fxPool.push(m);
  }
  return fxPool[i];
}

function drawActors(f, actors) {
  const used = new Set();
  for (const a of actors) {
    const rec = getCard(a.id); used.add(a.id);
    const key = specKey(a);
    if (key !== rec.key) {
      const g = rec.canvas.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 1200, 2000); g.setTransform(2, 0, 0, 2, 0, 0);
      drawChar(g, a); rec.tex.needsUpdate = true; rec.key = key;
    }
    const m = rec.mesh; m.visible = true; rec.blob.visible = true;
    m.position.set(a.pos[0], a.pos[1] + (a.bob || 0), a.pos[2]);
    m.rotation.y = Math.atan2(camera.position.x - a.pos[0], camera.position.z - a.pos[2]);
    m.rotation.x = 0; m.rotation.z = a.roll || 0;
    const sq = a.squash || 0; m.scale.set((a.flip ? -1 : 1) * (1 + sq * 0.5), 1 - sq, 1);
    m.material.color.setRGB(...curLight.card);
    rec.blob.position.set(a.pos[0], a.pos[1] + 0.015, a.pos[2]);
  }
  for (const [id, rec] of cards) if (!used.has(id)) { rec.mesh.visible = false; rec.blob.visible = false; }
}

function drawFxList(list) {
  list.forEach((e, i) => {
    const m = getFx(i);
    m.visible = true;
    m.material.map = getFxTex(e.kind); m.material.needsUpdate = m.material.userData.k !== e.kind; m.material.userData.k = e.kind;
    m.material.opacity = e.op ?? 1;
    m.material.color.setRGB(...curLight.card);
    m.position.set(...e.pos);
    const asp = e.kind === 'fakebill' ? 2 : 1;
    m.scale.set(e.size * asp * (e.sx ?? 1), e.size, 1);
    if (e.face) { m.rotation.set(e.face[0], e.face[1], e.face[2]); }
    else { m.rotation.y = Math.atan2(camera.position.x - e.pos[0], camera.position.z - e.pos[2]); m.rotation.x = 0; m.rotation.z = e.rot || 0; }
  });
  for (let i = list.length; i < fxPool.length; i++) fxPool[i].visible = false;
}

// ---------- render targets / post ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const rtND = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });

const ndVS = `varying vec3 vN; varying float vZ; varying vec2 vUv; uniform mat3 uvT;
void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vZ = -mv.z; vUv = (uvT*vec3(uv,1.0)).xy; gl_Position = projectionMatrix*mv; }`;
const ndWorld = (map, alphaTest) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map }, uvT: { value: map ? map.matrix : new THREE.Matrix3() }, at: { value: alphaTest || 0 } },
  vertexShader: ndVS, side: THREE.DoubleSide,
  fragmentShader: `uniform sampler2D map; uniform float at; varying vec3 vN; varying float vZ; varying vec2 vUv;
  void main(){ ${map ? 'if (texture2D(map, vUv).a < at) discard;' : ''} vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*0.5+0.5, vZ); }`,
});
const ndCard = (map) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map }, uvT: { value: new THREE.Matrix3() } }, vertexShader: ndVS, side: THREE.DoubleSide,
  fragmentShader: `uniform sampler2D map; varying vec3 vN; varying float vZ; varying vec2 vUv;
  void main(){ if (texture2D(map, vUv).a < 0.5) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, -vZ); }`,
});
const ndPlain = ndWorld(null, 0);
const ndCache = new Map();
function ndFor(mesh) {
  const mat = mesh.material;
  if (mesh.userData.card) { const k = 'c' + (mat.map ? mat.map.uuid : ''); if (!ndCache.has(k)) ndCache.set(k, ndCard(mat.map)); return ndCache.get(k); }
  if (mat.alphaTest > 0 && mat.map) { const k = 'w' + mat.map.uuid; if (!ndCache.has(k)) ndCache.set(k, ndWorld(mat.map, mat.alphaTest)); return ndCache.get(k); }
  return ndPlain;
}
function swapForNd(on) {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (on) {
      o.userData.mat = o.material; o.userData.vis = o.visible;
      if (o.userData.blob || o.userData.cloud) { o.visible = false; return; }
      o.material = ndFor(o);
    } else { o.material = o.userData.mat; o.visible = o.userData.vis; }
  });
}

const post = new THREE.ShaderMaterial({
  uniforms: {
    tC: { value: rtColor.texture }, tN: { value: rtND.texture }, res: { value: new THREE.Vector2(W, H) },
    inkR: { value: 2.5 }, flash: { value: 0 }, sat: { value: 1.1 }, gain: { value: 1 }, lift: { value: 0 },
    focus: { value: 5 }, dof: { value: 0 }, vig: { value: 0.35 }, black: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `
  uniform sampler2D tC, tN; uniform vec2 res; uniform float inkR, flash, sat, gain, lift, focus, dof, vig, black;
  varying vec2 vUv;
  float coc(float d){ return dof * clamp(abs(d - focus) / max(d, 0.01) * 2.2, 0.0, 1.0); }
  float dep(float a){ return a == 0.0 ? 10000.0 : abs(a); }
  void main(){
    vec4 nc = texture2D(tN, vUv);
    float dc = dep(nc.a); bool cardC = nc.a < 0.0;
    // --- DOF (gather with per-sample CoC test) ---
    vec3 col = texture2D(tC, vUv).rgb;
    float cc = coc(dc);
    if (dof > 0.0) {
      vec3 acc = col; float wsum = 1.0;
      for (int i = 0; i < 48; i++) {
        float fi = float(i) + 0.5;
        float r = sqrt(fi / 48.0) * dof;
        float a = fi * 2.39996;
        vec2 o = vec2(cos(a), sin(a)) * r / res;
        float sd = dep(texture2D(tN, vUv + o).a);
        float sc = coc(sd);
        float w = smoothstep(r - 1.5, r + 0.5, sc);
        if (sd > dc + 0.05) w *= smoothstep(r - 1.5, r + 0.5, cc);
        acc += texture2D(tC, vUv + o).rgb * w; wsum += w;
      }
      col = acc / wsum;
    }
    // --- ink ---
    float ink = 0.0;
    if (!cardC) {
      vec3 n0 = nc.rgb * 2.0 - 1.0;
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.785398;
        vec2 o = vec2(cos(a), sin(a)) * inkR / res;
        vec4 nn = texture2D(tN, vUv + o);
        float dn = dep(nn.a);
        if (dn - dc > dc * 0.035 + 0.06) ink = max(ink, 1.0);       // near side of a depth jump
        else if (nn.a >= 0.0 && abs(dn - dc) < dc * 0.05 + 0.1) {
          vec3 n1 = nn.rgb * 2.0 - 1.0;
          if (dot(n0, n1) < 0.7) ink = max(ink, 0.8);                 // crease
        }
      }
      ink *= 1.0 - smoothstep(140.0, 520.0, dc);
      ink *= clamp(1.0 - cc / 10.0, 0.25, 1.0);
    }
    col = mix(col, vec3(0.0043, 0.0037, 0.0048), ink * 0.92);
    // --- grade ---
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(l), col, sat);
    col = col * gain + lift;
    vec2 q = vUv - 0.5; q.x *= res.x / res.y;
    col *= 1.0 - vig * smoothstep(0.35, 0.95, length(q) * 1.25);
    col = mix(col, vec3(1.0), flash);
    col = mix(col, vec3(0.0), black);
    gl_FragColor = vec4(max(col, 0.0), 1.0);
    #include <colorspace_fragment>
  }`,
  depthTest: false, depthWrite: false,
});
const postScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));

// 2D output with captions
const out = document.createElement('canvas'); out.width = W; out.height = H;
const og = out.getContext('2d');
function wrapLines(text, maxW) {
  const words = text.split(' '); const lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (og.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
function drawCaption(cap) {
  if (!cap) return;
  const { text, t } = cap; // t: frames since caption start
  if (cap.word) { // reference style: one word, white bold sans, thin dark outline, lower-middle, hard swaps
    og.save(); og.font = '900 92px "Segoe UI Black", "Arial Black", sans-serif'; og.textAlign = 'center'; og.textBaseline = 'middle';
    og.lineJoin = 'round'; og.lineWidth = 12; og.strokeStyle = '#0b0a0c'; og.strokeText(text, W / 2, 1300); og.fillStyle = '#ffffff'; og.fillText(text, W / 2, 1300); og.restore(); return;
  }
  const pop = t < 5 ? 0.85 + 0.15 * Math.sin((t / 5) * Math.PI / 2) * 1.08 : 1;
  og.save();
  og.font = '900 76px "Segoe UI Black", "Arial Black", "Segoe UI", sans-serif';
  og.textAlign = 'center'; og.textBaseline = 'middle';
  const lines = wrapLines(text, 880);
  const lh = 92, y0 = 1390 - (lines.length - 1) * lh / 2;
  og.translate(W / 2, 1390); og.scale(pop, pop); og.translate(-W / 2, -1390);
  og.lineJoin = 'round';
  lines.forEach((ln, i) => {
    const y = y0 + i * lh;
    og.lineWidth = 20; og.strokeStyle = '#2a1029'; og.strokeText(ln, W / 2, y + 5);
    og.lineWidth = 16; og.strokeStyle = '#3b1f3a'; og.strokeText(ln, W / 2, y);
    og.fillStyle = cap.hl ? '#ffe46b' : '#ffffff'; og.fillText(ln, W / 2, y);
  });
  og.restore();
}

// ---------- frame ----------
// o (opcional, para capas): { legenda: false, cam: { pos, tgt, fov, roll } }
function renderFrame(f, o = {}) {
  const S = STORY.frame(f);
  if (o.cam) { S.cam = { ...S.cam, ...o.cam }; S.xfade = null; }
  og.clearRect(0, 0, W, H);
  if (S.xfade) { renderState(S.xfade.from); og.drawImage(renderer.domElement, 0, 0); og.globalAlpha = S.xfade.alpha; }
  renderState(S);
  og.drawImage(renderer.domElement, 0, 0); og.globalAlpha = 1;
  if (o.legenda !== false && o.overlays !== false) drawCaption(S.caption);
  return out.toDataURL('image/jpeg', 0.95);
}

function renderState(S) {
  for (const k in sets) sets[k].visible = k === S.set;
  applyLight(S.light, S.lightFocus);
  // camera
  camera.position.set(...S.cam.pos);
  camera.lookAt(new THREE.Vector3(...S.cam.tgt));
  camera.rotation.z += S.cam.roll || 0;
  camera.fov = S.cam.fov; camera.updateProjectionMatrix();
  // world animation
  STORY.world(S.f, anim, THREE);
  for (const c of clouds) { c.rotation.y = Math.atan2(camera.position.x - c.position.x, camera.position.z - c.position.z); }
  drawActors(S.f, S.actors);
  drawFxList(S.fx);
  // colour pass
  renderer.shadowMap.autoUpdate = true;
  renderer.setRenderTarget(rtColor); renderer.setClearColor(0x000000, 1); renderer.clear();
  renderer.render(scene, camera);
  // normal + depth pass
  renderer.shadowMap.autoUpdate = false;
  const bg = scene.background, fog = scene.fog;
  scene.background = null; scene.fog = null;
  swapForNd(true);
  renderer.setRenderTarget(rtND); renderer.setClearColor(new THREE.Color(0.5, 0.5, 1.0), 0); renderer.clear();
  renderer.render(scene, camera);
  swapForNd(false);
  scene.background = bg; scene.fog = fog;
  // post
  const L = curLight;
  post.uniforms.sat.value = L.sat; post.uniforms.gain.value = L.gain; post.uniforms.lift.value = L.lift;
  post.uniforms.flash.value = S.flash || 0; post.uniforms.black.value = S.black || 0;
  post.uniforms.focus.value = S.dof ? S.dof.focus : 10; post.uniforms.dof.value = S.dof ? S.dof.amt : 0;
  renderer.setRenderTarget(null); renderer.render(postScene, postCam);
}

window.renderFrame = renderFrame;
window.TOTAL = STORY.total;
document.fonts.ready.then(() => { window.ready = true; });
