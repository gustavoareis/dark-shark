// Motor do modo 3D: cena low-poly renderizada quadro a quadro.
// window.renderAt(t) desenha o quadro no tempo t (segundos) e devolve um JPEG em base64.
// Le da pasta do video (servida em /projeto/): roteiro.json, tempo.json, personagem.json, marca.json.
// Adaptado de lowpoly-reel (c) 2026 Stochos, licenca MIT (github.com/stochosfrance/lowpoly-reel).
import * as THREE from 'three';
import { clamp, smooth, lerp, ramp, V, rng, mat, box } from './cenarios/base.js';
import { criarPersonagem } from './personagem.js';

const W = 1080, H = 1920;
const params = new URLSearchParams(location.search);
const VARIANT = params.get('variant') || 'reels'; // reels = o Short do YouTube
const P = '/projeto/';
async function getJSON(u) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) { /* sem arquivo */ } return null; }

// ---------- dados do video ----------
const ROTEIRO = (await getJSON(P + 'roteiro.json')) || { cenario: 'escritorio', falas: [] };
const PERS = (await getJSON(P + 'personagem.json')) || {};
const MARCA = (await getJSON(P + 'marca.json')) || {};
let TEMPO = await getJSON(P + 'tempo.json');
if (!TEMPO) { // sem vozes ainda: linha do tempo de demonstracao (so pra testar cenario)
  TEMPO = { duracao: 6, cartao: 99, pulos: [3.0], falas: [
    { quem: 'pessoa', ini: 0.4, fim: 2.6, palavras: [], legendas: [] },
    { quem: 'ajudante', ini: 3.0, fim: 5.5, palavras: [], legendas: [], itens: [3.6, 4.2, 4.8], fim_lista: 5.2 }] };
  if (!ROTEIRO.falas.length) ROTEIRO.falas = [{ quem: 'pessoa', texto: '' },
    { quem: 'ajudante', texto: '', holograma: { tipo: 'lista', titulo: 'Tarefas de hoje', itens: ['Responder clientes', 'Agendar posts', 'Enviar orçamento'], fim: 'Pronto.' } }];
}
const NOME_CENARIO = params.get('cenario') || ROTEIRO.cenario || 'escritorio';
export const DURATION = TEMPO.duracao;
const FALAS = TEMPO.falas.map((f, i) => ({ ...(ROTEIRO.falas[i] || {}), ...f, i }));
const CARTAO = TEMPO.cartao ?? DURATION + 1;
const PULOS = TEMPO.pulos || [];

const BRAND = {
  nome: MARCA.nome || 'SUA MARCA', logoWidth: MARCA.largura_logo || 620,
  bg: MARCA.fundo || '#0B0B0C', text: MARCA.texto || '#F2F0EC', accent: MARCA.destaque || '#E8743B', muted: MARCA.cinza || '#8A8B8E',
  palavra: MARCA.palavra || 'AMANHÃ',
  // CTA do canal no cartão final ({PALAVRA} sai na cor de destaque). cta_reels/nota_reels: nomes antigos, ainda lidos.
  cta: {
    reels: { texto: MARCA.cta || MARCA.cta_reels || 'Se inscreve: {PALAVRA} tem vídeo novo.', nota: MARCA.nota ?? MARCA.nota_reels ?? '' },
  },
};
const ASSISTANT = { name: MARCA.ajudante?.nome || 'Assistente', color: MARCA.ajudante?.cor || '#D97757' };
const AJ_COR = ASSISTANT.color;

// ---------- fontes e logos ----------
let sparkPath = null, sparkBox = null, logoImg = null, logoBg = BRAND.bg;
async function tryFetch(url) { try { const r = await fetch(url); return r.ok ? r : null; } catch (e) { return null; } }
async function loadAssets() {
  const files = '/node_modules/@fontsource/inter/files/';
  for (const w of ['500', '600', '700']) {
    const f = new FontFace('Inter', `url(${files}inter-latin-${w}-normal.woff2)`, { weight: w });
    document.fonts.add(await f.load());
    const fx = new FontFace('Inter', `url(${files}inter-latin-ext-${w}-normal.woff2)`, { weight: w, unicodeRange: 'U+0100-024F, U+1E00-1EFF, U+20A0-20CF' });
    try { document.fonts.add(await fx.load()); } catch (e) { /* opcional */ }
  }
  const svgRes = await tryFetch(P + 'ajudante-logo.svg');
  if (svgRes) {
    const doc = new DOMParser().parseFromString(await svgRes.text(), 'image/svg+xml');
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', doc.documentElement.getAttribute('viewBox') || '0 0 1000 1000');
    s.style.cssText = 'position:absolute;left:-9999px;width:1000px;height:1000px';
    document.body.appendChild(s);
    let best = null;
    for (const src of doc.querySelectorAll('path')) {
      const p = document.createElementNS(ns, 'path'); p.setAttribute('d', src.getAttribute('d')); s.appendChild(p);
      const b = p.getBBox(); const sq = Math.min(b.width, b.height) / Math.max(b.width, b.height, 1e-6);
      if (!best || sq > best.sq) best = { sq, b, d: src.getAttribute('d') };
    }
    s.remove();
    if (best) { sparkBox = best.b; sparkPath = new Path2D(best.d); }
  }
  for (const url of [P + 'logo.png', P + 'logo.jpg']) {
    if (!(await tryFetch(url))) continue;
    logoImg = new Image(); logoImg.src = url; await logoImg.decode();
    if (url.endsWith('.jpg')) {
      const c = document.createElement('canvas'); c.width = c.height = 4;
      const cx = c.getContext('2d'); cx.drawImage(logoImg, 0, 0, 4, 4, 0, 0, 4, 4);
      const px = cx.getImageData(1, 1, 1, 1).data; logoBg = `rgb(${px[0]},${px[1]},${px[2]})`;
    }
    break;
  }
}
function drawSpark(ctx, x, y, h, color) {
  ctx.save(); ctx.fillStyle = color;
  if (!sparkPath) { ctx.beginPath(); ctx.arc(x, y, h * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.restore(); return; }
  const k = h / Math.max(sparkBox.width, sparkBox.height);
  ctx.translate(x - (sparkBox.x + sparkBox.width / 2) * k, y - (sparkBox.y + sparkBox.height / 2) * k);
  ctx.scale(k, k); ctx.fill(sparkPath); ctx.restore();
}

// ---------- renderizador ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.domElement.addEventListener('webglcontextlost', () => console.log('Context Lost (webgl)'));
const out = document.createElement('canvas'); out.width = W; out.height = H; out.style.width = '270px'; document.body.appendChild(out);
const octx = out.getContext('2d');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, W / H, 0.02, 300);

