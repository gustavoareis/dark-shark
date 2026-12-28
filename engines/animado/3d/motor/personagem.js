// Personagem low-poly montado a partir de personagem.json (pele, cabelo, barba, roupa, oculos).
// Adaptado de lowpoly-reel (c) 2026 Stochos, licenca MIT.
import * as THREE from 'three';
import { mat, box, rng, clamp, V } from './cenarios/base.js';

export const PADRAO = {
  nome: 'Pessoa',
  pele: '#d9a07a',
  cabelo: { estilo: 'curto', cor: '#3a2618' },   // curto | espetado | comprido | longo | coque | careca
  barba: { tem: false, cor: '#2a1c12', estilo: 'cheia' }, // cheia | aparada | cavanhaque | bigode
  roupa: { cor: '#2c47a8', icone: null },        // icone: { forma: letra|circulo|estrela|coracao|raio|pixels, texto, cor, grade }
  calca: '#1c2133',
  sapato: '#15110f',
  oculos: { tem: false, cor: '#151515' },
  batom: null,
  ombros: 1.0,
};

function mescla(a, b) {
  const o = { ...a };
  for (const k of Object.keys(b || {})) {
    o[k] = (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') ? { ...a[k], ...b[k] } : b[k];
  }
  return o;
}

function texturaIcone(ic) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = ic.cor || '#e8743b'; x.strokeStyle = ic.cor || '#e8743b';
  const f = ic.forma || 'letra';
  if (f === 'circulo') { x.beginPath(); x.arc(64, 64, 46, 0, Math.PI * 2); x.fill(); }
  else if (f === 'estrela') {
    x.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 22 : 54, a = -Math.PI / 2 + i * Math.PI / 5; x.lineTo(64 + r * Math.cos(a), 66 + r * Math.sin(a)); }
    x.fill();
  } else if (f === 'coracao') {
    x.beginPath(); x.moveTo(64, 110);
    x.bezierCurveTo(10, 70, 18, 18, 64, 42); x.bezierCurveTo(110, 18, 118, 70, 64, 110); x.fill();
  } else if (f === 'raio') {
    x.beginPath(); [[74, 8], [30, 72], [60, 72], [48, 120], [98, 52], [66, 52], [80, 8]].forEach(([a, b]) => x.lineTo(a, b)); x.fill();
  } else if (f === 'pixels' && Array.isArray(ic.grade)) {
    const g = ic.grade, n = Math.max(g.length, ...g.map(l => l.length)), s = 112 / n;
    g.forEach((l, j) => [...l].forEach((ch, i) => { if (ch !== '.' && ch !== ' ') x.fillRect(8 + i * s, 8 + j * s + (n - g.length) * s / 2, s + 0.5, s + 0.5); }));
  } else {
    const txt = String(ic.texto || 'A').slice(0, 3);
    x.font = `700 ${txt.length > 1 ? 120 / txt.length + 20 : 104}px Inter, Arial, sans-serif`;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 64, 70);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const UP = new THREE.Vector3(0, 1, 0);
function place(mesh, a, b) {
  const d = new THREE.Vector3().subVectors(b, a); const len = d.length();
  mesh.position.copy(a); mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(UP, d.normalize());
}
function ik(S, Wt, a, b, pole) {
  const d = Math.min(S.distanceTo(Wt), a + b - 1e-4);
  const dir = new THREE.Vector3().subVectors(Wt, S).normalize();
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(a * a - x * x, 0));
  const p = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
  const wrist = S.clone().add(dir.clone().multiplyScalar(d));
  return { elbow: S.clone().add(dir.multiplyScalar(x)).add(p.multiplyScalar(h)), wrist };
}

