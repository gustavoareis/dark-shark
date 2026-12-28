// Cenario: CONSULTORIO, MANHA CLARA.
// Mesa branca, maca com papel e biombo a esquerda, diplomas na parede, armario com potes,
// janela com persiana a direita, luz fria de painel no teto. Serve pra saude, estetica, advocacia, contabilidade.
// Modelado em codigo (low-poly, flatShading).
import * as THREE from 'three';
import { mat, luzMat, box, cyl, cone, ico, rng, ceu, planta, quadro, mesa } from './base.js';

export default function montar({ scene }) {
  const r = rng(71);
  scene.background = new THREE.Color('#dfeef0');
  scene.fog = new THREE.Fog('#e6f0f0', 12, 40);
  const g = new THREE.Group(); scene.add(g);

  // piso vinilico claro em reguas
  const pisoM = [mat('#d9d2c6', { roughness: 0.5 }), mat('#d2cbbf', { roughness: 0.5 })];
  for (let i = 0; i < 32; i++) { const p = box(0.25, 0.04, 6, pisoM[i % 2], -4 + i * 0.25 + 0.125, -0.02, 0.6, g); p.castShadow = false; }
  // paredes: verde-agua no fundo, branco nas laterais
  const fundoM = mat('#bfe0d8'), brancoM = mat('#f4f5f2');
  box(6.4, 2.9, 0.12, fundoM, 0, 1.45, -1.9, g);
  box(6.4, 0.12, 0.14, brancoM, 0, 0.06, -1.89, g);
  box(0.12, 2.9, 6, brancoM, -3.1, 1.45, 0.6, g);
  box(6.4, 0.05, 6, mat('#f7f8f6'), 0, 2.9, 0.6, g);
  const painel = box(1.2, 0.03, 0.6, luzMat('#ffffff', 1.2), 0, 2.87, -0.4, g); painel.castShadow = false;
  // parede direita com janela e persiana
  const RX = 3.1;
  box(0.12, 0.85, 6, brancoM, RX, 0.425, 0.6, g);
  box(0.12, 0.45, 6, brancoM, RX, 2.675, 0.6, g);
  box(0.12, 1.6, 1.4, brancoM, RX, 1.65, -1.2, g);
  box(0.12, 1.6, 1.8, brancoM, RX, 1.65, 2.6, g);
  const persianas = [];
  for (let i = 0; i < 16; i++) { const s = box(0.03, 0.06, 2.2, mat('#f0f0ea'), RX - 0.1, 2.38 - i * 0.1, 0.6, g); s.rotation.z = 0.6; persianas.push(s); }
  ceu(scene, [[0, '#8fc3ea'], [0.8, '#d4ecf7'], [1, '#eef8fb']], [40, 12, 0], -Math.PI / 2, [200, 60]);

  // diplomas e quadro anatomico na parede do fundo
  const diploma = (x, w, h) => { x.fillStyle = '#fbf8ef'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c9a86a'; x.lineWidth = 6; x.strokeRect(10, 10, w - 20, h - 20);
    x.fillStyle = '#5a4a3a'; for (let k = 0; k < 5; k++) x.fillRect(w * 0.2, h * (0.3 + k * 0.1), w * (k === 0 ? 0.6 : 0.5 - k * 0.04), 4); x.fillStyle = '#c94a3a'; x.beginPath(); x.arc(w * 0.75, h * 0.8, 10, 0, 7); x.fill(); };
  quadro(g, 0.5, 0.36, diploma, -0.85, 1.85, -1.83, 0, '#2a2420');
  quadro(g, 0.5, 0.36, diploma, -0.2, 1.85, -1.83, 0, '#2a2420');
  quadro(g, 0.5, 0.36, diploma, 0.45, 1.85, -1.83, 0, '#2a2420');
  quadro(g, 0.7, 0.5, (x, w, h) => { x.fillStyle = '#eaf4f3'; x.fillRect(0, 0, w, h); x.strokeStyle = '#3c8d8a'; x.lineWidth = 5;
    x.beginPath(); x.moveTo(0, h * 0.55); for (let k = 0; k <= 20; k++) { const xx = k * w / 20; x.lineTo(xx, h * 0.55 - (k % 6 === 3 ? h * 0.35 : k % 6 === 4 ? -h * 0.15 : 0)); } x.stroke(); }, 1.4, 1.3, -1.83, 0, '#d8d8d8');
  // armario baixo com potes e relogio
  box(1.6, 0.85, 0.45, mat('#f4f5f2'), 1.6, 0.425, -1.62, g);
  for (let i = 0; i < 3; i++) box(0.5, 0.75, 0.02, mat('#e6e8e4'), 1.07 + i * 0.53, 0.43, -1.385, g);
  for (let i = 0; i < 5; i++) cyl(0.05, 0.05, 0.14 + r() * 0.08, 8, new THREE.MeshStandardMaterial({ color: ['#cfe8f5', '#f4f1ea', '#bfe0d8'][i % 3], roughness: 0.2, flatShading: true }), 1.0 + i * 0.28, 0.93, -1.62, g);
  const pia = cyl(0.12, 0.1, 0.05, 10, mat('#dfe6e8', { metalness: 0.3, roughness: 0.3 }), 2.15, 0.88, -1.6, g);
  // maca + biombo a esquerda
  const maca = new THREE.Group(); maca.position.set(-2.05, 0, -0.9); maca.rotation.y = 0.15; g.add(maca);
  box(0.7, 0.12, 1.9, mat('#5f8f8a'), 0, 0.72, 0, maca);
  box(0.66, 0.1, 0.55, mat('#5f8f8a'), 0, 0.84, -0.7, maca).rotation.x = -0.35;
  box(0.5, 0.012, 1.6, mat('#f7f7f2'), 0, 0.785, 0.1, maca);
  for (const [px, pz] of [[-0.3, -0.85], [0.3, -0.85], [-0.3, 0.85], [0.3, 0.85]]) box(0.05, 0.66, 0.05, mat('#c8ccce', { metalness: 0.3 }), px, 0.33, pz, maca);
  const bio = new THREE.Group(); bio.position.set(-1.6, 0, 0.45); bio.rotation.y = -0.5; g.add(bio);
  for (let i = 0; i < 3; i++) { const pn = new THREE.Group(); pn.position.set(i * 0.5, 0, 0); pn.rotation.y = (i - 1) * 0.35; bio.add(pn);
    box(0.48, 1.5, 0.03, mat('#e9f2f0'), 0, 0.95, 0, pn); box(0.03, 1.7, 0.03, mat('#c8ccce'), -0.24, 0.85, 0, pn); }
  planta(g, -2.6, -1.55, 1.1, '#e7e1d6', '#4f8a5a', 31);
  planta(g, 2.65, 0.6, 1.0, '#e7e1d6', '#5d9a50', 32);

  // mesa branca + cadeira de escritorio clara
  mesa(g, 0.745, '#f2f2ee', '#b8bcbe', 1.5, 0.78);
  const cm = mat('#3b4a52');
  box(0.48, 0.07, 0.46, cm, 0, 0.46, -0.72, g);
  const enc = box(0.46, 0.6, 0.06, cm, 0, 0.84, -0.98, g); enc.rotation.x = -0.12;
  cyl(0.03, 0.03, 0.4, 6, mat('#b8bcbe'), 0, 0.22, -0.72, g);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; box(0.3, 0.03, 0.04, mat('#b8bcbe'), Math.cos(a) * 0.15, 0.03, -0.72 + Math.sin(a) * 0.15, g).rotation.y = -a; }
  // na mesa: estetoscopio (anel), prontuario, caneca, porta-canetas
  const est = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.008, 5, 12), mat('#2a2a2e')); est.rotation.x = Math.PI / 2; est.position.set(-0.45, 0.752, 0.15); g.add(est);
  cyl(0.02, 0.02, 0.02, 8, mat('#c8ccce', { metalness: 0.5 }), -0.38, 0.755, 0.2, g);
  box(0.22, 0.015, 0.3, mat('#bcd6e8'), -0.35, 0.752, -0.15, g).rotation.y = -0.15;
  cyl(0.04, 0.036, 0.1, 8, mat('#ffffff'), -0.62, 0.795, -0.1, g);
  cyl(0.035, 0.035, 0.1, 7, mat('#3c8d8a'), 0.66, 0.795, -0.32, g);

  // luzes: manha clara e fria
  const hemi = new THREE.HemisphereLight('#f4fbff', '#9aa6a4', 1.45); scene.add(hemi);
  const sol = new THREE.DirectionalLight('#fff6e6', 2.2); sol.position.set(6, 4, 1.0); sol.target.position.set(0, 0.8, -0.6);
  sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -2, near: 1, far: 20 }); sol.shadow.bias = -0.0006;
  scene.add(sol, sol.target);
  const teto = new THREE.PointLight('#f2fbff', 1.2, 5, 1.4); teto.position.set(0, 2.6, -0.3); scene.add(teto);
  const frente = new THREE.DirectionalLight('#ffffff', 0.5); frente.position.set(-1.5, 2.5, 4); scene.add(frente);

  return {
    nome: 'Consultório', pose: 'sentado', mesaY: 0.745, exposicao: 0.92, luzTela: 0.6, vinheta: 0.28, brilhoAjudante: 0.2, luzCalor: 0.6,
    som: 'consultorio',
    atualizar(t, { dim }) {
      hemi.intensity = 1.45 * (0.5 + 0.5 * dim);
      sol.intensity = 2.2 * (0.45 + 0.55 * dim);
      teto.intensity = 1.2 * dim;
      painel.material.emissiveIntensity = 1.2 * (0.4 + 0.6 * dim);
    },
  };
}