// ---------- cenario ----------
const modCen = await import(`./cenarios/${NOME_CENARIO}.js`);
const CEN = modCen.default({ THREE, scene, renderer });
const MESA_Y = CEN.mesaY ?? 0.745;
const POSE = CEN.pose || 'sentado';

// ---------- notebook na mesa (opcional por cenario) ----------
const screenCanvas = document.createElement('canvas'); screenCanvas.width = 512; screenCanvas.height = 330;
const screenTex = new THREE.CanvasTexture(screenCanvas); screenTex.colorSpace = THREE.SRGBColorSpace;
const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
const laptop = new THREE.Group(); laptop.position.set(0.06, MESA_Y, -0.2); laptop.visible = CEN.laptop !== false; scene.add(laptop);
{
  const alu = mat('#9aa0a8', { roughness: 0.45, metalness: 0.3 });
  box(0.34, 0.016, 0.23, alu, 0, 0.008, 0, laptop);
  const hinge = new THREE.Group(); hinge.position.set(0, 0.016, 0.115); laptop.add(hinge); hinge.rotation.x = 0.28;
  box(0.34, 0.22, 0.01, alu, 0, 0.11, 0, hinge);
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.2), screenMat);
  sm.position.set(0, 0.11, -0.006); sm.rotation.y = Math.PI; hinge.add(sm);
}
const screenLight = new THREE.SpotLight('#bcd8ff', 1.6, 3, 0.9, 0.6, 1.5);
screenLight.position.set(0.06, MESA_Y + 0.155, -0.16); screenLight.target.position.set(0, MESA_Y + 0.455, -0.7);
screenLight.castShadow = true; screenLight.shadow.mapSize.set(1024, 1024); screenLight.shadow.bias = -0.001;
scene.add(screenLight, screenLight.target);
const LUZ_TELA = CEN.laptop === false ? 0 : (CEN.luzTela ?? 1.6);

// ---------- personagem ----------
const PERSON = criarPersonagem(scene, PERS, POSE, MESA_Y);

// ---------- holograma ----------
const panelCanvas = document.createElement('canvas'); panelCanvas.width = 840; panelCanvas.height = 600;
const pctx = panelCanvas.getContext('2d');
const panelTex = new THREE.CanvasTexture(panelCanvas); panelTex.colorSpace = THREE.SRGBColorSpace;
const panelMat = new THREE.MeshBasicMaterial({ map: panelTex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), panelMat); panel.renderOrder = 10; scene.add(panel);
const beamGeo = new THREE.BufferGeometry();
beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12 * 3), 3));
beamGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12 * 4), 4));
const beamMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
const beam = new THREE.Mesh(beamGeo, beamMat); beam.frustumCulled = false; scene.add(beam);
const BEAM_SRC = new THREE.Vector3();
const panelLight = new THREE.PointLight('#4fd0ff', 0, 2.2, 1.6); scene.add(panelLight);
const warmLight = new THREE.PointLight('#ffb27a', 0, 2.5, 1.5); warmLight.position.set(0.3, MESA_Y + 0.355, 0.0); scene.add(warmLight);

// ---------- ajudante (bloquinho laranja: olhos pretos, bracinhos, 4 patas) ----------
const AJ_POS = CEN.ajudante || [0.42, -0.1];
const clawdM = new THREE.MeshStandardMaterial({ color: AJ_COR, emissive: AJ_COR, emissiveIntensity: 0.12, flatShading: true, roughness: 0.7 });
const clawdEyeM = new THREE.MeshStandardMaterial({ color: '#141010', roughness: 0.4 });
const clawd = new THREE.Group(); clawd.position.set(AJ_POS[0], MESA_Y, AJ_POS[1]); scene.add(clawd);
const clawdBody = new THREE.Group(); clawd.add(clawdBody);
box(0.2, 0.13, 0.13, clawdM, 0, 0.1, 0, clawdBody);
const clawdEyes = [-1, 1].map(s => box(0.02, 0.042, 0.01, clawdEyeM, s * 0.05, 0.125, 0.066, clawdBody));
const clawdArms = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * 0.1, 0.085, 0); clawdBody.add(g); box(0.04, 0.04, 0.06, clawdM, s * 0.02, 0, 0, g); return g; });
const clawdLegs = [-0.075, -0.035, 0.035, 0.075].map(x => box(0.022, 0.035, 0.05, clawdM, x, 0.0175, 0, clawdBody));
const HOLO_POS = V(AJ_POS[0] + 0.05, MESA_Y + 0.475, AJ_POS[1] - 0.1);