// pose: 'sentado' (cadeira atras da mesa) ou 'em_pe' (atras de um balcao). mesaY = altura do tampo.
export function criarPersonagem(scene, cfgIn, pose = 'sentado', mesaY = 0.745) {
  const cfg = mescla(PADRAO, cfgIn || {});
  const emPe = pose === 'em_pe';
  const skinM = mat(cfg.pele), hairM = mat(cfg.cabelo.cor), roupaM = mat(cfg.roupa.cor), pantsM = mat(cfg.calca),
    darkM = mat(cfg.sapato), whiteM = mat('#f4f1ea'), beardM = mat(cfg.barba.cor || cfg.cabelo.cor);
  const browM = cfg.cabelo.estilo === 'careca' ? beardM : hairM;

  const baseZ = emPe ? -0.6 : -0.66;
  const hipY = emPe ? 0.95 : 0.5;
  const char = new THREE.Group(); char.position.set(0, 0, baseZ); scene.add(char);
  const hips = new THREE.Group(); hips.position.set(0, hipY, 0); char.add(hips);
  const torso = new THREE.Group(); hips.add(torso);
  const torsoMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.15, 0.5, 7), roupaM);
  torsoMesh.scale.set(cfg.ombros, 1, 0.62); torsoMesh.position.y = 0.26; torsoMesh.castShadow = true; torso.add(torsoMesh);
  if (emPe) { // quadril/cintura visivel em pe
    const cint = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.12, 7), pantsM);
    cint.scale.z = 0.66; cint.position.y = -0.03; cint.castShadow = true; torso.add(cint);
  }
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.04, 7), roupaM);
  collar.position.y = 0.51; torso.add(collar);
  if (cfg.roupa.icone) {
    const ic = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.075),
      new THREE.MeshBasicMaterial({ map: texturaIcone(cfg.roupa.icone), transparent: true, toneMapped: false }));
    ic.position.set(0.066 * cfg.ombros, 0.33, 0.089); ic.rotation.y = 0.29; torso.add(ic);
  }
  const neck = new THREE.Group(); neck.position.set(0, 0.5, 0.0); torso.add(neck);
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 6), skinM);
  neckMesh.position.y = 0.04; neck.add(neckMesh);
  const head = new THREE.Group(); head.position.set(0, 0.07, 0.01); neck.add(head);
  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.115, 1), skinM);
  skull.scale.set(0.86, 1.06, 0.95); skull.position.set(0, 0.12, 0); skull.castShadow = true; head.add(skull);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.15), skinM);
  jaw.position.set(0, 0.055, 0.012); head.add(jaw);
  for (const s of [-1, 1]) box(0.022, 0.05, 0.035, skinM, s * 0.098, 0.115, 0.0, head); // orelhas

  // ---- cabelo ----
  const est = cfg.cabelo.estilo;
  const capa = () => {
    const h = new THREE.Mesh(new THREE.IcosahedronGeometry(0.121, 1), hairM);
    h.scale.set(0.9, 0.86, 0.98); h.position.set(0, 0.168, -0.022); h.castShadow = true; head.add(h); return h;
  };
  if (est === 'espetado') {
    capa();
    const r2 = rng(42);
    for (let i = 0; i < 16; i++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 4), hairM);
      const a = -0.4 + (i / 15) * 3.9, rr = 0.07 + r2() * 0.03;
      tuft.position.set(Math.cos(a) * rr * 0.9, 0.235 + r2() * 0.02, Math.sin(a) * rr - 0.01);
      tuft.rotation.set(Math.sin(a) * 0.9 + 0.3, r2() * 3, -Math.cos(a) * 0.9); head.add(tuft);
    }
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 4), hairM);
      f.position.set(-0.05 + i * 0.026, 0.205, 0.075); f.rotation.set(2.2, 0, -0.6 + i * 0.25); head.add(f);
    }
    for (const s of [-1, 1]) box(0.02, 0.07, 0.07, hairM, s * 0.093, 0.165, -0.01, head);
  } else if (est === 'curto') { // social: topo arrumado, laterais batidas acima da orelha
    const h = capa(); h.scale.set(0.9, 0.62, 0.96); h.position.set(0, 0.2, -0.018);
    const nuca = box(0.17, 0.07, 0.05, hairM, 0, 0.17, -0.085, head);
    for (const s of [-1, 1]) box(0.012, 0.04, 0.08, hairM, s * 0.096, 0.175, -0.01, head);
  } else if (est === 'curto-antigo') {
    capa();
    for (let i = 0; i < 5; i++) { const f = box(0.034, 0.02, 0.05, hairM, -0.056 + i * 0.028, 0.226 - Math.abs(i - 2) * 0.004, 0.06, head); f.rotation.x = 0.35; }
    for (const s of [-1, 1]) box(0.02, 0.06, 0.07, hairM, s * 0.093, 0.165, -0.01, head);
  } else if (est === 'comprido') { // penteado pra tras, ate o ombro
    const h = capa(); h.scale.set(0.95, 0.9, 1.05); h.position.set(0, 0.17, -0.03);
    const tras = box(0.2, 0.26, 0.07, hairM, 0, 0.08, -0.085, head); tras.rotation.x = 0.12;
    for (const s of [-1, 1]) {
      const lado = box(0.045, 0.22, 0.1, hairM, s * 0.095, 0.07, -0.05, head); lado.rotation.z = s * 0.08;
      box(0.05, 0.08, 0.08, hairM, s * 0.105, -0.05, -0.06, head);
    }
    for (let i = 0; i < 6; i++) { const f = box(0.022, 0.012, 0.16, hairM, -0.065 + i * 0.026, 0.245 - Math.abs(i - 2.5) * 0.006, -0.02, head); f.rotation.x = -0.25; }
  } else if (est === 'longo') { // solto, passando do ombro, com franja de lado
    const h = capa(); h.scale.set(0.97, 0.92, 1.05); h.position.set(0, 0.172, -0.025);
    const tras = box(0.23, 0.42, 0.08, hairM, 0, 0.0, -0.08, head); tras.rotation.x = 0.1;
    for (const s of [-1, 1]) {
      const lado = box(0.05, 0.36, 0.11, hairM, s * 0.1, 0.02, -0.02, head); lado.rotation.z = s * 0.1;
      box(0.06, 0.1, 0.09, hairM, s * 0.115, -0.17, -0.04, head);
    }
    const franja = box(0.13, 0.05, 0.05, hairM, -0.02, 0.215, 0.07, head); franja.rotation.set(0.45, 0, 0.25);
  } else if (est === 'coque') {
    const h = capa(); h.scale.set(0.93, 0.9, 1.0);
    const bun = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), hairM); bun.position.set(0, 0.27, -0.07); bun.castShadow = true; head.add(bun);
    for (const s of [-1, 1]) box(0.02, 0.07, 0.07, hairM, s * 0.093, 0.165, -0.01, head);
  }
  // careca: nada

  // ---- barba ----
  if (cfg.barba.tem) {
    const e = cfg.barba.estilo || 'cheia';
    if (e === 'cheia') {
      box(0.15, 0.05, 0.05, beardM, 0, 0.03, 0.085, head);
      box(0.11, 0.025, 0.04, beardM, 0, 0.053, 0.095, head);
      for (const s of [-1, 1]) { box(0.035, 0.09, 0.07, beardM, s * 0.07, 0.07, 0.07, head); box(0.03, 0.08, 0.06, beardM, s * 0.092, 0.11, 0.035, head); }
    } else if (e === 'aparada') { // cheia, mas rente ao rosto
      box(0.15, 0.045, 0.05, beardM, 0, 0.033, 0.085, head);
      box(0.11, 0.022, 0.04, beardM, 0, 0.054, 0.095, head);
      for (const s of [-1, 1]) { box(0.03, 0.08, 0.065, beardM, s * 0.07, 0.07, 0.07, head); box(0.022, 0.06, 0.05, beardM, s * 0.09, 0.105, 0.035, head); }
    } else if (e === 'cavanhaque') {
      box(0.06, 0.045, 0.04, beardM, 0, 0.032, 0.09, head);
    }
    box(0.07, 0.014, 0.02, beardM, 0, 0.083, 0.106, head); // bigode
  }

  box(0.022, 0.035, 0.03, skinM, 0, 0.105, 0.108, head); // nariz
  const eyes = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * 0.038, 0.128, 0.1); head.add(g);
    box(0.03, 0.017, 0.008, whiteM, 0, 0, 0, g);
    const pupil = box(0.014, 0.015, 0.008, darkM, 0, 0, 0.003, g);
    const glint = box(0.004, 0.004, 0.004, new THREE.MeshBasicMaterial({ color: '#ffffff' }), 0.003, 0.004, 0.008, g);
    const lid = box(0.034, 0.02, 0.012, skinM, 0, 0.01, 0.004, g); lid.geometry.translate(0, -0.01, 0);
    const brow = box(0.038, 0.009, 0.012, browM, 0, 0.024, 0.004, g);
    eyes.push({ g, pupil, glint, lid, brow, s });
  }
  if (cfg.oculos.tem) {
    const om = mat(cfg.oculos.cor || '#151515', { roughness: 0.4 });
    for (const s of [-1, 1]) {
      const cx = s * 0.04, cy = 0.127, z = 0.113;
      box(0.05, 0.006, 0.006, om, cx, cy + 0.019, z, head); box(0.05, 0.006, 0.006, om, cx, cy - 0.019, z, head);
      box(0.006, 0.044, 0.006, om, cx - 0.025, cy, z, head); box(0.006, 0.044, 0.006, om, cx + 0.025, cy, z, head);
      box(0.006, 0.006, 0.11, om, s * 0.1, cy + 0.015, 0.055, head); // haste
    }
    box(0.03, 0.005, 0.006, om, 0, 0.13, 0.113, head); // ponte
  }
  const bocaCor = cfg.batom || (cfg.barba.tem ? '#3a1512' : '#5a2620');
  const mouth = box(0.046, 0.007, 0.01, mat(bocaCor), 0, 0.068, 0.108, head);
  const corners = [-1, 1].map(s => box(0.012, 0.005, 0.008, mat(bocaCor), s * 0.022, 0.07, 0.102, head));

  function limb(r1, r2, m) {
    const g = new THREE.CylinderGeometry(r2, r1, 1, 6); g.translate(0, 0.5, 0);
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; scene.add(mesh); return mesh;
  }
  const arms = [-1, 1].map(s => ({
    s, upper: limb(0.052, 0.046, roupaM), fore: limb(0.046, 0.04, roupaM),
    hand: (() => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.035), skinM); m.geometry.translate(0, 0.05, 0); m.castShadow = true; scene.add(m); return m; })(),
  }));
  const legs = [-1, 1].map(() => ({ thigh: limb(0.075, 0.065, pantsM), shin: limb(0.06, 0.05, pantsM), shoe: box(0.1, 0.07, 0.24, darkM) }));
  legs.forEach(l => scene.add(l.shoe));

  // e = { t, lean, yaw, pitch, roll, smile, sad, blink, lazy, lookX, mouth, handOnCheek, gesto }
  function posar(e) {
    const { t } = e;
    torso.rotation.set(e.lean, e.torsoYaw ?? 0.15, 0);
    neck.rotation.set(e.pitch * 0.4, e.yaw * 0.4, e.roll * 0.4);
    head.rotation.set(e.pitch * 0.6, e.yaw * 0.6, e.roll * 0.6);
    for (const ey of eyes) {
      ey.lid.scale.y = Math.max(clamp(e.blink, 0, 1), e.lazy ?? 0.05);
      ey.lid.position.y = 0.012;
      ey.brow.rotation.z = -ey.s * e.sad * 0.35 + ey.s * e.smile * 0.05 - ey.s * (e.surpresa || 0) * 0.1;
      ey.brow.position.y = 0.024 + e.sad * 0.004 + e.smile * 0.003 + (e.surpresa || 0) * 0.008;
      ey.pupil.position.x = e.lookX; ey.glint.position.x = 0.003 + e.lookX;
    }
    mouth.scale.set(1 - e.smile * 0.1, 1 + e.mouth * 2.2, 1);
    corners.forEach((cn, i) => { const s = i ? 1 : -1; cn.rotation.z = s * (e.smile * 0.55 - e.sad * 0.3); cn.position.y = 0.07 + e.smile * 0.004 - e.sad * 0.002; cn.position.x = s * (0.022 + e.smile * 0.002); });

    char.updateMatrixWorld(true);
    const cheek = new THREE.Vector3(-0.07, 0.03, 0.05); head.localToWorld(cheek);
    const hz = emPe ? -0.32 : -0.29;
    for (const a of arms) {
      const S = new THREE.Vector3(a.s * 0.19 * cfg.ombros, 0.45, 0); torso.localToWorld(S);
      let target, pole;
      const gest = a.s > 0 ? (e.gesto || 0) : 0; // mao esquerda (lado do ajudante) gesticula ao falar
      if (a.s < 0) {
        const desk = V(-0.2, mesaY + 0.03, hz);
        target = new THREE.Vector3().lerpVectors(desk, cheek, e.handOnCheek || 0);
        pole = new THREE.Vector3(-0.3, -1, 0.6 * (e.handOnCheek || 0));
      } else {
        target = V(0.2 + Math.sin(t * 0.7) * 0.004, mesaY + 0.03 + gest * 0.12, hz + gest * 0.06);
        pole = V(0.4, -1, 0);
      }
      const { elbow, wrist } = ik(S, target, 0.28, 0.25, pole.normalize());
      place(a.upper, S, elbow); place(a.fore, elbow, wrist);
      a.hand.position.copy(wrist);
      const dir = new THREE.Vector3().subVectors(wrist, elbow).normalize();
      a.hand.quaternion.setFromUnitVectors(UP, dir);
      if (a.s < 0 && (e.handOnCheek || 0) > 0.5) a.hand.rotateY(Math.PI / 2);
    }
    for (const [i, l] of legs.entries()) {
      const s = i ? 1 : -1;
      if (emPe) {
        const hip = V(s * 0.09, hipY, baseZ), knee = V(s * 0.1, 0.5, baseZ + 0.03), foot = V(s * 0.11, 0.06, baseZ + 0.02);
        place(l.thigh, hip, knee); place(l.shin, knee, foot); l.shoe.position.set(s * 0.11, 0.035, baseZ + 0.07);
      } else {
        const hip = V(s * 0.09, 0.5, -0.66), knee = V(s * 0.11, 0.52, -0.22), foot = V(s * 0.12, 0.06, -0.16);
        place(l.thigh, hip, knee); place(l.shin, knee, foot); l.shoe.position.set(s * 0.12, 0.035, -0.12);
      }
    }
  }
  return { cfg, char, head, torso, posar, emPe, baseZ };
}
