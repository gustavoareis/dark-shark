// Cenario: HOME STUDIO (teal & orange).
// Parede lisa azul acinzentada com luz azulada a esquerda, estante escura de madeira atras/a direita
// com livros coloridos e fita de LED laranja embaixo de cada prateleira, camera fotografica e vaso
// com planta em cima da estante, cadeira gamer preta. Modelado em codigo (low-poly, flatShading).
import * as THREE from 'three';
import { mat, luzMat, box, cyl, ico, rng, planta, mesa } from './base.js';

export default function montar({ scene }) {
  const r = rng(83);
  scene.background = new THREE.Color('#1c2433');
  scene.fog = new THREE.Fog('#202a3a', 10, 30);
  const g = new THREE.Group(); scene.add(g);

  // piso de madeira escura em reguas
  const pisoM = [mat('#4a3a30', { roughness: 0.6 }), mat('#44352c', { roughness: 0.6 })];
  for (let i = 0; i < 32; i++) { const p = box(0.25, 0.04, 6, pisoM[i % 2], -4 + i * 0.25 + 0.125, -0.02, 0.6, g); p.castShadow = false; }
  const tap = box(2.4, 0.012, 1.8, mat('#3a4250'), 0, 0.006, -0.3, g); tap.castShadow = false;

  // paredes lisas azul acinzentadas
  const BACK = -1.85;
  const paredeM = mat('#61789a'), ladoM = mat('#5a7092');
  box(6.4, 2.9, 0.12, paredeM, 0, 1.45, BACK, g);
  box(0.12, 2.9, 6, ladoM, -3.1, 1.45, 0.6, g);
  box(0.12, 2.9, 6, ladoM, 3.1, 1.45, 0.6, g);
  box(6.4, 0.05, 6, mat('#3a4250'), 0, 2.9, 0.6, g);
  box(6.4, 0.1, 0.14, mat('#3a4048'), 0, 0.05, BACK + 0.01, g);

  // ---- estante escura atras da pessoa, puxada pra direita ----
  const madM = mat('#2f241d', { roughness: 0.7 }), fundoM = mat('#5a4434', { roughness: 0.9 });
  const EX0 = -0.42, EX1 = 1.95, EZ = BACK + 0.24, PROF = 0.34;  // EZ = centro da profundidade
  const ECX = (EX0 + EX1) / 2, EW = EX1 - EX0;
  const prateleiras = [0.06, 0.52, 0.98, 1.44, 1.9];               // tampo de cada prateleira
  const TOPO = prateleiras[prateleiras.length - 1] + 0.03;
  box(EW, TOPO, 0.03, fundoM, ECX, TOPO / 2, BACK + 0.08, g);      // fundo da estante
  for (const x of [EX0, ECX + 0.18, EX1]) box(0.05, TOPO + 0.02, PROF, madM, x, (TOPO + 0.02) / 2, EZ, g); // laterais + divisoria
  const ledM = luzMat('#ffa24a', 2.2);
  const leds = [];
  prateleiras.forEach((y, k) => {
    box(EW + 0.04, 0.045, PROF + 0.02, madM, ECX, y, EZ, g);
    if (k > 0) {                                                    // fita de LED embaixo da prateleira
      const l = box(EW - 0.1, 0.012, 0.025, ledM, ECX, y - 0.03, EZ + 0.12, g); l.castShadow = false; leds.push(l);
    }
  });
  // livros coloridos (como na foto: branco, vermelho, teal, rosa, azul, preto, amarelo)
  const cores = ['#ecebe4', '#c8432f', '#2f8f9a', '#e0588a', '#2d4a8a', '#2b2a30', '#d9b23a', '#e07a3a', '#bfc6cc', '#3f6b8a'];
  const livroM = cores.map(c => mat(c, { roughness: 0.8 }));
  for (let k = 0; k < 4; k++) {
    const y = prateleiras[k] + 0.0225;
    const vao = [[EX0 + 0.04, ECX + 0.15], [ECX + 0.21, EX1 - 0.03]];
    vao.forEach(([a, b], v) => {
      let px = a + (k + v) % 2 * 0.05;
      const fim = b - ((k * 3 + v) % 4 === 1 ? 0.35 : 0.02);        // alguns vaos com espaco no fim
      while (px < fim) {
        const w = 0.035 + r() * 0.04, h = 0.27 + r() * 0.12;
        if (px + w > fim) break;
        const l = box(w, h, 0.24, livroM[Math.floor(r() * cores.length)], px + w / 2, y + h / 2, EZ + 0.02, g);
        if (r() < 0.07) { l.rotation.z = -0.22; l.position.x += 0.03; }
        px += w + 0.004;
      }
      if (fim < b - 0.1) {                                          // pilha deitada / objeto no espaco que sobrou
        for (let i = 0; i < 3; i++) box(0.22, 0.04, 0.2, livroM[(k + i * 3) % cores.length], fim + 0.17, y + 0.02 + i * 0.042, EZ + 0.02, g).rotation.y = (r() - 0.5) * 0.3;
      }
    });
  }
  // em cima da estante: vaso com planta (esquerda) e camera fotografica preta (direita)
  planta(g, EX0 + 0.24, EZ, 0.6, '#8a8c90', '#3f6e45', 21, TOPO);
  const folhaM = mat('#4a7d4f');
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; ico(0.07, 0, folhaM, EX0 + 0.24 + Math.cos(a) * 0.1, TOPO + 0.3 + r() * 0.08, EZ + Math.sin(a) * 0.1, g); }
  const cam = new THREE.Group(); cam.position.set(ECX + 0.42, TOPO, EZ + 0.02); cam.rotation.y = -0.3; g.add(cam);
  const camM = mat('#222428', { roughness: 0.5 }), camE = mat('#2e3136', { roughness: 0.5 });
  box(0.26, 0.15, 0.1, camM, 0, 0.075, 0, cam);
  box(0.1, 0.05, 0.08, camE, -0.02, 0.17, 0, cam);                 // visor
  box(0.07, 0.17, 0.12, camE, -0.11, 0.085, 0.02, cam);            // empunhadura
  const lente = cyl(0.06, 0.065, 0.12, 12, camE, 0.03, 0.075, 0.1, cam); lente.rotation.x = Math.PI / 2;
  const vidro = cyl(0.045, 0.045, 0.01, 12, mat('#3a5a7a', { roughness: 0.2, metalness: 0.4 }), 0.03, 0.075, 0.165, cam); vidro.rotation.x = Math.PI / 2;
  box(0.03, 0.02, 0.02, mat('#c8432f'), 0.09, 0.14, 0.04, cam);    // botaozinho

  // brilho quente na parede acima da estante (luz que escapa do LED de cima)
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(EW + 0.4, 0.9), new THREE.MeshBasicMaterial({ map: (() => {
    const c = document.createElement('canvas'); c.width = 8; c.height = 128; const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, 'rgba(255,150,70,0.55)'); gr.addColorStop(1, 'rgba(255,150,70,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 8, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(),
    transparent: true, depthWrite: false }));
  halo.position.set(ECX, TOPO + 0.45, BACK + 0.07); g.add(halo);

  // ---- mesa escura + cadeira gamer preta ----
  mesa(g, 0.745, '#7a5c45', '#24262c', 1.5, 0.78);
  const pretoM = mat('#1d1f25', { roughness: 0.55 }), costuraM = mat('#33363e', { roughness: 0.6 });
  box(0.5, 0.09, 0.48, pretoM, 0, 0.46, -0.72, g);
  const enc = new THREE.Group(); enc.position.set(0, 0.5, -0.99); enc.rotation.x = -0.1; g.add(enc);
  box(0.42, 0.9, 0.09, pretoM, 0, 0.47, 0, enc);                    // encosto alto
  for (const s of [-1, 1]) {                                        // abas laterais (asas)
    const asa = box(0.08, 0.72, 0.16, pretoM, s * 0.23, 0.38, 0.04, enc); asa.rotation.z = s * 0.06;
    box(0.02, 0.62, 0.012, costuraM, s * 0.16, 0.44, 0.05, enc);       // vinco do estofado
  }
  box(0.3, 0.1, 0.08, costuraM, 0, 0.78, 0.07, enc);               // almofada de cabeca
  box(0.26, 0.14, 0.06, costuraM, 0, 0.18, 0.07, enc);              // almofada lombar
  for (const s of [-1, 1]) {                                        // bracos
    box(0.05, 0.22, 0.05, pretoM, s * 0.27, 0.6, -0.72, g);
    box(0.08, 0.035, 0.26, pretoM, s * 0.27, 0.72, -0.7, g);
  }
  cyl(0.03, 0.03, 0.4, 6, mat('#2a2c32'), 0, 0.22, -0.72, g);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; box(0.3, 0.03, 0.04, mat('#2a2c32'), Math.cos(a) * 0.15, 0.03, -0.72 + Math.sin(a) * 0.15, g).rotation.y = -a; }

  // na mesa: microfone de mesa, caneca, caderno (tudo do lado esquerdo; o ajudante fica a direita)
  const micM = mat('#2a2c32', { roughness: 0.4, metalness: 0.3 });
  cyl(0.06, 0.07, 0.02, 10, micM, -0.52, 0.755, 0.05, g);
  cyl(0.012, 0.012, 0.16, 6, micM, -0.52, 0.84, 0.05, g);
  const mic = cyl(0.035, 0.035, 0.13, 10, mat('#3a3d44', { roughness: 0.35, metalness: 0.4 }), -0.52, 0.97, 0.05, g); mic.rotation.x = 0.25;
  cyl(0.04, 0.036, 0.1, 8, mat('#e07a3a'), -0.62, 0.795, -0.2, g);
  box(0.2, 0.012, 0.27, mat('#2f8f9a'), -0.3, 0.751, 0.15, g).rotation.y = 0.2;

  // ---- luzes: azul fria pela esquerda x laranja quente pela direita (teal & orange) ----
  const hemi = new THREE.HemisphereLight('#9fb6d6', '#3a2a24', 0.85); scene.add(hemi);
  const azul = new THREE.DirectionalLight('#38a2f0', 2.6); azul.position.set(-5, 2.2, 1.2); azul.target.position.set(0, 1.0, -1.2);
  azul.castShadow = true; azul.shadow.mapSize.set(2048, 2048); Object.assign(azul.shadow.camera, { left: -4, right: 4, top: 4, bottom: -2, near: 1, far: 20 }); azul.shadow.bias = -0.0006;
  scene.add(azul, azul.target);
  const azulParede = new THREE.PointLight('#2fa6f0', 3.0, 4.5, 1.3); azulParede.position.set(-1.6, 1.2, -1.1); scene.add(azulParede);
  const quente = new THREE.DirectionalLight('#ffb27a', 2.2); quente.position.set(3, 2.4, 3.5); quente.target.position.set(0, 1.0, -0.6); scene.add(quente, quente.target);
  const frente = new THREE.DirectionalLight('#ffd6b8', 0.7); frente.position.set(0.4, 1.8, 4); scene.add(frente);
  const ledLuz = [0.52, 0.98, 1.44, 1.9].map((y, k) => {
    const p = new THREE.PointLight('#ff9a48', 1.0, 1.3, 1.6); p.position.set(ECX + (k % 2 ? 0.45 : -0.45), y - 0.08, EZ + 0.05); scene.add(p); return p;
  });
  const topoLuz = new THREE.PointLight('#ff9a48', 1.3, 2.0, 1.5); topoLuz.position.set(ECX + 0.4, TOPO + 0.15, BACK + 0.4); scene.add(topoLuz);

  return {
    nome: 'Home studio', pose: 'sentado', mesaY: 0.745, exposicao: 1.12, luzTela: 1.1, vinheta: 0.42, brilhoAjudante: 0.3, luzCalor: 0.7,
    som: 'sala',
    atualizar(t, { dim, warmK }) {
      hemi.intensity = 0.85 * (0.5 + 0.5 * dim);
      azul.intensity = 2.6 * (0.5 + 0.5 * dim);
      azulParede.intensity = 3.0 * (0.5 + 0.5 * dim);
      quente.intensity = 2.2 * (0.45 + 0.55 * dim) + 0.3 * warmK;
      const brilho = 0.75 + 0.25 * dim + 0.03 * Math.sin(t * 1.3);
      ledLuz.forEach(p => { p.intensity = 1.0 * brilho; });
      topoLuz.intensity = 1.3 * brilho;
      ledM.emissiveIntensity = 2.2 * brilho;
    },
  };
}