// ---------- linha do tempo derivada do roteiro ----------
const falaEm = (t) => FALAS.find(f => t >= f.ini && t <= f.fim);
// janelas do holograma: aparece no inicio da fala do ajudante e fica ate o fim da fala seguinte
const HOLOS = [];
FALAS.forEach((f, i) => {
  if (!f.holograma) return;
  const prox = FALAS[i + 1];
  const proxHolo = FALAS.slice(i + 1).find(g => g.holograma);
  let fim = prox ? prox.fim + 0.3 : CARTAO;
  if (proxHolo) fim = Math.min(fim, proxHolo.ini - 0.2);
  fim = Math.max(fim, f.fim + 0.6);
  HOLOS.push({ a: f.ini - 0.15, b: Math.min(fim, CARTAO), f });
});
const holoEm = (t) => HOLOS.find(h => t >= h.a && t < h.b + 0.25);

// emocoes da pessoa: alvo por instante, depois suavizado
const EMO = {
  neutro: { smile: 0.3, sad: 0 }, feliz: { smile: 1, sad: 0 }, duvida: { smile: 0, sad: 0.6, dim: 1 },
  cansado: { smile: 0, sad: 0.5, cheek: 1, lazy: 0.35, dim: 1 }, surpreso: { smile: 0.3, sad: 0, surpresa: 1 },
  bravo: { smile: 0, sad: -0.5 },
};
const ultimaPessoa = [...FALAS].reverse().find(f => f.quem === 'pessoa');
function alvo(t) {
  const f = falaEm(t) || FALAS.filter(g => g.fim < t).pop() || FALAS[0] || { quem: 'pessoa' };
  const fala = falaEm(t);
  let emo = EMO[f.emocao] || (f.quem === 'ajudante' ? (f.reacao ? EMO[f.reacao] : { smile: 0.45, sad: 0 }) : EMO.neutro);
  if (f === ultimaPessoa && !f.emocao) emo = EMO.feliz;
  if (t >= CARTAO - 0.8) emo = EMO.feliz;
  const ajFala = fala && fala.quem === 'ajudante';
  const holo = holoEm(t);
  const olhaAj = ajFala || (holo && t < holo.f.fim + 0.2);
  return {
    yaw: olhaAj ? 0.48 : (fala ? 0.08 : 0.18), pitch: olhaAj ? -0.02 : 0.0,
    smile: emo.smile, sad: emo.sad, cheek: emo.cheek || 0, lazy: emo.lazy || 0.05, surpresa: emo.surpresa || 0,
    dim: emo.dim ? 0.55 : 1, lean: olhaAj ? 0.03 : 0.07, ajYaw: fala ? (ajFala ? 0 : -0.6) : (holo ? 0 : -0.35),
    gesto: fala && fala.quem === 'pessoa' && !emo.cheek ? 1 : 0,
  };
}
function suave(t) {
  const acc = {}; const N = 12;
  for (let k = 0; k < N; k++) { const a = alvo(t - k * 0.04); for (const key in a) acc[key] = (acc[key] || 0) + a[key] / N; }
  return acc;
}
const warmIni = (FALAS.find(f => f.quem === 'ajudante') || { ini: 1e9 }).ini;

function bocaPessoa(t) {
  const f = falaEm(t); if (!f || f.quem !== 'pessoa') return 0;
  for (const w of f.palavras || []) {
    if (t < w.s - 0.02 || t > w.e + 0.02) continue;
    const syl = Math.max(1, Math.round(w.w.replace(/[^a-zà-ú]/gi, '').length / 2.6));
    const fr = ((t - w.s) / Math.max(0.05, w.e - w.s)) * syl;
    return Math.pow(Math.abs(Math.sin(Math.PI * fr)), 0.7) * (0.55 + 0.45 * Math.abs(Math.sin(w.s * 13)));
  }
  if (!(f.palavras || []).length) return 0.5 + 0.5 * Math.sin(t * 21) * Math.sin(t * 7.3 + 1);
  return 0;
}

const BLINKS = []; { const r = rng(17); for (let t = 0.8; t < DURATION + 2; t += 2.2 + r() * 2.2) BLINKS.push(t); }
const AJ_BLINKS = []; { const r = rng(23); for (let t = 1.3; t < DURATION + 2; t += 2.4 + r() * 2.5) AJ_BLINKS.push(t); }

function posePessoa(t) {
  const e = suave(t);
  const falando = falaEm(t)?.quem === 'pessoa';
  const breath = Math.sin(t * 1.6) * 0.012;
  let blink = 0; for (const b of BLINKS) blink = Math.max(blink, 1 - Math.abs(t - b) / 0.09);
  const nod = falando ? 0.035 * Math.sin(t * 4.7) * Math.sin(t * 1.3 + 0.5) : 0;
  PERSON.posar({
    t, lean: e.lean + breath, torsoYaw: 0.15 + e.yaw * 0.12,
    yaw: e.yaw + 0.03 * Math.sin(t * 0.9), pitch: e.pitch + nod + 0.015 * Math.sin(t * 0.7), roll: 0.04 * Math.sin(t * 0.5) + e.sad * 0.05,
    smile: e.smile, sad: e.sad, surpresa: e.surpresa, blink, lazy: e.lazy, lookX: e.yaw > 0.3 ? 0.006 : 0,
    mouth: bocaPessoa(t), handOnCheek: e.cheek, gesto: e.gesto * (0.6 + 0.4 * Math.sin(t * 2.1)),
  });
  return e;
}

