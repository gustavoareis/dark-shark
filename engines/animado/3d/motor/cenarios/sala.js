// Cenario: SALA DE CASA, FIM DE TARDE.
// Mesa de madeira na sala, sofa com almofadas, estante com livros, quadro, abajur de pe, tapete,
// janela com cortina e sol dourado entrando. Modelado em codigo (low-poly, flatShading).
import * as THREE from 'three';
import { mat, luzMat, box, cyl, cone, ico, rng, ceu, arvore, planta, quadro, mesa } from './base.js';

export default function montar({ scene }) {
  const r = rng(61);
  scene.background = new THREE.Color('#2a2230');
  scene.fog = new THREE.Fog('#3a2e35', 12, 40);
  const g = new THREE.Group(); scene.add(g);

  // piso de taco + tapete
  const tacoM = [mat('#a8754a', { roughness: 0.6 }), mat('#9c6b42', { roughness: 0.6 }), mat('#b07c50', { roughness: 0.6 })];
  for (let i = 0; i < 40; i++) { const pl = box(0.2, 0.04, 6, tacoM[i % 3], -4 + i * 0.2 + 0.1, -0.02, 0.5, g); pl.castShadow = false; }
  const tap = box(3.2, 0.012, 2.4, mat('#c9a27a'), -0.4, 0.006, -0.3, g); tap.castShadow = false;
  box(2.9, 0.014, 2.1, mat('#b5523b'), -0.4, 0.008, -0.3, g).castShadow = false;
  box(2.5, 0.016, 1.7, mat('#d8b98f'), -0.4, 0.01, -0.3, g).castShadow = false;

  // paredes
  const paredeM = mat('#e8cfae'), detM = mat('#f4ead8');
  box(6.4, 2.9, 0.12, paredeM, 0, 1.45, -2.0, g);
  box(6.4, 0.12, 0.14, detM, 0, 0.06, -1.99, g);
  box(0.12, 2.9, 6, paredeM, 3.1, 1.45, 0.8, g);
  box(6.4, 0.05, 6, mat('#efe4d2'), 0, 2.9, 0.8, g);
  // parede esquerda com janela grande e cortinas
  const LX = -3.1;
  box(0.12, 0.8, 6, paredeM, LX, 0.4, 0.8, g);
  box(0.12, 0.5, 6, paredeM, LX, 2.65, 0.8, g);
  box(0.12, 1.6, 2.2, paredeM, LX, 1.6, 2.8, g);
  box(0.12, 1.6, 1.0, paredeM, LX, 1.6, -1.5, g);
  for (const z of [-1.0, 0.25, 1.65]) box(0.1, 1.6, 0.06, detM, LX, 1.6, z, g);
  box(0.1, 0.06, 2.7, detM, LX, 1.6, 0.32, g);
  const cort = mat('#d9c1a0');
  for (let i = 0; i < 4; i++) { box(0.08, 2.2, 0.16, cort, LX + 0.15, 1.4, -1.1 + i * 0.13, g); box(0.08, 2.2, 0.16, cort, LX + 0.15, 1.4, 1.38 + i * 0.13, g); }
  // la fora: ceu dourado e arvores
  ceu(scene, [[0, '#6a7fc0'], [0.5, '#e7a58a'], [0.8, '#ffc27a'], [1, '#ffe2a8']], [-40, 12, 0], Math.PI / 2, [200, 60]);
  arvore(g, -6, -1.5, 1.6, '#6f8f3a', 11); arvore(g, -7.5, 1.5, 1.8, '#7d9a40', 12);
  box(6, 0.05, 14, mat('#7f9a55'), -7, -0.05, 0, g);

  // sofa a esquerda, de lado
  const sofM = mat('#4f6d7a'), sofE = mat('#435e69');
  const sofa = new THREE.Group(); sofa.position.set(-2.1, 0, -1.25); sofa.rotation.y = 0.35; g.add(sofa);
  box(1.9, 0.42, 0.85, sofM, 0, 0.21, 0, sofa);
  box(1.9, 0.55, 0.22, sofE, 0, 0.7, -0.33, sofa);
  box(0.22, 0.6, 0.85, sofE, -0.95, 0.3, 0, sofa); box(0.22, 0.6, 0.85, sofE, 0.95, 0.3, 0, sofa);
  for (const [px, cor, rz] of [[-0.55, '#e8743b', 0.2], [0.05, '#f2d16b', -0.1], [0.55, '#e9e3d8', 0.15]]) { const a = box(0.4, 0.38, 0.12, mat(cor), px, 0.62, -0.17, sofa); a.rotation.set(-0.25, 0, rz); }
  // estante com livros (fundo direito)
  const estM = mat('#7a5236');
  box(1.3, 2.1, 0.35, mat('#6b4730'), 1.75, 1.05, -1.78, g);
  for (let k = 0; k < 5; k++) {
    const y = 0.15 + k * 0.42; box(1.2, 0.03, 0.32, estM, 1.75, y, -1.75, g);
    let px = 1.2;
    while (px < 2.25) { const w = 0.04 + r() * 0.05, h = 0.22 + r() * 0.12; const l = box(w, h, 0.22, mat(['#b5523b', '#2f4a6b', '#e9d8b0', '#3f6b4a', '#d9a441', '#6b3f5a'][Math.floor(r() * 6)]), px + w / 2, y + 0.015 + h / 2, -1.72, g); if (r() < 0.12) l.rotation.z = 0.25; px += w + 0.01; }
  }
  ico(0.08, 0, mat('#e8743b'), 1.4, 2.25, -1.72, g); cyl(0.06, 0.08, 0.16, 7, mat('#f4ead8'), 2.05, 2.23, -1.72, g);
  // quadro e relogio na parede do fundo
  quadro(g, 1.0, 0.7, (x, w, h) => {
    const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f6c27a'); gr.addColorStop(1, '#e07b5a'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.fillStyle = '#7a3f5a'; x.beginPath(); x.moveTo(0, h); x.lineTo(w * 0.35, h * 0.45); x.lineTo(w * 0.6, h * 0.75); x.lineTo(w * 0.8, h * 0.5); x.lineTo(w, h); x.fill();
    x.fillStyle = '#fff1c8'; x.beginPath(); x.arc(w * 0.7, h * 0.3, h * 0.1, 0, 7); x.fill();
  }, -0.5, 1.75, -1.93);
  const rel = cyl(0.17, 0.17, 0.04, 14, mat('#f4ead8'), 0.6, 2.2, -1.92, g); rel.rotation.x = Math.PI / 2;
  const ponteiro = box(0.012, 0.12, 0.01, mat('#222'), 0.6, 2.2, -1.89, g); ponteiro.geometry.translate(0, 0.05, 0);
  // abajur de pe
  cyl(0.02, 0.02, 1.5, 6, mat('#2a2a2e'), -1.0, 0.75, -1.7, g); cyl(0.15, 0.17, 0.03, 8, mat('#2a2a2e'), -1.0, 0.015, -1.7, g);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.3, 8, 1, true), new THREE.MeshStandardMaterial({ color: '#f6e2b8', emissive: '#ffcf8a', emissiveIntensity: 1.0, side: THREE.DoubleSide, flatShading: true }));
  cup.position.set(-1.0, 1.6, -1.7); g.add(cup);
  planta(g, 2.6, -0.6, 1.2, '#c86a3c', '#4f8a3a', 14);

  // mesa de jantar + cadeira de madeira
  mesa(g, 0.745, '#c08a58', '#6b4730', 1.5, 0.8);
  const cm = mat('#6b4730');
  box(0.46, 0.05, 0.44, cm, 0, 0.45, -0.72, g);
  for (const [px, pz] of [[-0.2, -0.53], [0.2, -0.53], [-0.2, -0.91], [0.2, -0.91]]) box(0.04, 0.45, 0.04, cm, px, 0.225, pz, g);
  for (const px of [-0.2, 0.2]) box(0.04, 0.55, 0.04, cm, px, 0.72, -0.93, g).rotation.x = -0.08;
  box(0.44, 0.1, 0.03, cm, 0, 0.92, -0.95, g).rotation.x = -0.08; box(0.44, 0.06, 0.03, cm, 0, 0.72, -0.94, g).rotation.x = -0.08;
  // na mesa: caneca, vasinho, caderno
  cyl(0.04, 0.036, 0.1, 8, mat('#e8743b'), -0.45, 0.795, -0.12, g);
  const vaso = cyl(0.05, 0.04, 0.12, 7, mat('#e9e3d8'), -0.6, 0.805, 0.2, g);
  for (let i = 0; i < 4; i++) ico(0.03, 0, mat(['#f2d16b', '#e86b6b'][i % 2]), -0.6 + (r() - 0.5) * 0.06, 0.9 + r() * 0.05, 0.2 + (r() - 0.5) * 0.06, g);
  box(0.2, 0.012, 0.27, mat('#2f4a6b'), -0.3, 0.751, 0.15, g).rotation.y = 0.2;

  // luzes: sol dourado pela janela, ambiente quente, abajur
  const hemi = new THREE.HemisphereLight('#ffe2c4', '#5a4038', 1.0); scene.add(hemi);
  const sol = new THREE.DirectionalLight('#ffb466', 3.0); sol.position.set(-6, 2.6, 0.5); sol.target.position.set(0, 0.7, -0.6);
  sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -2, near: 1, far: 20 }); sol.shadow.bias = -0.0006;
  scene.add(sol, sol.target);
  const frente = new THREE.DirectionalLight('#ffd9bf', 0.8); frente.position.set(2, 2.2, 4); scene.add(frente);
  const abaj = new THREE.PointLight('#ffc27a', 1.3, 4, 1.5); abaj.position.set(-1.0, 1.55, -1.5); scene.add(abaj);

  return {
    nome: 'Sala de casa', pose: 'sentado', mesaY: 0.745, exposicao: 1.0, luzTela: 1.0, vinheta: 0.4, brilhoAjudante: 0.28,
    som: 'sala',
    atualizar(t, { dim, warmK }) {
      ponteiro.rotation.z = -t * 0.5;
      hemi.intensity = 1.0 * (0.5 + 0.5 * dim);
      sol.intensity = 3.0 * (0.45 + 0.55 * dim);
      abaj.intensity = 1.3 + 0.4 * warmK;
    },
  };
}
