// Cenario: ESCRITORIO A NOITE (o original do lowpoly-reel).
// Janela grande com a cidade iluminada, chuva no vidro, abajur quente, mesa de madeira clara.
// Adaptado de lowpoly-reel (c) 2026 Stochos, licenca MIT.
import * as THREE from 'three';
import { mat, box, rng, cone, cyl, ceu, texJanelas, planta, mesa, cadeira } from './base.js';

export default function montar({ scene }) {
  const rand = rng(7);
  scene.background = new THREE.Color('#070a16');
  scene.fog = new THREE.FogExp2('#161c36', 0.028);
  const room = new THREE.Group(); scene.add(room);
  const wallM = mat('#1a1f30'), frameM = mat('#0e1018', { roughness: 0.6 });
  box(8, 0.05, 8, mat('#2b2220', { roughness: 0.7 }), 0, -0.025, 0, room);
  box(8, 0.05, 8, mat('#121522'), 0, 2.85, 0, room);
  const BACK = -1.7, LEFT = -2.8;
  box(5.6, 0.32, 0.12, wallM, 0, 0.16, BACK, room);
  box(5.6, 0.25, 0.12, wallM, 0, 2.72, BACK, room);
  for (const x of [-2.75, -0.95, 0.95, 2.75]) box(0.07, 2.3, 0.1, frameM, x, 1.47, BACK, room);
  box(5.6, 0.05, 0.1, frameM, 0, 0.34, BACK + 0.02, room);
  box(5.6, 0.05, 0.1, frameM, 0, 2.6, BACK + 0.02, room);
  box(0.12, 0.32, 4.5, wallM, LEFT, 0.16, 0.55, room);
  box(0.12, 0.25, 4.5, wallM, LEFT, 2.72, 0.55, room);
  for (const z of [-0.2, 1.4, 2.8]) box(0.1, 2.3, 0.07, frameM, LEFT, 1.47, z, room);
  box(0.12, 2.9, 4.5, wallM, 2.85, 1.45, 0.55, room);
  box(0.3, 0.03, 1.2, mat('#5a4030'), 2.68, 1.25, -0.6, room);
  for (let i = 0; i < 7; i++) box(0.2, 0.18 + rand() * 0.1, 0.05, mat(['#7a3b2e', '#2d4a6b', '#c8b48a', '#3d5c45'][i % 4]), 2.68, 1.36, -1.05 + i * 0.07, room);
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.16, 7, 1, true), new THREE.MeshStandardMaterial({ color: '#f0d2a0', emissive: '#ffb468', emissiveIntensity: 1.4, flatShading: true, side: THREE.DoubleSide }));
  lampShade.position.set(2.62, 1.48, -0.25); room.add(lampShade);
  box(0.02, 0.2, 0.02, frameM, 2.62, 1.34, -0.25, room);
  planta(room, -1.7, -1.3, 1, '#3a3433', '#2f5a3c', 3);

  mesa(room, 0.745, '#b98b5f', '#0e1018');
  const mug = cyl(0.04, 0.036, 0.1, 8, mat('#e9e3d8'), -0.45, 0.795, -0.12, room);
  for (let i = 0; i < 5; i++) { const s = box(0.21, 0.004, 0.29, mat('#ecebe6'), -0.36 + i * 0.004, 0.749 + i * 0.004, 0.12, room); s.rotation.y = (rand() - 0.5) * 0.3; }
  cadeira(room, '#24262e');

  // cidade
  ceu(scene, [[0, '#060914'], [0.55, '#141a3a'], [0.8, '#2a2550'], [1, '#3a2c55']]);
  ceu(scene, [[0, '#060914'], [0.55, '#141a3a'], [0.8, '#2a2550'], [1, '#3a2c55']], [-90, 50, 0], Math.PI / 2);
  const winTex = [1, 2, 3, 4].map(s => texJanelas(s));
  const cityR = rng(99);
  function predio(x, z, w, d, h) {
    const tex = winTex[Math.floor(cityR() * 4)].clone(); tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, Math.round(w / 3.2)), Math.max(1, Math.round(h / 6.4)));
    const m = new THREE.MeshStandardMaterial({ color: '#0f1528', emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.45, flatShading: true, roughness: 0.9 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, h / 2 - 15, z); scene.add(b);
  }
  for (let i = 0; i < 38; i++) { const z = -18 - cityR() * 60, x = (cityR() - 0.5) * 120; predio(x, z, 4 + cityR() * 7, 4 + cityR() * 7, 8 + cityR() * 26 + (z < -45 ? 14 : 0)); }
  for (let i = 0; i < 22; i++) { const x = -18 - cityR() * 55, z = (cityR() - 0.6) * 70; predio(x, z, 4 + cityR() * 7, 4 + cityR() * 7, 8 + cityR() * 28); }

  // chuva no vidro e la fora
  const UP = new THREE.Vector3(0, 1, 0);
  const dropGeo = new THREE.PlaneGeometry(1, 1);
  const glassRain = new THREE.InstancedMesh(dropGeo, new THREE.MeshBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0.32, depthWrite: false, toneMapped: false }), 900);
  const glassDrops = []; const gr = rng(5);
  for (let i = 0; i < 900; i++) glassDrops.push({ x: (gr() - 0.5) * 5.4, y0: gr() * 2.3, sp: 0.15 + gr() * 0.5, len: 0.02 + gr() * 0.06, w: 0.002 + gr() * 0.002, side: gr() < 0.35 });
  scene.add(glassRain);
  const airRain = new THREE.InstancedMesh(dropGeo, new THREE.MeshBasicMaterial({ color: '#9fb4e0', transparent: true, opacity: 0.22, depthWrite: false, fog: false, toneMapped: false }), 1600);
  const airDrops = []; const ar = rng(11);
  for (let i = 0; i < 1600; i++) airDrops.push({ x: (ar() - 0.5) * 12, z: -2.2 - ar() * 6, y0: ar() * 8, sp: 7 + ar() * 3, side: ar() < 0.3 });
  scene.add(airRain);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Pp = new THREE.Vector3();
  function chuva(t, k) {
    const nG = Math.floor(900 * k), nA = Math.floor(1600 * k);
    glassRain.count = nG; airRain.count = nA;
    for (let i = 0; i < nG; i++) {
      const d = glassDrops[i]; const y = 2.55 - ((d.y0 + d.sp * t) % 2.3);
      if (d.side) { Pp.set(LEFT + 0.07, y, -1.4 + (d.x + 2.7) * 0.85); Q.setFromAxisAngle(UP, Math.PI / 2); } else { Pp.set(d.x, y, BACK + 0.07); Q.identity(); }
      S.set(d.w, d.len, 1); M.compose(Pp, Q, S); glassRain.setMatrixAt(i, M);
    }
    for (let i = 0; i < nA; i++) {
      const d = airDrops[i]; const y = 7 - ((d.y0 + d.sp * t) % 8) - 1;
      if (d.side) { Pp.set(LEFT - 0.4 - (-d.z - 2.2), y, d.x * 0.6); Q.setFromAxisAngle(UP, Math.PI / 2); } else { Pp.set(d.x, y, d.z); Q.identity(); }
      S.set(0.008, 0.35, 1); M.compose(Pp, Q, S); airRain.setMatrixAt(i, M);
    }
    glassRain.instanceMatrix.needsUpdate = true; airRain.instanceMatrix.needsUpdate = true;
  }

  // luzes
  const hemi = new THREE.HemisphereLight('#4a5c9a', '#1a1218', 0.9); scene.add(hemi);
  const moon = new THREE.DirectionalLight('#8aa2e6', 1.6); moon.position.set(-2.5, 4, -6); moon.target.position.set(0, 1, -0.5);
  moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -3, right: 3, top: 3, bottom: -1, near: 1, far: 14 });
  moon.shadow.bias = -0.0005; scene.add(moon, moon.target);
  const lampLight = new THREE.PointLight('#ffb468', 1.4, 4, 1.5); lampLight.position.set(2.55, 1.45, -0.25); scene.add(lampLight);

  return {
    nome: 'Escritório à noite', pose: 'sentado', mesaY: 0.745, exposicao: 1.05, luzTela: 1.6, vinheta: 0.55,
    som: 'chuva',
    atualizar(t, { dim, warmK }) {
      chuva(t, 0.6);
      hemi.intensity = 0.9 * (0.45 + 0.55 * dim);
      moon.intensity = 1.6 * (0.55 + 0.45 * dim);
      lampLight.intensity = 1.4 * dim * (1 - 0.3 * warmK) + 0.2;
      lampShade.material.emissiveIntensity = 1.4 * (0.3 + 0.7 * dim);
    },
  };
}