function hop(t, t0, h = 0.035, d = 0.34) { const u = (t - t0) / d; return u > 0 && u < 1 ? h * Math.sin(Math.PI * u) : 0; }
function squash(t, t0) { const u = (t - t0 + 0.08) / 0.08; return u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0; }
function poseAjudante(t, e, warmK, dim) {
  clawd.rotation.y = e.ajYaw;
  let y = 0, sq = 0;
  for (const h0 of PULOS) { y += hop(t, h0, 0.03); sq = Math.max(sq, squash(t, h0)); }
  const fimPulo = CARTAO - 0.5; y += hop(t, fimPulo, 0.06, 0.4); sq = Math.max(sq, squash(t, fimPulo));
  clawdBody.position.y = y;
  const breath = 1 + 0.025 * Math.sin(t * 2.6);
  clawdBody.scale.set(1 + sq * 0.08, breath - sq * 0.12, 1 + sq * 0.08);
  clawdLegs.forEach((l, i) => { l.rotation.x = y * 12 * (i % 2 ? 1 : -1); });
  const h = holoEm(t);
  const itens = h?.f.itens || [];
  const work = h && itens.length && t > h.f.ini && t < (h.f.fim_lista ?? itens[itens.length - 1]) ? 1 : 0;
  let joy = ramp(t, CARTAO - 0.6, CARTAO - 0.4);
  if (h && h.f.fim_lista) joy = Math.max(joy, ramp(t, h.f.fim_lista, h.f.fim_lista + 0.2) * (1 - ramp(t, h.f.fim_lista + 1.1, h.f.fim_lista + 1.5)));
  clawdArms.forEach((a, i) => {
    a.rotation.x = work * Math.sin(t * 32 + i * 2) * 0.7;
    a.rotation.z = (i ? 1 : -1) * (joy * 0.9 + 0.15 * Math.sin(t * 2.6 + i));
  });
  let blink = 0; for (const b of AJ_BLINKS) blink = Math.max(blink, 1 - Math.abs(t - b) / 0.08);
  clawdEyes.forEach(ey => { ey.scale.y = 1 - 0.85 * clamp(blink); });
  clawdM.emissiveIntensity = (CEN.brilhoAjudante ?? 0.38) * (0.5 + 0.5 * dim) + 0.15 * warmK;
  clawd.updateMatrixWorld(true);
  clawdBody.localToWorld(BEAM_SRC.set(0, 0.17, 0));
}

// ---------- planos de camera ----------
// Referencia: cena original sentada (cabeca ~ (0,1.19,-0.64), ajudante (0.42,0.745,-0.1)).
// Cada plano se desloca junto com a "ancora" (pessoa, ajudante ou o meio dos dois) do cenario atual.
const PLANOS = {
  aberto: { a: 'meio', p: [V(2.0, 1.8, 3.0), V(-0.2, 0.95, -0.8), V(1.6, 1.65, 2.45), V(-0.2, 0.97, -0.8)], fov: 48 },
  medio: { a: 'meio', p: [V(1.05, 1.36, 1.42), V(0.08, 1.02, -0.55), V(0.95, 1.35, 1.28), V(0.08, 1.02, -0.55)], fov: 46 },
  frente: { a: 'pessoa', p: [V(0.2, 1.32, 1.55), V(0.32, 1.12, -0.45), V(0.22, 1.31, 1.4), V(0.32, 1.12, -0.45)], fov: 52 },
  ombro: { a: 'pessoa', p: [V(0.34, 1.25, 1.35), V(0.3, 1.16, -0.5), V(0.32, 1.25, 1.22), V(0.3, 1.17, -0.5)], fov: 55 },
  holograma: { a: 'ajudante', p: [V(0.48, 1.1, 1.1), V(0.5, 1.1, -0.15), V(0.48, 1.11, 0.98), V(0.5, 1.1, -0.15)], fov: 58 },
  ajudante: { a: 'ajudante', p: [V(-0.2, 0.97, 0.4), V(0.42, 0.96, -0.1), V(-0.11, 0.95, 0.32), V(0.42, 0.96, -0.1)], fov: 44 },
  rosto: { rosto: { dist: [1.0, 0.8], side: [0.28, 0.2], lift: [0.03, 0.02], aim: -0.02 }, fov: 36 },
  olhos: { rosto: { dist: [0.62, 0.54], side: [0.06, 0.05], lift: [0.005, 0.005], aim: 0.0 }, fov: 30 },
};
Object.assign(PLANOS, CEN.planos || {}); // cenario pode trocar/criar planos (coordenadas absolutas: a: 'fixo')
PERSON.posar({ t: 0, lean: 0.06, yaw: 0, pitch: 0, roll: 0, smile: 0, sad: 0, blink: 0, lookX: 0, mouth: 0 });
const HEAD0 = V(0, 1.19, -0.64), AJ0 = V(0.42, 0.745, -0.1);
const headRest = PERSON.head.localToWorld(V(0, 0.12, 0));
const dPessoa = headRest.clone().sub(HEAD0), dAj = V(AJ_POS[0], MESA_Y, AJ_POS[1]).sub(AJ0);
const DELTA = { pessoa: dPessoa, ajudante: dAj, meio: dPessoa.clone().add(dAj).multiplyScalar(0.5), fixo: V(0, 0, 0) };

