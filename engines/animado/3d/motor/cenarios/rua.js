// Cenario: CAFE NA CALCADA, FIM DE TARDE.
// Mesa redonda de cafe na calcada; atras, a rua com carro passando e lojinhas coloridas do outro lado;
// fachada do cafe com toldo listrado a direita, varal de lampadas, arvore e poste, ceu de por do sol. Modelado em codigo (low-poly, flatShading).
import * as THREE from 'three';
import { mat, luzMat, box, cyl, cone, ico, rng, ceu, texJanelas, arvore, planta } from './base.js';

export default function montar({ scene }) {
  const r = rng(31);
  scene.background = new THREE.Color('#f2a879');
  scene.fog = new THREE.Fog('#e9a37e', 9, 45);
  const g = new THREE.Group(); scene.add(g);

  // chao: calcada (placas) ate o meio-fio em z = -2.2, rua atras, calcada do outro lado
  const calc = [mat('#b9aea3'), mat('#c4b9ad'), mat('#aea398')];
  for (let i = -7; i < 7; i++) for (let j = -2; j < 6; j++) {
    const pl = box(0.78, 0.04, 0.78, calc[(i * 7 + j * 3 + 99) % 3], i * 0.8 + 0.4, -0.02, j * 0.8 - 0.4, g); pl.castShadow = false;
  }
  box(12, 0.14, 0.25, mat('#8f8780'), 0, 0.0, -2.1, g);              // meio-fio
  box(40, 0.02, 7, mat('#3c3a40'), 0, -0.05, -5.7, g);              // asfalto
  for (let x = -14; x < 14; x += 2.2) box(1.0, 0.025, 0.12, mat('#e8dfc8'), x, -0.03, -5.7, g); // faixa
  box(40, 0.1, 2, mat('#b3a89c'), 0, 0.0, -10.2, g);               // calcada do outro lado

  // predios baixos do outro lado da rua (lojinhas coloridas, toldos, janelas)
  const cores = ['#d98b5f', '#e7c08a', '#8fb3a5', '#c96f6a', '#e3d3b8', '#7d8fb8'];
  for (let i = 0; i < 9; i++) {
    const w = 3 + r() * 1.4, h = 4.2 + r() * 3.2, x = -13 + i * 3.4;
    const cor = cores[i % cores.length];
    box(w, h, 2, mat(cor), x, h / 2, -12.2, g);
    box(w + 0.2, 0.25, 2.2, mat('#5a4a44'), x, h + 0.1, -12.2, g);
    for (let k = 0; k < 3; k++) for (let fl = 0; fl < 2; fl++) {
      const jm = r() < 0.35 ? luzMat('#ffd9a0', 0.9) : mat('#3b4a5a', { roughness: 0.3 });
      box(0.55, 0.8, 0.05, jm, x - w / 2 + 0.7 + k * (w - 1.4) / 2, 2.4 + fl * 1.4, -11.18, g);
    }
    box(w * 0.8, 1.3, 0.05, luzMat(r() < 0.5 ? '#ffcf8f' : '#f7e2b8', 0.55), x, 0.85, -11.18, g);   // vitrine
    const tol = box(w * 0.85, 0.05, 0.8, mat(i % 2 ? '#c8553d' : '#2f5a4a'), x, 1.75, -10.9, g); tol.rotation.x = 0.35;
  }
  // carro estacionado e carro passando
  function carro(cor) {
    const c = new THREE.Group();
    box(1.9, 0.42, 0.85, mat(cor, { roughness: 0.5 }), 0, 0.42, 0, c);
    box(1.0, 0.36, 0.78, mat(cor, { roughness: 0.5 }), -0.1, 0.8, 0, c);
    box(0.95, 0.28, 0.8, mat('#2a3440', { roughness: 0.2 }), -0.1, 0.8, 0, c);
    for (const [x, z] of [[-0.62, 0.42], [0.62, 0.42], [-0.62, -0.42], [0.62, -0.42]]) cyl(0.17, 0.17, 0.12, 8, mat('#1a1a1a'), x, 0.17, z, c).rotation.x = Math.PI / 2;
    box(0.05, 0.1, 0.18, luzMat('#fff3c8', 1.2), 0.96, 0.5, 0.26, c); box(0.05, 0.1, 0.18, luzMat('#fff3c8', 1.2), 0.96, 0.5, -0.26, c);
    g.add(c); return c;
  }
  const parado = carro('#4f7fa0'); parado.position.set(-1.6, 0, -3.0);
  const passando = carro('#d8b04a');

  // fachada do cafe na lateral direita (x = 2.7), toldo listrado e vitrine acesa
  const FX = 2.7;
  box(0.2, 3.6, 7, mat('#7d4f3c'), FX + 0.1, 1.8, 0.0, g);
  for (let j = 0; j < 9; j++) for (let i = 0; i < 14; i++) if (r() < 0.12) box(0.03, 0.08, 0.22, mat('#8f5c46'), FX - 0.01, 2.0 + j * 0.12, -3.2 + i * 0.5 + (j % 2) * 0.25, g);
  const vidroM = new THREE.MeshStandardMaterial({ color: '#ffd59a', emissive: '#ffb562', emissiveIntensity: 0.8, flatShading: true, roughness: 0.3 });
  box(0.05, 1.6, 2.6, vidroM, FX - 0.02, 1.2, -1.2, g);
  for (const z of [-2.5, -1.2, 0.1]) box(0.1, 1.7, 0.07, mat('#2b211c'), FX - 0.04, 1.2, z, g);
  box(0.1, 0.08, 2.7, mat('#2b211c'), FX - 0.04, 2.02, -1.2, g); box(0.1, 0.08, 2.7, mat('#2b211c'), FX - 0.04, 0.4, -1.2, g);
  for (let i = 0; i < 7; i++) box(0.04, 0.14, 0.12, mat(['#6b3f2a', '#e9e3d8', '#3f5a4a'][i % 3]), FX - 0.06, 0.95 + (i % 2) * 0.45, -2.3 + i * 0.35, g);
  box(0.06, 2.1, 0.95, mat('#2e4a3f'), FX - 0.03, 1.05, 0.9, g);
  for (let i = 0; i < 14; i++) {
    const s = box(1.0, 0.04, 0.45, mat(i % 2 ? '#f3ead8' : '#c8553d'), FX - 0.48, 2.45, -3.0 + i * 0.45, g); s.rotation.z = -0.32;
  }
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const cx = cv.getContext('2d');
  cx.fillStyle = '#1f2a26'; cx.fillRect(0, 0, 512, 96); cx.fillStyle = '#f4e3c3'; cx.font = '700 58px Georgia, serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('CAFÉ', 256, 52);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const placa = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.3), new THREE.MeshStandardMaterial({ map: tx, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: 0.25 }));
  placa.position.set(FX - 0.02, 3.0, -1.2); placa.rotation.y = -Math.PI / 2; g.add(placa);

  // varal de lampadas cruzando por cima, da fachada ate um poste na esquerda
  const lamps = []; const fio = mat('#222');
  for (let i = 0; i < 16; i++) {
    const u = i / 15, x = FX - 0.1 - u * 5.0, y = 2.55 - Math.sin(u * Math.PI) * 0.35, z = -1.0 - u * 0.4;
    const b = ico(0.045, 0, luzMat('#ffd28a', 2.2), x, y - 0.06, z, g); b.castShadow = false; lamps.push(b);
  }
  // ceu de por do sol
  ceu(scene, [[0, '#3d4a8a'], [0.45, '#b06b8f'], [0.72, '#f39a6b'], [1, '#ffd08a']], [0, 30, -60], 0, [300, 100]);
  ceu(scene, [[0, '#3d4a8a'], [0.45, '#b06b8f'], [0.72, '#f39a6b'], [1, '#ffd08a']], [-60, 30, 0], Math.PI / 2, [300, 100]);
  // arvore, poste e vasos
  const arv = arvore(g, -2.7, -1.5, 1.3, '#6f8f3a', 8);
  arvore(g, 4.5, -10.0, 1.4, '#7d9a40', 9);
  arvore(g, -6.5, -10.0, 1.3, '#6f8f3a', 10);
  const poste = new THREE.Group(); poste.position.set(-2.3, 0, -1.6); g.add(poste);
  cyl(0.05, 0.07, 3.4, 6, mat('#26302c'), 0, 1.7, 0, poste);
  box(0.6, 0.05, 0.05, mat('#26302c'), 0.3, 3.35, 0, poste);
  cone(0.14, 0.18, 6, luzMat('#ffd9a0', 1.6), 0.55, 3.22, 0, poste);
  planta(g, 2.2, -1.9, 1.0, '#9a5b3c', '#4f7a3a', 12);
  planta(g, 2.2, 1.6, 0.9, '#9a5b3c', '#5d8a3e', 13);

  // mesa redonda de cafe + cadeira bistro
  const tampo = cyl(0.62, 0.62, 0.035, 12, mat('#e8e1d4', { roughness: 0.5 }), 0.06, 0.727, -0.1, g);
  cyl(0.035, 0.035, 0.7, 6, mat('#2a2a2e'), 0.06, 0.36, -0.1, g);
  cyl(0.26, 0.28, 0.03, 8, mat('#2a2a2e'), 0.06, 0.015, -0.1, g);
  const cad = mat('#2f4a3c');
  cyl(0.24, 0.24, 0.05, 10, mat('#b98b5f'), 0, 0.45, -0.72, g);
  for (const [x, z] of [[-0.17, -0.55], [0.17, -0.55], [-0.17, -0.89], [0.17, -0.89]]) box(0.03, 0.45, 0.03, cad, x, 0.22, z, g);
  for (let i = 0; i < 4; i++) box(0.035, 0.5, 0.03, cad, -0.15 + i * 0.1, 0.72, -0.95, g).rotation.x = -0.1;
  box(0.44, 0.05, 0.04, cad, 0, 0.98, -0.97, g);
  // xicara e croissant
  cyl(0.045, 0.035, 0.07, 8, mat('#f4f1ea'), -0.36, 0.78, 0.05, g);
  cyl(0.08, 0.08, 0.01, 10, mat('#f4f1ea'), -0.36, 0.749, 0.05, g);
  const cro = ico(0.06, 0, mat('#d39a4f'), -0.42, 0.775, 0.25, g); cro.scale.set(1.6, 0.6, 0.8);
  // mesa vizinha vazia ao fundo
  cyl(0.45, 0.45, 0.03, 12, mat('#e8e1d4'), 1.6, 0.727, -1.4, g); cyl(0.03, 0.03, 0.7, 6, mat('#2a2a2e'), 1.6, 0.36, -1.4, g);

  // luzes: sol baixo vindo da esquerda/fundo, ceu rosado, lampadas quentes
  const hemi = new THREE.HemisphereLight('#ffc9a8', '#6a4a52', 1.25); scene.add(hemi);
  const sol = new THREE.DirectionalLight('#ffb070', 2.6); sol.position.set(-6, 3.2, -2.5); sol.target.position.set(0, 0.8, -0.3);
  sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -2, near: 1, far: 20 }); sol.shadow.bias = -0.0006;
  scene.add(sol, sol.target);
  const preench = new THREE.DirectionalLight('#ffd9bf', 1.0); preench.position.set(2.5, 2.2, 3.5); scene.add(preench);
  const varal = new THREE.PointLight('#ffc27a', 1.6, 5, 1.6); varal.position.set(0.3, 2.2, -0.6); scene.add(varal);
  const vitrine = new THREE.PointLight('#ffb562', 1.0, 4, 1.6); vitrine.position.set(2.2, 1.3, -1.0); scene.add(vitrine);

  return {
    nome: 'Café na calçada', pose: 'sentado', mesaY: 0.745, exposicao: 1.0, luzTela: 0.8, vinheta: 0.35, brilhoAjudante: 0.25,
    som: 'rua',
    atualizar(t, { dim, warmK }) {
      lamps.forEach((l, i) => { l.material.emissiveIntensity = 2.0 + 0.4 * Math.sin(t * 3 + i * 1.7); });
      arv.rotation.z = 0.015 * Math.sin(t * 0.9);
      passando.position.set(-16 + ((t * 4.5) % 34), 0, -6.6);
      hemi.intensity = 1.25 * (0.55 + 0.45 * dim);
      sol.intensity = 2.6 * (0.5 + 0.5 * dim);
      varal.intensity = 1.6 * (0.7 + 0.3 * dim) + 0.6 * warmK;
    },
  };
}
