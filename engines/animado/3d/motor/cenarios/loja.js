// Cenario: LOJA DE BAIRRO, DE DIA (pessoa EM PE atras do balcao).
// Balcao de madeira com frente verde, prateleiras cheias de produtos atras, geladeira de bebidas acesa,
// vitrine grande a esquerda com luz do dia entrando, piso xadrez, luminarias pendentes. Modelado em codigo.
import * as THREE from 'three';
import { mat, luzMat, box, cyl, cone, ico, rng, ceu, arvore, planta } from './base.js';

export default function montar({ scene }) {
  const r = rng(51);
  const MY = 1.0; // altura do balcao
  scene.background = new THREE.Color('#cfe3ef');
  scene.fog = new THREE.Fog('#dfeaf0', 10, 40);
  const g = new THREE.Group(); scene.add(g);

  // piso xadrez
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#e9e2d6' : '#3d4a52'; x.fillRect(i * 8, j * 8, 8, 8); }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.magFilter = THREE.NearestFilter; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(3, 3);
  const piso = new THREE.Mesh(new THREE.BoxGeometry(8, 0.05, 8), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6, flatShading: true }));
  piso.position.y = -0.025; piso.receiveShadow = true; g.add(piso);
  box(8, 0.05, 8, mat('#f1ece4'), 0, 2.95, 0, g); // teto

  // paredes
  const paredeM = mat('#f2e6d0'), rodM = mat('#3f5a4a');
  box(5.4, 2.95, 0.12, paredeM, 0, 1.475, -1.75, g);            // fundo
  box(5.4, 0.18, 0.13, rodM, 0, 0.09, -1.74, g);
  box(0.12, 2.95, 5.0, paredeM, 2.7, 1.475, 0.7, g);            // direita
  // parede esquerda com vitrine grande
  const LX = -2.7;
  box(0.12, 0.55, 5.0, paredeM, LX, 0.275, 0.7, g);
  box(0.12, 0.45, 5.0, paredeM, LX, 2.725, 0.7, g);
  const vidroM = new THREE.MeshStandardMaterial({ color: '#cfe8f5', transparent: true, opacity: 0.18, roughness: 0.1, depthWrite: false });
  const vidro = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 1.95), vidroM); vidro.position.set(LX, 1.525, 0.7); vidro.rotation.y = Math.PI / 2; g.add(vidro);
  for (const z of [-1.7, -0.2, 1.3, 3.1]) box(0.1, 1.95, 0.08, mat('#2f3b38'), LX, 1.525, z, g);
  // letreiro "ABERTO" em neon na vitrine
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 128; const cx = cv.getContext('2d');
  cx.strokeStyle = '#ff5a7a'; cx.lineWidth = 6; cx.strokeRect(10, 10, 364, 108); cx.fillStyle = '#ff7a90'; cx.font = '700 64px Arial'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('ABERTO', 192, 68);
  const nt = new THREE.CanvasTexture(cv); nt.colorSpace = THREE.SRGBColorSpace;
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.25), new THREE.MeshBasicMaterial({ map: nt, transparent: true, toneMapped: false }));
  neon.position.set(LX + 0.08, 2.05, -0.95); neon.rotation.y = Math.PI / 2; g.add(neon);

  // la fora (pela vitrine): calcada, predios e arvore
  box(6, 0.05, 14, mat('#c9c2b8'), -6, -0.02, 0, g);
  const corP = ['#e7c08a', '#8fb3a5', '#d98b5f', '#c9b6d8'];
  for (let i = 0; i < 5; i++) { const h = 4 + r() * 4; box(3, h, 2.6, mat(corP[i % 4]), -10.5, h / 2, -5 + i * 3, g); for (let k = 0; k < 3; k++) box(0.05, 0.8, 0.5, mat('#4a6070', { roughness: 0.2 }), -8.98, 1.8 + k * 1.3, -5 + i * 3, g); }
  arvore(g, -5.5, -0.5, 1.3, '#5f8f3a', 4);
  arvore(g, -6.2, 2.8, 1.2, '#6f9a40', 6);
  ceu(scene, [[0, '#7fb2e0'], [0.7, '#bfe0f2'], [1, '#e8f4f8']], [-60, 25, 0], Math.PI / 2, [200, 90]);
  ceu(scene, [[0, '#7fb2e0'], [0.7, '#bfe0f2'], [1, '#e8f4f8']], [0, 25, -60], 0, [200, 90]);

  // prateleiras com produtos no fundo
  const madeira = mat('#a87a52', { roughness: 0.7 });
  box(0.06, 2.3, 0.4, madeira, -2.05, 1.15, -1.5, g); box(0.06, 2.3, 0.4, madeira, 1.25, 1.15, -1.5, g);
  const corProd = ['#d9483b', '#f2b134', '#3c8dbc', '#5aa55a', '#f4f1ea', '#8a4fa3', '#e8743b', '#2f4a6b'];
  for (let k = 0; k < 5; k++) {
    const y = 0.35 + k * 0.45;
    box(3.3, 0.04, 0.4, madeira, -0.4, y, -1.5, g);
    let px = -1.95;
    while (px < 1.1) {
      const tipo = r(), cor = corProd[Math.floor(r() * corProd.length)];
      if (tipo < 0.45) { const w = 0.1 + r() * 0.12, h = 0.14 + r() * 0.16; box(w, h, 0.14 + r() * 0.06, mat(cor), px + w / 2, y + 0.02 + h / 2, -1.48, g); px += w + 0.02; }
      else if (tipo < 0.8) { const h = 0.16 + r() * 0.14; cyl(0.045, 0.05, h, 7, mat(cor, { roughness: 0.4 }), px + 0.05, y + 0.02 + h / 2, -1.45, g); px += 0.12; }
      else { cyl(0.025, 0.04, 0.24, 6, mat(cor, { roughness: 0.3 }), px + 0.04, y + 0.14, -1.45, g); px += 0.1; }
    }
  }
  // geladeira de bebidas acesa (direita, fundo)
  box(0.9, 2.0, 0.6, mat('#e8e8ea', { roughness: 0.4 }), 2.1, 1.0, -1.35, g);
  box(0.75, 1.75, 0.03, luzMat('#e9f6ff', 0.6), 2.1, 1.05, -1.04, g);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) cyl(0.035, 0.035, 0.24, 6, luzMat(corProd[(i + k) % 8], 0.35), 1.86 + i * 0.12, 0.4 + k * 0.42, -1.07, g);
  // porta e planta a direita, plantinha e cesta
  box(0.06, 2.1, 0.95, mat('#3f5a4a'), 2.64, 1.05, 1.2, g);
  planta(g, 2.25, 0.2, 1.0, '#c86a3c', '#4f8a3a', 21);
  planta(g, -2.3, -1.3, 0.85, '#e7e1d6', '#5d9a40', 22);

  // balcao: tampo de madeira + frente verde ate o chao
  box(1.8, 0.05, 0.76, mat('#c79a68', { roughness: 0.6 }), 0, MY - 0.025, -0.05, g);
  box(1.8, MY - 0.05, 0.06, mat('#3f7a64'), 0, (MY - 0.05) / 2, 0.3, g);
  for (let i = 0; i < 6; i++) box(0.02, MY - 0.2, 0.02, mat('#346652'), -0.75 + i * 0.3, (MY - 0.05) / 2, 0.335, g);
  box(0.06, MY - 0.05, 0.7, mat('#3f7a64'), -0.87, (MY - 0.05) / 2, -0.05, g); box(0.06, MY - 0.05, 0.7, mat('#3f7a64'), 0.87, (MY - 0.05) / 2, -0.05, g);
  // no balcao: maquininha, sacola de papel, pote de balas
  box(0.09, 0.03, 0.16, mat('#2a2a2e'), -0.2, MY + 0.015, 0.12, g).rotation.x = -0.4;
  box(0.07, 0.005, 0.05, luzMat('#8fd0ff', 0.5), -0.2, MY + 0.04, 0.115, g);
  box(0.22, 0.28, 0.14, mat('#c8a473'), -0.62, MY + 0.14, -0.12, g);
  cyl(0.08, 0.07, 0.18, 8, new THREE.MeshStandardMaterial({ color: '#d7eef5', transparent: true, opacity: 0.55, roughness: 0.1 }), -0.42, MY + 0.09, 0.15, g);
  for (let i = 0; i < 8; i++) ico(0.018, 0, mat(corProd[i % 8]), -0.42 + (r() - 0.5) * 0.08, MY + 0.03 + r() * 0.08, 0.15 + (r() - 0.5) * 0.08, g);

  // luminarias pendentes
  const pend = [];
  for (const px of [-0.55, 0.65]) {
    box(0.01, 0.75, 0.01, mat('#222'), px, 2.57, -0.1, g);
    const cupula = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.18, 8, 1, true), new THREE.MeshStandardMaterial({ color: '#2f4a3c', side: THREE.DoubleSide, flatShading: true }));
    cupula.position.set(px, 2.12, -0.1); g.add(cupula);
    ico(0.05, 0, luzMat('#ffe2b0', 2), px, 2.05, -0.1, g).castShadow = false;
    const L = new THREE.PointLight('#ffd7a0', 0.9, 3.5, 1.6); L.position.set(px, 1.95, -0.1); scene.add(L); pend.push(L);
  }

  // luz do dia
  const hemi = new THREE.HemisphereLight('#fff6ea', '#8a7a6a', 1.35); scene.add(hemi);
  const sol = new THREE.DirectionalLight('#fff1d6', 2.4); sol.position.set(-6, 4.5, 1.5); sol.target.position.set(0, 1, -0.6);
  sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -2, near: 1, far: 20 }); sol.shadow.bias = -0.0006;
  scene.add(sol, sol.target);
  const frente = new THREE.DirectionalLight('#ffffff', 0.6); frente.position.set(1.5, 2.5, 4); scene.add(frente);

  return {
    nome: 'Loja', pose: 'em_pe', mesaY: MY, laptop: false, exposicao: 0.95, vinheta: 0.3, brilhoAjudante: 0.22, luzCalor: 0.6,
    som: 'loja',
    atualizar(t, { dim, warmK }) {
      hemi.intensity = 1.35 * (0.55 + 0.45 * dim);
      sol.intensity = 2.4 * (0.5 + 0.5 * dim);
      pend.forEach(L => { L.intensity = 0.9 + 0.4 * warmK; });
      neon.material.opacity = 0.85 + 0.15 * Math.sin(t * 7);
    },
  };
}