function planoPadrao(f, i, nPessoa) {
  if (f.quem === 'ajudante') return f.holograma ? 'holograma' : 'ajudante';
  if (i === 0) return 'medio';
  if (f.emocao === 'duvida' || f.emocao === 'cansado') return 'rosto';
  if (FALAS[i - 1]?.holograma) return 'frente'; // holograma ainda aberto: plano que mostra pessoa + painel
  return ['frente', 'medio', 'ombro'][nPessoa % 3];
}
const SHOTS = [];
{
  let nP = 0;
  FALAS.forEach((f, i) => {
    const lista = Array.isArray(f.plano) ? f.plano : [f.plano || planoPadrao(f, i, nP)];
    if (f.quem === 'pessoa') nP++;
    const a = i === 0 ? 0 : f.ini - 0.12;
    const b = FALAS[i + 1] ? FALAS[i + 1].ini - 0.12 : Math.min(CARTAO, f.fim + 0.6);
    lista.forEach((nome, k) => SHOTS.push({ a: a + (b - a) * k / lista.length, b: a + (b - a) * (k + 1) / lista.length, nome: PLANOS[nome] ? nome : 'medio' }));
  });
  if (!SHOTS.length) SHOTS.push({ a: 0, b: DURATION, nome: 'medio' });
  const ult = SHOTS[SHOTS.length - 1];
  if (ROTEIRO.plano_final || CARTAO - ult.b >= 1.2) SHOTS.push({ a: ult.b, b: DURATION + 1, nome: ROTEIRO.plano_final || 'rosto' });
  else ult.b = DURATION + 1; // sobra pouco ate o cartao: segura o ultimo plano em vez de um corte rapido
  for (let i = SHOTS.length - 1; i > 0; i--) if (SHOTS[i].nome === SHOTS[i - 1].nome) { SHOTS[i - 1].b = SHOTS[i].b; SHOTS.splice(i, 1); }
}
const forcarPlano = params.get('plano');
function cameraEm(t) {
  let sh = SHOTS.find(s => t >= s.a && t < s.b) || SHOTS[SHOTS.length - 1];
  if (forcarPlano) sh = { a: 0, b: DURATION, nome: forcarPlano };
  const pl = PLANOS[sh.nome];
  const u = clamp((t - sh.a) / Math.max(0.1, Math.min(sh.b - sh.a, 6)));
  const p = smooth(u) * 0.6 + u * 0.4;
  let tgt;
  if (pl.rosto) {
    const f = pl.rosto, q = PERSON.head.getWorldQuaternion(new THREE.Quaternion());
    const eye = PERSON.head.localToWorld(V(0, 0.128, 0.1));
    const fwd = V(0, 0, 1).applyQuaternion(q).setY(0).normalize(), up = V(0, 1, 0), side = V(fwd.z, 0, -fwd.x);
    camera.position.copy(eye).addScaledVector(fwd, lerp(f.dist[0], f.dist[1], p)).addScaledVector(side, lerp(f.side[0], f.side[1], p)).addScaledVector(up, lerp(f.lift[0], f.lift[1], p));
    tgt = eye.clone().addScaledVector(up, f.aim);
  } else {
    const d = DELTA[pl.a || 'meio'];
    camera.position.lerpVectors(pl.p[0], pl.p[2], p).add(d);
    tgt = new THREE.Vector3().lerpVectors(pl.p[1], pl.p[3], p).add(d);
  }
  const hand = pl.rosto ? 0.0015 : 0.004;
  camera.position.x += Math.sin(t * 1.3) * hand + Math.sin(t * 2.7) * hand * 0.4;
  camera.position.y += Math.sin(t * 1.7 + 1) * hand * 0.7;
  camera.fov = pl.fov; camera.updateProjectionMatrix(); camera.lookAt(tgt);
}

