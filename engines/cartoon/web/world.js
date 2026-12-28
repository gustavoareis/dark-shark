// WORLD for this story: sets, set pieces and animated parts. Replace this file for each new story.
// Engine helpers come in through ctx (THREE, P paint, add, tbox, toon, texR, shaft).
export function buildWorld(ctx) {
  const { THREE, P, add, tbox, toon, texR, shaft } = ctx;
  const sets = { paris: new THREE.Group(), room: new THREE.Group(), jail: new THREE.Group() };
  const ROOM = new THREE.Vector3(1000, 0, 0), JAIL = new THREE.Vector3(-1000, 0, 0);
  const anim = {}; // animated world parts

  P.reseed(3);
  { // ---- PARIS ----
    const g = sets.paris;
    const grassT = texR(P.grass(), 120, 120);
    add(g, new THREE.PlaneGeometry(3000, 3000), toon({ map: grassT }), [0, 0, 0], [-Math.PI / 2, 0, 0], { cast: false });
    // Champ de Mars gravel + lawns
    tbox(g, 70, 0.1, 260, P.stone('#d8c7a0', '#c2ae86'), 8, [0, 0.03, 150], { cast: false });
    for (const x of [-22, 22]) tbox(g, 26, 0.12, 240, P.grass(), 10, [x, 0.04, 160], { cast: false });
    tbox(g, 140, 0.1, 140, P.stone('#d8c7a0', '#c2ae86'), 8, [0, 0.02, 0], { cast: false });
    // river Seine behind the tower
    const wt = texR(P.water(), 20, 2); anim.water = wt;
    add(g, new THREE.PlaneGeometry(1600, 60), toon({ map: wt }), [0, 0.08, -110], [-Math.PI / 2, 0, 0], { cast: false });
    for (const z of [-79, -141]) tbox(g, 1600, 2, 2, P.stone(), 4, [0, 0.5, z]);

    // ---- the tower (iron lattice frusta) ----
    const latT = P.lattice(1.0);
    const latMat = (rx, ry) => toon({ map: texR(latT, rx, ry), alphaTest: 0.5, side: THREE.DoubleSide });
    const frustum = (hwBot, hwTop, h, mat) => { const geo = new THREE.CylinderGeometry(hwTop * Math.SQRT2, hwBot * Math.SQRT2, h, 4, 1, true); geo.rotateY(Math.PI / 4); return new THREE.Mesh(geo, mat); };
    const tower = new THREE.Group(); g.add(tower);
    const up = new THREE.Vector3(0, 1, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const A = new THREE.Vector3(sx * 27, 0, sz * 27), B = new THREE.Vector3(sx * 14.5, 36, sz * 14.5);
      const L = A.distanceTo(B);
      const m = frustum(7, 4.5, L, latMat(4, 7)); m.castShadow = true;
      m.position.copy(A).add(B).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(up, B.clone().sub(A).normalize());
      tower.add(m);
      tbox(tower, 15, 3, 15, P.stone('#bfae8c', '#7d6b52'), 3, [sx * 27, 1.5, sz * 27]); // pier
    }
    const iron = toon({ color: 0x8a5a3c });
    // arches
    for (let i = 0; i < 4; i++) {
      const a = new THREE.Mesh(new THREE.TorusGeometry(19, 1.1, 8, 32, Math.PI), iron); a.castShadow = true;
      const ang = i * Math.PI / 2;
      a.position.set(Math.sin(ang) * 19, 12, Math.cos(ang) * 19); a.rotation.y = ang;
      tower.add(a);
    }
    tbox(tower, 36, 3.4, 36, P.lattice(0.6), 4.5, [0, 37.5, 0], { color: 0xcaa080 });
    tbox(tower, 34, 1.2, 34, P.planks('#7a4a2c', '#3a2016'), 3, [0, 39.6, 0]);
    const mid = frustum(14, 7.2, 33, latMat(4, 5)); mid.position.y = 39 + 16.5; mid.castShadow = true; tower.add(mid);
    tbox(tower, 18, 2.4, 18, P.lattice(0.6), 4.5, [0, 73, 0], { color: 0xcaa080 });
    const top = frustum(6.6, 1.6, 40, latMat(4, 8)); top.position.y = 74 + 20; top.castShadow = true; tower.add(top);
    tbox(tower, 4.6, 4, 4.6, P.lattice(0.5), 2.2, [0, 115, 0], { color: 0xcaa080 });
    add(tower, new THREE.ConeGeometry(1.4, 4, 8), iron, [0, 119, 0]);
    add(tower, new THREE.CylinderGeometry(0.25, 0.25, 7, 6), iron, [0, 124, 0]);
    const flag = add(tower, new THREE.PlaneGeometry(4, 2.6), toon({ map: P.tex(P.sign([''], { w: 192, h: 128, bg: '#ffffff', border: '#3b1f3a' })), side: THREE.DoubleSide }), [2.1, 126, 0]);
    // tricolour flag painted
    { const c = document.createElement('canvas'); c.width = 192; c.height = 128; const x = c.getContext('2d'); [['#2b4ea2', 0], ['#ffffff', 64], ['#d8323c', 128]].forEach(([col, px]) => { x.fillStyle = col; x.fillRect(px, 0, 64, 128); }); x.strokeStyle = '#3b1f3a'; x.lineWidth = 8; x.strokeRect(4, 4, 184, 120); flag.material.map = P.tex(c); }
    anim.flag = flag;
    // signs on the tower
    const mkSign = (lines, w, h, opts) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: P.tex(P.sign(lines, opts)), side: THREE.FrontSide, fog: true }));
    const banner = mkSign(['VENDE-SE'], 22, 6, { w: 768, h: 210, bg: '#f7e7b6', fg: '#c8323c', size: 118 });
    banner.position.set(0, 33.2, 18.9); tower.add(banner); anim.banner = banner;
    const tagPivot1 = new THREE.Group(); tagPivot1.position.set(0, 35.6, 18.7); tower.add(tagPivot1);
    const tag1 = mkSign(['SUCATA'], 14, 5.4, { w: 640, h: 250, bg: '#f3e6c4', fg: '#3b1f3a', size: 130 }); tag1.position.y = -7; tagPivot1.add(tag1);
    add(tagPivot1, new THREE.CylinderGeometry(0.12, 0.12, 4.4, 4), iron, [0, -2.2, 0]);
    anim.tag1 = tagPivot1;
    const tagPivot2 = new THREE.Group(); tagPivot2.position.set(0, 71.8, 9.4); tower.add(tagPivot2);
    const tag2 = mkSign(['7.000', 'TONELADAS'], 15, 8.5, { w: 560, h: 320, bg: '#f2c230', fg: '#3b1f3a', size: [130, 80] }); tag2.position.y = -6.6; tagPivot2.add(tag2);
    add(tagPivot2, new THREE.CylinderGeometry(0.1, 0.1, 2.4, 4), iron, [0, -1.2, 0]);
    anim.tag2 = tagPivot2;
    tagPivot1.visible = tagPivot2.visible = false;

    // Haussmann blocks
    P.reseed(21);
    const roofT = P.roof();
    const tints = ['#eadbbd', '#efe2c6', '#e4d2b0', '#f1e6cf'];
    const block = (x, z, w, d, h) => {
      const fc = P.facade(5, Math.max(2, Math.round(w / 6)), tints[(P.rnd() * 4) | 0]);
      const t = P.tex(fc); t.updateMatrix();
      add(g, new THREE.BoxGeometry(w, h, d), toon({ map: t }), [x, h / 2, z]);
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.62 * Math.SQRT2 * 0.5, Math.SQRT2 * 0.5, 1, 4, 1), toon({ map: P.tex(roofT, [3, 1]) }));
      r.geometry.rotateY(Math.PI / 4); r.scale.set(w, 6, d); r.position.set(x, h + 3, z); r.castShadow = true; g.add(r);
      for (let k = 0; k < 3; k++) add(g, new THREE.BoxGeometry(1.2, 3, 1.2), toon({ color: 0xc9773d }), [x - w / 3 + k * w / 3, h + 6, z]);
    };
    for (const side of [-1, 1]) for (let z = -30; z < 330; z += 34) block(side * (95 + P.rnd() * 6), z, 26, 30, 20 + P.rnd() * 4);
    for (let x = -260; x <= 260; x += 34) if (Math.abs(x) > 70) block(x, -175 - P.rnd() * 8, 30, 26, 20 + P.rnd() * 5);
    for (let x = -420; x <= 420; x += 40) block(x, -235, 36, 28, 22 + P.rnd() * 6);
    // trees along the Champ de Mars
    const leaf = toon({ color: 0x4f9a46 }), leaf2 = toon({ color: 0x3f8640 }), trunk = toon({ color: 0x6b4428 });
    const tree = (x, z, s = 1) => { add(g, new THREE.CylinderGeometry(0.35 * s, 0.5 * s, 4 * s, 6), trunk, [x, 2 * s, z]); add(g, new THREE.SphereGeometry(3 * s, 10, 8), (x + z) % 2 ? leaf : leaf2, [x, 6 * s, z]); add(g, new THREE.SphereGeometry(2.2 * s, 10, 8), leaf, [x + 1.2 * s, 7.6 * s, z + 0.5]); };
    for (const x of [-40, 40]) for (let z = 40; z < 320; z += 12) tree(x + (P.rnd() - 0.5) * 2, z, 0.9 + P.rnd() * 0.25);
    for (const x of [-62, 62]) for (let z = 30; z < 320; z += 15) tree(x, z + 6, 1.05);
    // lamps on the gravel
    for (const x of [-9, 9]) for (let z = 60; z < 300; z += 22) { add(g, new THREE.CylinderGeometry(0.08, 0.12, 3.6, 6), toon({ color: 0x2b2733 }), [x, 1.8, z]); add(g, new THREE.SphereGeometry(0.32, 8, 6), toon({ color: 0xfff1b8, emissive: 0x6b5a20 }), [x, 3.75, z]); }
    // distant hills
    const hill = toon({ color: 0x7fa86a });
    for (let i = 0; i < 9; i++) add(g, new THREE.SphereGeometry(160 + P.rnd() * 80, 16, 10), hill, [-900 + i * 230, -90, -900 - P.rnd() * 120], [0, 0, 0], { cast: false });
    // café terrace for the newspaper scene
    const cafe = new THREE.Group(); cafe.position.set(30, 0, 110); g.add(cafe);
    add(cafe, new THREE.CylinderGeometry(0.42, 0.42, 0.05, 20), toon({ color: 0xe9e2d0 }), [0.75, 0.74, 0.55]);
    add(cafe, new THREE.CylinderGeometry(0.04, 0.06, 0.74, 6), toon({ color: 0x2b2733 }), [0.75, 0.37, 0.55]);
    add(cafe, new THREE.CylinderGeometry(0.06, 0.05, 0.11, 10), toon({ color: 0xffffff }), [0.62, 0.82, 0.62]);
    // awning behind
    const aw = document.createElement('canvas'); aw.width = 256; aw.height = 64; { const x = aw.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#c8323c' : '#f7efe0'; x.fillRect(i * 32, 0, 32, 64); } }
    add(cafe, new THREE.BoxGeometry(9, 0.2, 2.2), toon({ map: P.tex(aw, [2, 1]) }), [0, 3.1, -3.6], [0.3, 0, 0]);
    tbox(cafe, 10, 6, 0.6, P.facade(2, 3, '#efe2c6'), 5, [0, 3, -4.9]);
    // police booth (S7)
    const booth = new THREE.Group(); booth.position.set(-17.7, 0, 41.2); g.add(booth);
    tbox(booth, 1.7, 2.8, 1.7, P.planks('#2f4f86', '#1b2b50'), 1.2, [0, 1.4, 0]);
    add(booth, new THREE.ConeGeometry(1.4, 0.9, 4), toon({ color: 0x1b2b50 }), [0, 3.25, 0], [0, Math.PI / 4, 0]);
    const pol = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.45), new THREE.MeshBasicMaterial({ map: P.tex(P.sign(['POLICE'], { w: 400, h: 112, bg: '#f7efe0', fg: '#2f4f86', size: 84 })) }));
    pol.position.set(0, 2.45, 0.86); booth.add(pol);
  }

  { // ---- ROOM (hotel salon) ----
    const g = sets.room; g.position.copy(ROOM);
    tbox(g, 12, 0.2, 16, P.planks('#9a643a', '#4a2a14'), 1.6, [0, -0.1, 1]);
    const wp = P.wallpaper();
    tbox(g, 12, 5, 0.3, wp, 1.6, [0, 2.5, -6]);
    for (const x of [-6, 6]) tbox(g, 0.3, 5, 16, wp, 1.6, [x, 2.5, 1]);
    // wainscot
    tbox(g, 12, 1.1, 0.34, P.planks('#5a3519', '#2a160a'), 1, [0, 0.55, -5.98]);
    for (const x of [-5.98, 5.98]) tbox(g, 0.34, 1.1, 16, P.planks('#5a3519', '#2a160a'), 1, [x, 0.55, 1]);
    // window with the tower outside
    const wc = document.createElement('canvas'); wc.width = 512; wc.height = 640;
    { const x = wc.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, 640); gr.addColorStop(0, '#f6b26b'); gr.addColorStop(1, '#ffe2a8'); x.fillStyle = gr; x.fillRect(0, 0, 512, 640);
      x.fillStyle = '#8c5a6e'; x.beginPath(); x.moveTo(256, 60); x.lineTo(270, 250); x.lineTo(300, 420); x.lineTo(360, 640); x.lineTo(300, 640); x.quadraticCurveTo(256, 520, 212, 640); x.lineTo(152, 640); x.lineTo(212, 420); x.lineTo(242, 250); x.closePath(); x.fill();
      x.fillRect(200, 400, 112, 14); x.fillRect(236, 245, 40, 10);
      x.fillStyle = '#b57a7e'; for (let i = 0; i < 8; i++) x.fillRect(i * 64, 560 + (i % 3) * 18, 60, 100);
      x.strokeStyle = '#3b1f3a'; x.lineWidth = 22; x.strokeRect(11, 11, 490, 618); x.lineWidth = 14; x.beginPath(); x.moveTo(256, 0); x.lineTo(256, 640); x.moveTo(0, 300); x.lineTo(512, 300); x.stroke(); }
    add(g, new THREE.PlaneGeometry(2.4, 3), new THREE.MeshBasicMaterial({ map: P.tex(wc) }), [0, 2.6, -5.83], [0, 0, 0], { cast: false });
    // curtains
    for (const x of [-1.6, 1.6]) tbox(g, 0.8, 3.8, 0.2, P.cloth('#a8323c'), 1, [x, 2.6, -5.7]);
    // long table with cloth
    tbox(g, 1.9, 0.1, 6.2, P.cloth('#f4efe2'), 1, [0, 0.74, -0.4]);
    tbox(g, 1.95, 0.5, 6.25, P.cloth('#efe8d8'), 1, [0, 0.47, -0.4], { cast: false });
    add(g, new THREE.BoxGeometry(1.7, 0.25, 6), toon({ color: 0x5a3519 }), [0, 0.12, -0.4]);
    // candles + glasses on the table
    for (const z of [-2.6, -0.4, 1.8]) { add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.36, 8), toon({ color: 0xfff6e0 }), [0, 0.97, z]); add(g, new THREE.SphereGeometry(0.05, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffd36b }), [0, 1.19, z], [0, 0, 0], { cast: false }); }
    // chandelier
    const ch = new THREE.Group(); ch.position.set(0, 4.3, -0.6); g.add(ch); anim.chand = ch;
    add(ch, new THREE.CylinderGeometry(0.03, 0.03, 1.2, 4), toon({ color: 0xc9a040 }), [0, 0.6, 0]);
    add(ch, new THREE.TorusGeometry(0.55, 0.05, 6, 20), toon({ color: 0xd9b048 }), [0, 0, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 6; i++) add(ch, new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff0b0 }), [Math.cos(i) * 0.55, 0.1, Math.sin(i) * 0.55], [0, 0, 0], { cast: false });
    // painting on side wall
    const pc = P.sign(['LE COMTE'], { w: 384, h: 256, bg: '#3a5a3a', fg: '#e9d9a8', size: 56, border: '#c9a040' });
    add(g, new THREE.PlaneGeometry(1.6, 1.05), new THREE.MeshBasicMaterial({ map: P.tex(pc) }), [-5.82, 2.7, -2], [0, Math.PI / 2, 0], { cast: false });
  }

  { // ---- JAIL ----
    const g = sets.jail; g.position.copy(JAIL);
    const st = P.stone('#8f8aa0', '#4a4560');
    tbox(g, 8, 0.2, 10, P.stone('#77728a', '#3e3a52'), 1.2, [0, -0.1, 0]);
    tbox(g, 8, 5, 0.4, st, 1.2, [0, 2.5, -2.2]);
    for (const x of [-2.6, 2.6]) tbox(g, 0.4, 5, 8, st, 1.2, [x, 2.5, 1.5]);
    // small barred window with moonlight
    const mw = document.createElement('canvas'); mw.width = 256; mw.height = 256;
    { const x = mw.getContext('2d'); x.fillStyle = '#20305c'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#f6f0c8'; x.beginPath(); x.arc(170, 90, 42, 0, 7); x.fill(); x.fillStyle = '#20305c'; x.beginPath(); x.arc(190, 78, 40, 0, 7); x.fill(); x.fillStyle = '#ffffff'; for (let i = 0; i < 14; i++) x.fillRect((i * 97) % 256, (i * 57) % 200, 3, 3);
      x.fillStyle = '#2b2733'; for (let i = 1; i < 4; i++) x.fillRect(i * 64 - 7, 0, 14, 256); x.strokeStyle = '#3b1f3a'; x.lineWidth = 22; x.strokeRect(0, 0, 256, 256); }
    add(g, new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: P.tex(mw) }), [0.9, 3.2, -1.98], [0, 0, 0], { cast: false });
    // bench + bucket
    tbox(g, 1.8, 0.12, 0.6, P.planks('#7a5a3a', '#3a2016'), 0.8, [-1.4, 0.5, -1.5]);
    add(g, new THREE.CylinderGeometry(0.2, 0.16, 0.36, 10), toon({ color: 0x6e6a7e }), [1.6, 0.18, -1.2]);
    // bars
    const bars = new THREE.Group(); bars.position.set(0, 0, 1.25); g.add(bars); anim.bars = bars;
    const barM = toon({ color: 0x3e3a4a });
    for (let i = -8; i <= 7; i++) add(bars, new THREE.CylinderGeometry(0.035, 0.035, 3.4, 8), barM, [i * 0.32 + 0.16, 1.7, 0]);
    for (const y of [0.15, 3.25]) add(bars, new THREE.BoxGeometry(5.4, 0.1, 0.1), barM, [0, y, 0]);
  }

  shaft(sets.room, [0, 4.0, -5.6], [-0.62, 0, 0], 2.6, 7.5, 'rgba(255,214,140,1)', 0.35);
  shaft(sets.jail, [0.9, 3.7, -1.9], [-0.5, 0.15, 0], 1.0, 5.2, 'rgba(170,200,255,1)', 0.4);
  // painted cloud billboards (engine turns them to the camera every frame)
  const cloudTex = P.tex(P.cloud());
  const clouds = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.MeshBasicMaterial({ map: cloudTex, alphaTest: 0.5, fog: false }));
    const a = -1.2 + i * 0.26;
    m.position.set(Math.sin(a) * 700, 120 + (i % 3) * 45, -Math.cos(a) * 700 + 100);
    m.userData.cloud = true; m.scale.setScalar(1 + (i % 4) * 0.35);
    sets.paris.add(m); clouds.push(m);
  }

  return { sets, anim, clouds };
}