// ---------- conteudo do holograma ----------
const CYAN = '#7fe3ff';
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function fitText(c, txt, maxW) { let s = String(txt); while (s.length > 3 && c.measureText(s).width > maxW) s = s.slice(0, -2) + '…'; return s; }
function drawPanel(t, holo) {
  const c = pctx; c.clearRect(0, 0, 840, 600);
  const H0 = holo.f.holograma; const tipo = H0.tipo || 'logo';
  const warm = tipo === 'logo';
  const line = warm ? '#ffb184' : CYAN;
  c.globalAlpha = 1; c.textAlign = 'left';
  c.fillStyle = warm ? 'rgba(38,16,10,0.82)' : 'rgba(6,22,40,0.84)'; rrect(c, 6, 6, 828, 588, 26); c.fill();
  c.lineWidth = 4; c.strokeStyle = line; rrect(c, 6, 6, 828, 588, 26); c.stroke();
  c.fillStyle = warm ? 'rgba(255,170,120,0.05)' : 'rgba(127,227,255,0.05)';
  for (let y = 10; y < 590; y += 6) c.fillRect(10, y, 820, 2);
  drawSpark(c, 62, 62, 46, AJ_COR);
  c.fillStyle = '#ffffff'; c.font = '600 34px Inter'; c.textBaseline = 'middle';
  c.fillText(ASSISTANT.name, 100, 64);
  const f = holo.f, itensT = f.itens || [];
  const prog = clamp((t - f.ini) / Math.max(0.3, f.fim - f.ini));
  if (tipo === 'lista') {
    const itens = (H0.itens || []).slice(0, 4);
    const st = H0.status || ['Pendente', 'Feito'];
    c.fillStyle = line; c.font = '600 32px Inter';
    c.fillText(fitText(c, H0.titulo || '', 760), 40, 140);
    const passo = itens.length > 3 ? 78 : 92;
    itens.forEach((it, i) => {
      const y = 205 + i * passo;
      const done = itensT[i] != null ? ramp(t, itensT[i], itensT[i] + 0.15) : 0;
      c.globalAlpha = 0.9; c.strokeStyle = 'rgba(127,227,255,0.35)'; c.lineWidth = 2; rrect(c, 30, y - 34, 780, passo - 16, 14); c.stroke();
      c.globalAlpha = 1; c.fillStyle = '#e8f7ff'; c.font = '500 30px Inter';
      const cols = Array.isArray(it) ? it : [it];
      c.fillText(fitText(c, cols[0], cols[1] ? 250 : 520), 52, y);
      if (cols[1]) { c.fillStyle = 'rgba(232,247,255,0.7)'; c.fillText(fitText(c, cols[1], 280), 310, y); }
      const ok = done > 0.5, pw = 200, px = 590;
      c.fillStyle = ok ? `rgba(70,220,130,${0.25 + 0.2 * done})` : 'rgba(160,180,200,0.18)';
      rrect(c, px, y - 22, pw, 44, 22); c.fill();
      c.fillStyle = ok ? '#6dffa8' : 'rgba(220,235,245,0.75)'; c.font = '600 24px Inter';
      c.textAlign = 'center'; c.fillText(fitText(c, (ok ? '✓ ' : '') + (ok ? st[1] : st[0]), pw - 16), px + pw / 2, y + 1); c.textAlign = 'left';
    });
    const fin = f.fim_lista != null ? ramp(t, f.fim_lista, f.fim_lista + 0.3) : 0;
    if (fin > 0 && H0.fim) {
      c.globalAlpha = fin; c.fillStyle = '#ffffff'; c.font = '600 50px Inter'; c.textAlign = 'center';
      c.fillText(fitText(c, H0.fim, 760), 420, itens.length > 3 ? 540 : 520); c.textAlign = 'left'; c.globalAlpha = 1;
    }
  } else if (tipo === 'numero') {
    c.fillStyle = line; c.font = '600 32px Inter'; c.fillText(fitText(c, H0.titulo || '', 760), 40, 140);
    const alvoN = Number(H0.valor) || 0, k = smooth(clamp(prog * 1.4));
    const n = alvoN * k;
    const casas = H0.casas ?? (Number.isInteger(alvoN) ? 0 : 1);
    const num = n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
    c.fillStyle = '#ffffff'; c.font = '700 120px Inter'; c.textAlign = 'center';
    c.fillText(fitText(c, (H0.prefixo || '') + num + (H0.sufixo || ''), 780), 420, 310);
    if (H0.subtitulo) { c.globalAlpha = ramp(t, f.ini + (f.fim - f.ini) * 0.7, f.ini + (f.fim - f.ini) * 0.7 + 0.3); c.fillStyle = '#6dffa8'; c.font = '600 38px Inter'; c.fillText(fitText(c, H0.subtitulo, 760), 420, 440); c.globalAlpha = 1; }
    c.textAlign = 'left';
  } else if (tipo === 'mensagem') {
    c.fillStyle = line; c.font = '600 32px Inter'; c.fillText(fitText(c, H0.titulo || 'Mensagens', 760), 40, 140);
    const bolha = (txt, lado, y, a, cor, corT) => {
      if (a <= 0) return;
      c.globalAlpha = a; c.font = '500 30px Inter';
      const linhas = wrapLines(c, txt, 520).slice(0, 3); const w = Math.min(600, Math.max(...linhas.map(l => c.measureText(l).width)) + 48), h = 30 + linhas.length * 40;
      const x = lado === 'e' ? 40 : 800 - w;
      c.fillStyle = cor; rrect(c, x, y, w, h, 22); c.fill();
      c.fillStyle = corT; linhas.forEach((l, j) => c.fillText(l, x + 24, y + 35 + j * 40)); c.globalAlpha = 1;
    };
    bolha(H0.de ? `${H0.de}: ${H0.texto || ''}` : (H0.texto || ''), 'e', 190, 1, 'rgba(232,247,255,0.16)', '#e8f7ff');
    const resp = H0.resposta || '';
    const k = clamp((prog - 0.15) / 0.6);
    if (k > 0) bolha(resp.slice(0, Math.ceil(resp.length * k)), 'd', 340, 1, 'rgba(70,220,130,0.35)', '#eafff2');
  } else { // logo / brilho
    const pulse = 0.85 + 0.15 * Math.sin(t * 3);
    if (H0.texto) { c.fillStyle = '#ffffff'; c.font = '600 54px Inter'; c.textAlign = 'center'; wrapLines(c, H0.texto, 720).slice(0, 3).forEach((l, j) => c.fillText(l, 420, 470 + j * 62 - (wrapLines(c, H0.texto, 720).length - 1) * 31)); c.textAlign = 'left'; }
    c.save(); c.shadowColor = AJ_COR; c.shadowBlur = 50 * pulse;
    drawSpark(c, 420, H0.texto ? 260 : 300, H0.texto ? 140 : 190, AJ_COR); c.restore();
  }
  panelTex.needsUpdate = true;
}
function drawScreen(warmK) {
  const c = screenCanvas.getContext('2d');
  c.fillStyle = warmK > 0 ? `rgb(${lerp(28, 52, warmK)},${lerp(30, 34, warmK)},${lerp(36, 30, warmK)})` : '#1c1e24';
  c.fillRect(0, 0, 512, 330);
  c.fillStyle = '#2a2d35'; c.fillRect(0, 0, 120, 330);
  drawSpark(c, 256, 120, 50, AJ_COR);
  c.fillStyle = 'rgba(255,255,255,0.5)'; for (let i = 0; i < 4; i++) c.fillRect(170, 180 + i * 22, 180 - i * 30, 8);
  c.fillStyle = '#34373f'; c.fillRect(150, 280, 220, 30);
  screenTex.needsUpdate = true;
}

// ---------- legendas e cartao final ----------
const grain = [0, 1, 2, 3].map(i => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const id = x.createImageData(256, 256); const r = rng(100 + i);
  for (let p = 0; p < id.data.length; p += 4) { const v = r() * 255; id.data[p] = id.data[p + 1] = id.data[p + 2] = v; id.data[p + 3] = 255; }
  x.putImageData(id, 0, 0); return c;
});
function wrapLines(ctx, text, maxW) {
  const words = String(text).split(' '); const lines = []; let cur = '';
  for (const w of words) { const test = cur ? cur + ' ' + w : w; if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test; }
  if (cur) lines.push(cur); return lines;
}
const CAP_Y = MARCA.legenda_y || 400; // abaixo da zona morta do topo do Shorts (~220 px)
function drawCaption(ctx, t) {
  for (const f of FALAS) {
    for (const L of f.legendas || []) {
      const a = L.ini, b = L.fim;
      if (t < a - 0.01 || t > b + 0.15) continue;
      const k = ramp(t, a, a + 0.12) * (1 - ramp(t, b, b + 0.12));
      ctx.save(); ctx.globalAlpha = k;
      let y = CAP_Y + (1 - k) * 10;
      ctx.font = '600 50px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.letterSpacing = '-0.5px';
      const lines = wrapLines(ctx, L.texto, 820);
      if (f.quem === 'ajudante') {
        ctx.font = '600 32px Inter';
        const lw = ctx.measureText(ASSISTANT.name).width;
        ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 14;
        drawSpark(ctx, 540 - lw / 2 - 10, y + 17, 34, AJ_COR);
        ctx.fillStyle = AJ_COR; ctx.textAlign = 'left'; ctx.fillText(ASSISTANT.name, 540 - lw / 2 + 14, y);
        ctx.textAlign = 'center'; y += 52;
      }
      ctx.font = '600 50px Inter';
      ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 2;
      ctx.fillStyle = MARCA.cor_legenda || '#ffffff';
      for (const l of lines) { ctx.fillText(l, 540, y); y += 62; }
      ctx.restore();
    }
  }
}
function drawEnd(ctx, t) {
  const k = ramp(t, CARTAO, CARTAO + 0.6);
  if (k <= 0) return;
  ctx.save();
  ctx.globalAlpha = k * 0.94; ctx.fillStyle = logoBg; ctx.fillRect(0, 0, W, H);
  const lk = ramp(t, CARTAO + 0.3, CARTAO + 0.9);
  ctx.globalAlpha = lk;
  if (logoImg) {
    const dw = BRAND.logoWidth, dh = dw * logoImg.naturalHeight / logoImg.naturalWidth;
    ctx.globalCompositeOperation = 'lighten';
    ctx.drawImage(logoImg, (W - dw) / 2, 760 - dh / 2 - (1 - lk) * 8, dw, dh);
    ctx.globalCompositeOperation = 'source-over';
  } else {
    ctx.font = '700 72px Inter'; ctx.letterSpacing = '12px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = BRAND.text; ctx.fillText(BRAND.nome, 540, 760 - (1 - lk) * 8);
  }
  const ck = ramp(t, CARTAO + 0.7, CARTAO + 1.3);
  ctx.globalAlpha = ck; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.font = '600 54px Inter'; ctx.letterSpacing = '-0.5px';
  const y0 = 980 + (1 - ck) * 10;
  const cta = BRAND.cta[VARIANT] || BRAND.cta.reels;
  const texto = cta.texto.replace('{PALAVRA}', '\u0001' + BRAND.palavra + '\u0002');
  const linhas = wrapLines(ctx, texto.replace(/[\u0001\u0002]/g, ''), 860);
  // pinta a palavra-chave na cor de destaque
  let dentro = false; let iTxt = 0;
  linhas.forEach((ln, li) => {
    const partes = []; let cur = '';
    for (const ch of ln) {
      while (texto[iTxt] === '\u0001' || texto[iTxt] === '\u0002') { if (cur) partes.push([cur, dentro]); cur = ''; dentro = texto[iTxt] === '\u0001'; iTxt++; }
      cur += ch; iTxt++;
    }
    while (texto[iTxt] === '\u0001' || texto[iTxt] === '\u0002') { if (cur) partes.push([cur, dentro]); cur = ''; dentro = texto[iTxt] === '\u0001'; iTxt++; }
    if (cur) partes.push([cur, dentro]);
    if (texto[iTxt] === ' ') iTxt++;
    drawMixed(ctx, partes.map(([s, d]) => [s, d ? BRAND.accent : BRAND.text]), 540, y0 + li * 68);
  });
  if (cta.nota) { ctx.font = '500 34px Inter'; ctx.fillStyle = BRAND.muted; ctx.fillText(cta.nota, 540, y0 + linhas.length * 68 + 34); }
  ctx.restore();
}
function drawMixed(ctx, parts, cx, y) {
  const total = parts.reduce((s, [txt]) => s + ctx.measureText(txt).width, 0);
  let x = cx - total / 2; ctx.textAlign = 'left';
  for (const [txt, col] of parts) { ctx.fillStyle = col; ctx.fillText(txt, x, y); x += ctx.measureText(txt).width; }
  ctx.textAlign = 'center';
}

// ---------- quadro ----------
let lastScreenWarm = -1;
function frame(t) {
  const e = posePessoa(t);
  const dim = e.dim;
  const warmK = ramp(t, warmIni - 0.2, warmIni + 1.0) * (CEN.calor ?? 1);
  poseAjudante(t, e, warmK, dim);
  CEN.atualizar?.(t, { dim, warmK, camera });
  cameraEm(t);

  screenLight.color.set('#cfe6ff').lerp(new THREE.Color('#ffb07a'), warmK);
  screenLight.intensity = LUZ_TELA * (0.35 + 0.65 * dim) + (LUZ_TELA ? 1.2 : 0) * warmK;
  warmLight.intensity = (CEN.luzCalor ?? 0.9) * warmK;
  renderer.toneMappingExposure = (CEN.exposicao ?? 1.05) * (0.8 + 0.2 * dim);

  const h = holoEm(t);
  let vis = 0;
  if (h) { vis = ramp(t, h.a, h.a + 0.35) * (1 - ramp(t, h.b, h.b + 0.25)); if (t < h.a + 0.35) vis *= 0.6 + 0.4 * (Math.sin(t * 90) > 0 ? 1 : 0); }
  if (vis > 0.001) drawPanel(t, h);
  panel.visible = beam.visible = vis > 0.001;
  panelMat.opacity = vis;
  panel.position.copy(HOLO_POS);
  panel.lookAt(camera.position.x, panel.position.y, camera.position.z);
  panelLight.position.copy(panel.position);
  const warmHolo = h && (h.f.holograma.tipo || 'logo') === 'logo';
  panelLight.color.set(warmHolo ? '#ff9a5c' : '#4fd0ff');
  panelLight.intensity = 1.2 * vis;
  panel.updateMatrixWorld(true);
  const c4 = [V(-0.21, -0.15, 0), V(0.21, -0.15, 0), V(0.21, 0.15, 0), V(-0.21, 0.15, 0)].map(v => v.applyMatrix4(panel.matrixWorld));
  const pos = beamGeo.attributes.position.array, col = beamGeo.attributes.color.array;
  const bc = warmHolo ? [1, 0.55, 0.3] : [0.35, 0.85, 1];
  for (let f = 0; f < 4; f++) {
    const tri = [BEAM_SRC, c4[f], c4[(f + 1) % 4]];
    tri.forEach((v, j) => {
      const idx = f * 3 + j; pos[idx * 3] = v.x; pos[idx * 3 + 1] = v.y; pos[idx * 3 + 2] = v.z;
      col[idx * 4] = bc[0]; col[idx * 4 + 1] = bc[1]; col[idx * 4 + 2] = bc[2]; col[idx * 4 + 3] = (j === 0 ? 0.32 : 0.04) * vis;
    });
  }
  beamGeo.attributes.position.needsUpdate = true; beamGeo.attributes.color.needsUpdate = true;
  const sw = Math.round(warmK * 20) / 20;
  if (sw !== lastScreenWarm) { drawScreen(sw); lastScreenWarm = sw; }
  screenMat.color.setScalar(0.45 + 0.55 * dim);

  renderer.render(scene, camera);

  octx.globalAlpha = 1; octx.globalCompositeOperation = 'source-over';
  octx.drawImage(renderer.domElement, 0, 0);
  const vin = CEN.vinheta ?? 0.55;
  const g = octx.createRadialGradient(540, 900, 300, 540, 960, 1250);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${vin + 0.2 * (1 - dim)})`);
  octx.fillStyle = g; octx.fillRect(0, 0, W, H);
  octx.globalAlpha = 0.045; octx.globalCompositeOperation = 'overlay';
  octx.fillStyle = octx.createPattern(grain[Math.floor(t * 30) % 4], 'repeat'); octx.fillRect(0, 0, W, H);
  octx.globalAlpha = 1; octx.globalCompositeOperation = 'source-over';
  if (!params.get('semtexto')) { drawCaption(octx, t); drawEnd(octx, t); }
}

window.renderAt = (t, quality = 0.95) => { frame(t); return out.toDataURL('image/jpeg', quality).split(',')[1]; };
// brilho medio da imagem 3D (sem textos): perto de 0 = quadro preto (WebGL perdeu o contexto)
const mini = document.createElement('canvas'); mini.width = mini.height = 16; const mctx = mini.getContext('2d', { willReadFrequently: true });
window.brilho = () => { mctx.drawImage(renderer.domElement, 0, 0, 16, 16); const d = mctx.getImageData(0, 0, 16, 16).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i + 1] + d[i + 2]) / 3; return s / 256; };
await loadAssets();
drawScreen(0);
window.DURATION = DURATION;
window.PLANOS_USADOS = SHOTS.map(s => [Number(s.a.toFixed(2)), Number(s.b.toFixed(2)), s.nome]);
window.ready = true;
