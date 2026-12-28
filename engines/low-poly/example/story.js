// Example: "A geladeira que fala francês" (original script in the absurd-tutorial format). 19 shots, 1 shot per phrase.
// Every shot is a pure function of the frame: cam(f, lf) -> framing, act(f, lf, api) -> poses/props, ov(f, lf, api) -> 2D overlays.
// Shot starts come from the words (w('palavra') / w(index)), so a new voiceover re-times the whole video.
import { w, p, TOTAL, WORDS, clamp, lerp, ss, eo, span, popIn, popOut, spring, squashAt, idle, blinkAt, walkPhase, shake, camKeys, push, hash } from './anim.js';

// channel branding for the end card: fill in at intake from the user's channel/persona
// hat: wizard | crown | tophat | chef | cap | laurel | party | null ; ctaBg: CTA background gradient [top, bottom]
export const BRAND = { follow: 'ME SEGUE', link: 'LINK NA BIO', hat: 'cap', hatColor: '#e03131', ctaBg: ['#1f5fc4', '#3d9bf0'], ctaPattern: 'zigzag' };

const K = {};   // everything built in build(), used by the shots
const KITCHEN = [0, 0, 0], GARDEN = [100, 0, 0], END = [200, 0, 0];
const at = (o, x, y, z) => [o[0] + x, o[1] + y, o[2] + z];
const st = (f) => w(f) - 3;           // shot start: 3 frames before its first word

function build({ LP, set, THREE }) {
  // ---------- kitchen ----------
  const kit = set('kitchen', KITCHEN);
  LP.room(kit, [0, 0, 0], { w: 8, d: 7, h: 3.6, wall: '#efd9b0', floor: '#d9c7a6' });
  for (let i = 0; i < 8; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2) { const t = LP.box(kit, 1, 0.012, 1, '#c8b28c', [-3.5 + i, 0.002, -3 + j]); t.castShadow = false; }
  LP.box(kit, 3.2, 0.9, 0.75, '#e6e1d6', [-2.0, 0.45, -3.05]); LP.box(kit, 3.3, 0.06, 0.8, '#7d6a58', [-2.0, 0.93, -3.05]);
  for (let i = 0; i < 4; i++) LP.box(kit, 0.04, 0.6, 0.02, '#c8c1b2', [-3.4 + i * 0.8, 0.45, -2.66]);
  LP.box(kit, 2.6, 0.7, 0.45, '#e6e1d6', [-2.2, 2.4, -3.25]);
  LP.plant(kit, [-3.3, 0.96, -3.0], 0.7);
  K.fridge = LP.fridge(kit, [1.0, 0, -2.95]);
  K.inside = LP.box(K.fridge.g, 0.9, 1.2, 0.05, '#fffbe0', [0, 1.33, 0.4]);  // lit inside, seen when the door opens
  K.inside.material = new THREE.MeshBasicMaterial({ color: '#fffbe0' });
  K.outlet = LP.box(kit, 0.16, 0.22, 0.04, '#f7f7f2', [2.2, 0.4, -3.43]);
  K.plug = LP.group(kit, [2.2, 0.4, -3.38]); LP.box(K.plug, 0.12, 0.12, 0.1, '#30343a', [0, 0, 0.05]); LP.cyl(K.plug, 0.02, 0.02, 1.0, '#30343a', [-0.5, -0.0, 0.1], [0, 0, Math.PI / 2], 6);
  K.bowl = LP.group(kit, [-1.0, 0.96, -3.0]);
  const glass = LP.ico(K.bowl, 0.26, '#9fd8f5', [0, 0.24, 0], [0, 0, 0], 1); glass.material = new THREE.MeshLambertMaterial({ color: '#4fb8f2', emissive: '#1d6fa8', transparent: true, opacity: 0.45, flatShading: true }); glass.castShadow = false;
  K.fish = [0, 1, 2].map((i) => LP.fish(K.bowl, [(i - 1) * 0.1, 0.2 + (i % 2) * 0.08, 0.02], 0.55, ['#f08a24', '#f2c12e', '#e85a4a'][i]));
  K.ice = LP.box(kit, 7.6, 0.03, 6.6, '#bfe8ff', [0, 0.02, 0]); K.ice.material = new THREE.MeshLambertMaterial({ color: '#c8ecff', transparent: true, opacity: 0.85 }); K.ice.visible = false;
  K.cubes = Array.from({ length: 26 }, () => { const c = LP.box(kit, 0.09, 0.09, 0.09, '#d6f2ff', [0, -1, 0]); c.visible = false; return c; });
  K.kid = LP.makeKid(kit);
  K.kid.root.position.set(0.0, 0, -1.9);
  K.pengs = Array.from({ length: 40 }, () => { const pg = LP.makePenguin(kit, [0, 0, 0], 0.7); pg.g.visible = false; return pg; });

  // ---------- neighbour's garden ----------
  const gar = set('garden', GARDEN);
  LP.ground(gar, [0, 0, 0], { size: 80, color: '#7cc85a' });
  LP.house(gar, [-1, 0, -9], { w: 6, h: 3.2, d: 4, wall: '#f0b9c8', roof: '#8e5ac8' });
  LP.tree(gar, [-5, 0, -6], 1.2); LP.tree(gar, [5.5, 0, -7], 1.0); LP.bush(gar, [3.5, 0, -4.5]); LP.cloud(gar, [-4, 7, -20], 2.2); LP.cloud(gar, [6, 8, -24], 2.6);
  for (let x = -8; x <= 8; x += 0.6) LP.box(gar, 0.12, 1.0, 0.06, '#f6f0e4', [x, 0.5, 1.2]); LP.box(gar, 16.4, 0.08, 0.06, '#f6f0e4', [0, 0.8, 1.2]);
  K.tank = LP.group(gar, [0.4, 0, -1.4]);
  LP.box(K.tank, 2.4, 0.25, 1.6, '#3a3f4a', [0, 0.125, 0]);
  const water = LP.box(K.tank, 2.3, 1.3, 1.5, '#4fb6ea', [0, 0.9, 0]); water.material = new THREE.MeshLambertMaterial({ color: '#5cc0f0', transparent: true, opacity: 0.6, flatShading: true }); water.castShadow = false;
  for (let i = 0; i < 4; i++) LP.cone(K.tank, 0.08, 0.5, '#3fa34a', [-0.9 + i * 0.25, 0.5, -0.5], [0, 0, 0.1 * (i - 2)], 4);
  K.tfish = [0, 1].map((i) => LP.fish(K.tank, [-0.5 + i * 0.8, 0.9 + i * 0.2, 0.2], 0.9, i ? '#f2c12e' : '#f08a24'));
  K.octo = LP.makeOctopus(K.tank, [0.2, 0.9, -0.1], 1.1);
  K.beret = LP.beret(K.octo.head, [0.05, 0.52, 0]);
  K.kid2 = LP.makeKid(gar);
  K.umbP = LP.group(K.kid2.root, [0, 1.2, 0.4]); K.umb = LP.umbrella(K.umbP, [0, 0.05, 0], [Math.PI, 0, 0]); K.umb.scale.setScalar(0.6);
  K.fishUp = LP.fish(gar, [0, 0, 0], 0.9, '#e85a4a');
  K.fridge2 = LP.fridge(gar, [0, 0, 0]);

  // ---------- end card ----------
  const end = set('end', END);
  LP.box(end, 2.6, 0.2, 2.6, '#f2c12e', [0, -0.1, 0]).castShadow = false;
  K.kid3 = LP.makeKid(end);
  K.hat = BRAND.hat ? LP.addHat(K.kid3, BRAND.hat, BRAND.hatColor) : LP.group(K.kid3.head);
  K.mini = LP.fridge(end, [1.6, 0, 0.2]);
  K.mini.g.scale.setScalar(0.55);
}

// ---------- shared bits ----------
const talk = (f) => 0.5 + 0.5 * Math.sin(f * 1.3);   // mouth flap while a character "speaks" a bubble
function kidIdle(kid, f, seed, o = {}) { const i = idle(f, seed); LPpose(kid, { bob: i.bob, sway: i.sway * 0.5, tilt: i.tilt, blink: blinkAt(f, seed), ...o }); }
let LPpose = null;
function fridgeIdle(fr, f, expr = 'happy', o = {}) { fr.face.set(expr, blinkAt(f, 3), o.look || [0, 0]); fr.g.rotation.z = 0.02 * Math.sin(f * 0.1); if (o.talk) fr.face.mouth.scale.y *= 0.6 + 1.2 * talk(f); }
function penguinsSkate(f, f0, kitchen = true) {
  K.pengs.forEach((pg, i) => {
    const r = 1.0 + (i % 3) * 0.75, sp = 0.018 + (i % 5) * 0.003, a = i * 2.39996 + (f - f0) * sp;
    pg.g.visible = true; pg.g.position.set(-0.4 + Math.cos(a) * r * 1.4, 0, -0.6 + Math.sin(a) * r);
    pg.g.rotation.y = -a; pg.body.rotation.z = 0.25 * Math.sin(f * 0.15 + i); pg.wings.forEach((wg, k) => { wg.rotation.z = (k ? -1 : 1) * (0.5 + 0.3 * Math.sin(f * 0.3 + i)); });
  });
}
function penguinsGrid(f, f0) {
  K.pengs.forEach((pg, i) => {
    const s = popIn(f, f0 + i * 0.6, 7); pg.g.visible = s > 0; pg.g.scale.setScalar(0.7 * s);
    pg.g.position.set(-2.6 + (i % 8) * 0.62 + (Math.floor(i / 8) % 2) * 0.3, 0, -2.2 + Math.floor(i / 8) * 0.6);
    pg.g.rotation.y = 0.15 * Math.sin(i); pg.body.rotation.z = 0.08 * Math.sin(f * 0.2 + i);
  });
}
function iceFall(f, f0, eyePos) {   // cubes drop from the fridge's eyes and bounce on the floor
  K.cubes.forEach((c, i) => {
    const b = f0 + i * 2.5; if (f < b) return; const t = (f - b) / 30, side = i % 2 ? 1 : -1;
    const y = Math.max(0.05, eyePos[1] - 4.9 * t * t), x = eyePos[0] + side * (0.15 + 0.35 * t) + (hash(i) - 0.5) * 0.2, z = eyePos[2] + 0.2 + t * 0.6 * hash(i + 3);
    c.visible = true; c.position.set(x, y, z); c.rotation.set(t * 5 + i, t * 3, 0);
  });
}
function icePile(n = 26) { K.cubes.forEach((c, i) => { if (i >= n) return; c.visible = true; c.position.set(0.3 + (hash(i) - 0.5) * 2.2, 0.06, -2.0 + hash(i + 7) * 1.6); c.rotation.set(0, hash(i) * 3, 0); }); }

// ---------- shots ----------
const SHOTS = [];
function shot(o) { SHOTS.push(o); return o; }
const kitchenLight = { c: [0, 1, -2], span: 6 };

// 0 hook: the fridge speaks French (frame 0 = this image; the last shot returns here for the loop)
const HOOK0 = { pos: [0.6, 1.5, 3.2], tgt: [0.62, 1.05, -2.3], fov: 40 }, HOOK1 = { pos: [0.6, 1.45, 2.6], tgt: [0.62, 1.08, -2.3], fov: 40 };
function hookAct(f) {
  kidIdle(K.kid, f, 1, { face: f > w('falar') ? 'open' : 'neutral', turn: 0.45, tilt: f > w('falar') ? 0.15 : 0 });
  fridgeIdle(K.fridge, f, f > w('falar') ? 'open' : 'neutral', { talk: f > w('falar') && f < w('francês') + 12, look: [-0.6, 0] });
}
shot({ a: 0, set: 'kitchen', env: 'room', light: kitchenLight,
  cam: (f) => push(HOOK0, HOOK1, f, 0, st(8)),
  act: (f) => hookAct(f),
  ov: (f, lf, { world }) => [
    { k: 'bubble', text: 'Oui oui! Croissant?', t: f - w('falar'), at: world(K.fridge.g, [0, 2.15, 0.4]) },
    { k: 'mark', t: f - w('francês'), at: world(K.kid.head, [0, 0.7, 0]) },
  ] });
// 1 "a maioria das pessoas desligaria da tomada": the boring choice
shot({ a: st(8), set: 'kitchen', env: 'room', light: kitchenLight,
  cam: (f) => push({ pos: [3.9, 1.45, 0.3], tgt: [1.9, 0.75, -3.0], fov: 40 }, { pos: [3.6, 1.35, -0.2], tgt: [1.9, 0.7, -3.0], fov: 40 }, f, st(8), st(15)),
  act: (f) => {
    const pull = ss(span(f, w('tomada') - 6, w('tomada') + 2));
    K.kid.root.position.set(1.85, 0, -2.6); K.kid.root.rotation.y = 2.75;
    LPpose(K.kid, { arms: [[0.1, 0], [0.4, 1.1 - pull * 0.4]], lean: 0.25, face: 'neutral', blink: blinkAt(f, 2) });
    K.plug.position.z += pull * 0.45; K.plug.position.y += pull * 0.1;
    fridgeIdle(K.fridge, f, f > w('tomada') ? 'sad' : 'happy');
  },
  ov: (f) => [{ k: 'sfx', text: 'PLOC!', t: f - w('tomada'), x: 700, y: 900, rot: 0.1 }] });
// 2 "Isso é um erro."
shot({ a: st(15), set: 'kitchen', env: 'room', light: kitchenLight,
  cam: (f) => push({ pos: [0.05, 1.45, -0.75], tgt: [0.0, 1.4, -1.9], fov: 40 }, { pos: [0.03, 1.43, -1.0], tgt: [0.0, 1.4, -1.9], fov: 40 }, f, st(15), st(19)),
  act: (f) => { const s = shake(f, w('erro'), 0.05); K.kid.root.position.x += s[0]; LPpose(K.kid, { face: f >= w('erro') ? 'angry' : 'neutral', blink: blinkAt(f, 4), nod: -0.05 }); },
  ov: (f) => [{ k: 'sfx', text: '✕', t: f - w('erro'), x: 760, y: 640, size: 220, rot: 0, color: '#e03131' }] });
// 3 "Em vez disso, você abre a porta e responde: bonjour."
shot({ a: st(19), set: 'kitchen', env: 'room', light: kitchenLight,
  cam: (f) => push({ pos: [1.2, 1.5, 2.4], tgt: [1.2, 1.15, -2.4], fov: 40 }, { pos: [1.2, 1.5, 1.9], tgt: [1.2, 1.18, -2.4], fov: 40 }, f, st(19), st(29)),
  act: (f) => {
    const open = spring(f, w('abre'), 10);
    K.fridge.door.rotation.y = -1.7 * open;
    K.kid.root.position.set(1.6, 0, -1.6); K.kid.root.rotation.y = -0.7;
    const hi = f >= w('bonjour'); LPpose(K.kid, { arms: hi ? 'wave' : [[0.1, 0], [0.9 * open, 1.0 * open]], face: hi ? 'happy' : 'neutral', blink: blinkAt(f, 5) });
    if (hi) K.kid.armR.rotation.z -= 0.25 * Math.sin(f * 0.5);
    fridgeIdle(K.fridge, f, open > 0.5 ? 'open' : 'happy');
  },
  ov: (f, lf, { world }) => [{ k: 'bubble', text: 'BONJOUR!', t: f - w('bonjour'), at: world(K.kid.head, [0, 0.75, 0]), size: 40 }] });
// 4 "A geladeira se emociona e chora gelo."
shot({ a: st(29), set: 'kitchen', env: 'room', light: kitchenLight,
  cam: (f) => push({ pos: [1.0, 1.55, -0.1], tgt: [1.0, 1.3, -2.6], fov: 40 }, { pos: [1.0, 1.5, -0.55], tgt: [1.0, 1.32, -2.6], fov: 40 }, f, st(29), st(36)),
  act: (f) => { K.kid.root.visible = false; fridgeIdle(K.fridge, f, f >= w('chora') ? 'sad' : 'happy'); K.fridge.g.position.y += 0.02 * Math.abs(Math.sin(f * 0.6)) * (f >= w('emociona') ? 1 : 0); iceFall(f, w('chora'), [1.0, 1.45, -2.45]); },
  ov: (f, lf, { world }) => [{ k: 'sparkles', t: f, at: world(K.fridge.g, [0, 1.45, 0.5]), r: 260, n: 7, seed: 4 }, { k: 'hearts', t: f - w('emociona'), at: world(K.fridge.g, [0, 1.9, 0.5]), n: f >= w('emociona') ? 5 : 0 }] });
// 5 "Mas o gelo é tanto que a cozinha vira uma pista de patinação."
shot({ a: st(36), set: 'kitchen', env: 'room', light: kitchenLight,
  cam: (f) => push({ pos: [0.8, 3.3, 3.4], tgt: [0.0, 0.4, -1.5], fov: 44 }, { pos: [0.5, 3.0, 2.8], tgt: [0.0, 0.4, -1.6], fov: 44 }, f, st(36), st(49)),
  act: (f) => {
    icePile(); fridgeIdle(K.fridge, f, 'sad');
    const ice = popIn(f, w('vira'), 10); K.ice.visible = ice > 0; K.ice.scale.set(ice, 1, ice);
    const fall = spring(f, w('patinação') - 4, 8);
    K.kid.root.position.set(-0.4 + 0.6 * ss(span(f, w('pista'), w('patinação'))), 0, -1.3);
    K.kid.root.rotation.x = -1.2 * fall; K.kid.root.position.y = 0.25 * fall;
    LPpose(K.kid, { arms: fall > 0.3 ? 'up' : 'tpose', face: fall > 0.3 ? 'shock' : 'worried', walk: f >= w('pista') ? f * 0.25 : undefined, stride: 0.3 });
  },
  ov: (f, lf, { world }) => [{ k: 'sfx', text: 'TCHUM!', t: f - w('patinação'), at: world(K.kid.root, [0.5, 0.9, 0]), rot: -0.15 }] });
// 6 "Então você chama quarenta pinguins para patinar."
shot({ a: st(49), set: 'kitchen', env: 'room', light: kitchenLight,
  cam: (f) => push({ pos: [1.3, 2.4, 3.9], tgt: [-0.3, 0.6, -1.2], fov: 46 }, { pos: [1.1, 2.2, 3.3], tgt: [-0.3, 0.6, -1.3], fov: 46 }, f, st(49), st(56)),
  act: (f) => {
    icePile(); K.ice.visible = true; fridgeIdle(K.fridge, f, 'happy');
    K.kid.root.position.set(0.6, 0, 1.1); K.kid.root.rotation.y = Math.PI + 0.35;
    LPpose(K.kid, { arms: f >= w('chama') ? [[0.1, 0], [0.3, 2.4]] : 'down', face: 'open', blink: blinkAt(f, 6) });
    penguinsGrid(f, w('quarenta'));
  },
  ov: (f) => [{ k: 'label', text: '40 PINGUINS', t: f - w('quarenta') }, { k: 'sfx', text: 'POF!', t: f - w('quarenta'), x: 330, y: 820 }] });
// 7 "Essa é a patinação doméstica."
shot({ a: st(56), set: 'kitchen', env: 'room', light: kitchenLight,
  cam: (f) => { const a = 0.3 + (f - st(56)) * 0.006; return { pos: [-0.4 + Math.sin(a) * 4.2, 1.6, -0.6 + Math.cos(a) * 4.2], tgt: [-0.4, 0.5, -0.6], fov: 42 }; },
  act: (f) => { icePile(); K.ice.visible = true; penguinsSkate(f, st(56)); K.kid.root.position.set(1.6, 0, 0.8); LPpose(K.kid, { arms: 'cheer', face: 'happy', bob: 0.03 * Math.abs(Math.sin(f * 0.3)) }); fridgeIdle(K.fridge, f, 'happy'); },
  ov: (f) => [{ k: 'label', text: 'PATINAÇÃO DOMÉSTICA', t: f - w('patinação', 2) }, { k: 'sparkles', t: f, x: 540, y: 1000, r: 380, n: 9, seed: 9 }] });
// 8 "Mas os pinguins comem todo o peixe da casa."
shot({ a: st(61), set: 'kitchen', env: 'room', light: { c: [-1, 1, -3], span: 4 },
  cam: (f) => push({ pos: [-0.2, 1.6, -0.4], tgt: [-0.85, 1.1, -3.0], fov: 40 }, { pos: [-0.3, 1.55, -0.8], tgt: [-0.85, 1.1, -3.0], fov: 40 }, f, st(61), st(70)),
  act: (f) => {
    K.fish.forEach((fi, i) => { const s = popOut(f, w('comem') + i * 7, 5); fi.scale.setScalar(0.55 * s); fi.visible = s > 0; fi.position.x += 0.04 * Math.sin(f * 0.2 + i); fi.rotation.y = Math.sin(f * 0.1 + i) * 0.6; });
    K.kid.root.visible = false; K.fridge.g.visible = false;
    const pg = K.pengs[0]; pg.g.visible = true; pg.g.scale.setScalar(0.55); pg.g.position.set(-0.45, 0.96, -2.9); pg.g.rotation.y = -0.9;
    pg.body.rotation.x = f >= w('comem') && f < w('casa') + 8 ? 0.35 * Math.abs(Math.sin(f * 0.45)) : 0;
  },
  ov: (f) => [{ k: 'sfx', text: 'NHAC!', t: f - w('comem'), x: 330, y: 760, rot: -0.1 }, { k: 'mark', t: f - w('casa'), x: 760, y: 520, n: 3 }] });
// 9 "Então você pesca no aquário do vizinho com um guarda-chuva."
const kidFish = (f) => { K.kid2.root.position.set(-1.6, 0, 0.6); K.kid2.root.rotation.y = 2.36; };
shot({ a: st(70), set: 'garden', env: 'day', light: { c: [100, 1, 0], span: 7 },
  cam: (f) => push({ pos: [96.2, 2.4, 3.9], tgt: [99.8, 1.0, -1.0], fov: 42 }, { pos: [96.6, 2.3, 3.4], tgt: [99.8, 1.0, -1.0], fov: 42 }, f, st(70), st(80)),
  act: (f) => {
    kidFish(f); K.octo.g.visible = false; K.fridge2.g.visible = false; K.beret.visible = false;
    const sw = spring(f, w('guarda-chuva') + 2, 9);
    K.umbP.rotation.x = 0.9 - 1.3 * sw;
    LPpose(K.kid2, { arms: [[0.15, 1.2 - 0.5 * sw], [0.15, 1.2 - 0.5 * sw]], face: 'open', blink: blinkAt(f, 7), lean: 0.1 - 0.15 * sw });
    const fu = K.fishUp; const t = (f - w('guarda-chuva') - 4) / 30;
    if (t > 0) { const u = Math.min(t, 0.714); fu.visible = true; fu.position.set(lerp(0.6, -1.3, u * 1.4), 1.1 + 2.6 * u - 4.41 * u * u + 0.1, lerp(-1.2, 0.3, u * 1.4)); fu.rotation.z = u * 9; } else fu.visible = false;
    K.tfish.forEach((fi, i) => { fi.position.x += 0.25 * Math.sin(f * 0.05 + i * 2); fi.rotation.y = Math.cos(f * 0.05 + i * 2) > 0 ? 0 : Math.PI; });
  },
  ov: (f) => [{ k: 'speed', t: f, x: 700, y: 700, dir: -1, n: f > w('guarda-chuva') + 4 && f < w('guarda-chuva') + 20 ? 5 : 0 }] });
// 10 "Esse é o anzol meteorológico."
shot({ a: st(80), set: 'garden', env: 'day', light: { c: [100, 1, 0], span: 7 },
  cam: (f, lf, { world }) => { const k = ss(span(f, st(80), st(85))); return { pos: world(K.kid2.root, [-1.1, 1.55, 2.0 - 0.3 * k]), tgt: world(K.kid2.root, [0, 0.9, 0.35]), fov: 40 }; },
  act: (f, lf, { THREE }) => {
    kidFish(f); K.octo.g.visible = false; K.fridge2.g.visible = false;
    K.umbP.rotation.x = -0.4; LPpose(K.kid2, { arms: [[0.15, 0.7], [0.15, 0.7]], face: 'happy', blink: blinkAt(f, 8) });
    const fu = K.fishUp; fu.visible = true; K.kid2.root.updateMatrixWorld(true); const pW = K.umb.localToWorld(new THREE.Vector3(0, 0.98, 0));
    fu.position.copy(pW); fu.position.x -= GARDEN[0]; fu.position.y += 0.1 + 0.08 * Math.abs(Math.sin(f * 0.4)); fu.rotation.z = 0.4 * Math.sin(f * 0.5);
  },
  ov: (f, lf, { world }) => [{ k: 'label', text: 'ANZOL METEOROLÓGICO', t: f - w('anzol') }, { k: 'sparkles', t: f, at: world(K.fishUp, [0, 0, 0]), r: 220, n: 6, seed: 12 }] });
// 11 "Mas o vizinho é um polvo."
const octoBase = (f) => { K.octo.skull.material.color.set('#a35bd6'); K.octo.curl(f); };
shot({ a: st(85), set: 'garden', env: 'day', light: { c: [100, 1, 0], span: 7 },
  cam: (f) => push({ pos: [100.6, 1.6, 2.4], tgt: [100.6, 1.3, -1.4], fov: 42 }, { pos: [100.6, 1.65, 1.9], tgt: [100.6, 1.4, -1.4], fov: 42 }, f, st(85), st(91)),
  act: (f) => {
    octoBase(f); K.fridge2.g.visible = false; K.beret.visible = false; K.fishUp.visible = false;
    const up = spring(f, w('vizinho', 2), 12); K.octo.g.position.y = -0.1 + 1.0 * up; K.octo.face.set('neutral', blinkAt(f, 9), [0, -0.3]);
  },
  ov: (f, lf, { world }) => [{ k: 'mark', char: '!', t: f - w('polvo'), at: world(K.octo.head, [0, 0.95, 0]) }] });
// 12 "E ele fica furioso."
shot({ a: st(91), set: 'garden', env: 'day', light: { c: [100, 1, 0], span: 7 },
  cam: (f) => { const c = push({ pos: [100.6, 1.75, 0.6], tgt: [100.6, 1.65, -1.4], fov: 40 }, { pos: [100.6, 1.72, 0.35], tgt: [100.6, 1.65, -1.4], fov: 40 }, f, st(91), st(95)); const s = shake(f, w('furioso'), 0.05, 12); c.pos = [c.pos[0] + s[0], c.pos[1] + s[1], c.pos[2]]; c.roll = s[2]; return c; },
  act: (f, lf, { THREE }) => {
    const rage = ss(span(f, w('fica'), w('furioso') + 6)); K.octo.skull.material.color.set('#a35bd6').lerp(new THREE.Color('#e2453c'), rage);
    K.octo.curl(f * 2.2, 0.6); K.octo.face.set(rage > 0.4 ? 'angry' : 'neutral', false); K.fridge2.g.visible = false; K.beret.visible = false; K.fishUp.visible = false;
    K.octo.head.scale.setScalar(1 + 0.08 * rage + squashAt(f, w('furioso'), 0.12));
  },
  ov: (f) => [{ k: 'sfx', text: 'GRRR!', t: f - w('furioso'), x: 300, y: 480, rot: -0.12, color: '#ff6b5b' }] });
// 13 "Então você entrega a geladeira para ele."
shot({ a: st(95), set: 'garden', env: 'day', light: { c: [100, 1, 0], span: 8 },
  cam: (f) => push({ pos: [104.6, 3.1, 4.6], tgt: [99.9, 0.9, -0.3], fov: 42 }, { pos: [104.1, 2.9, 4.0], tgt: [99.9, 0.9, -0.3], fov: 42 }, f, st(95), st(102)),
  act: (f) => {
    octoBase(f); K.octo.skull.material.color.set('#e2453c'); K.octo.face.set('angry', false); K.beret.visible = false; K.fishUp.visible = false; K.umb.visible = false;
    const k = ss(span(f, w('entrega'), w('ele', 2) + 4)), x = lerp(-1.8, 0.2, k);
    K.fridge2.g.position.set(x + 0.7, 0, 0.1); K.fridge2.g.rotation.y = -0.5; K.fridge2.face.set('worried', blinkAt(f, 2));
    K.kid2.root.position.set(x - 0.2, 0, 0.85); K.kid2.root.rotation.y = 2.2;
    LPpose(K.kid2, { arms: 'fwd', lean: 0.35, walk: k > 0 && k < 1 ? f * 0.45 : undefined, face: 'angry', blink: blinkAt(f, 3) });
  },
  ov: () => [] });
// 14 "Agora o polvo fala francês."
shot({ a: st(102), set: 'garden', env: 'day', light: { c: [100, 1, 0], span: 7 },
  cam: (f) => push({ pos: [100.9, 1.8, 2.6], tgt: [100.6, 1.4, -1.0], fov: 42 }, { pos: [100.9, 1.75, 2.2], tgt: [100.6, 1.45, -1.0], fov: 42 }, f, st(102), st(107)),
  act: (f) => {
    octoBase(f); K.fishUp.visible = false; K.umb.visible = false; K.kid2.root.visible = false;
    const b = popIn(f, w('agora'), 8); K.beret.scale.setScalar(Math.max(0.001, b)); K.octo.face.set('happy', blinkAt(f, 4));
    if (f > w('fala') && f < w('francês') + 14) K.octo.face.mouth.scale.y *= 0.6 + 1.2 * talk(f);
    K.fridge2.g.position.set(2.3, 0, -0.3); K.fridge2.g.rotation.y = -0.5; K.fridge2.face.set('happy', blinkAt(f, 6));
  },
  ov: (f, lf, { world }) => [{ k: 'bubble', text: 'Oui oui, mon ami!', t: f - w('fala'), at: world(K.octo.head, [0, 1.0, 0]) }, { k: 'hearts', t: f - w('francês'), at: world(K.fridge2.g, [0, 2.0, 0.5]), n: 5 }] });
// 15 "Parabéns!"
shot({ a: st(107), set: 'kitchen', env: 'room', light: kitchenLight,
  cam: (f) => push({ pos: [1.4, 1.5, 2.6], tgt: [1.4, 1.1, -0.2], fov: 42 }, { pos: [1.4, 1.5, 2.0], tgt: [1.4, 1.15, -0.2], fov: 42 }, f, st(107), st(108)),
  act: (f) => { icePile(); K.ice.visible = true; K.fridge.g.visible = false; penguinsSkate(f, st(56)); K.kid.root.position.set(1.4, 0, 0.2); K.kid.root.rotation.y = 0; LPpose(K.kid, { arms: 'cheer', face: 'happy', jump: 0.12 * Math.abs(Math.sin((f - st(107)) * 0.28)) }); },
  ov: (f) => [{ k: 'label', text: 'PARABÉNS!', t: f - w('parabéns') }, { k: 'confetti', t: f - w('parabéns') + 4 }] });
// 16 "Você não tem geladeira, tem quarenta pinguins e um vizinho bilíngue."
shot({ a: st(108), set: 'kitchen', env: 'room', light: kitchenLight,
  cam: (f) => push({ pos: [0.6, 2.6, 4.2], tgt: [0.2, 0.7, -1.3], fov: 44 }, { pos: [0.4, 2.3, 3.5], tgt: [0.2, 0.7, -1.4], fov: 44 }, f, st(108), st(119)),
  act: (f) => { icePile(); K.ice.visible = true; K.fridge.g.visible = false; penguinsSkate(f, st(56)); K.kid.root.position.set(1.0, 0, -2.4); LPpose(K.kid, { arms: 'shrug', face: 'worried', blink: blinkAt(f, 1) }); },
  ov: (f) => [
    { k: 'tag', text: 'Geladeira', t: f - w(111), x: 540, y: 400, size: 46, strike: f >= w(111) + 8, rot: -0.03 },
    { k: 'tag', text: '40 pinguins', t: f - w(113), x: 540, y: 520, size: 46, rot: 0.02 },
    { k: 'tag', text: 'Vizinho bilíngue', t: f - w(117), x: 540, y: 640, size: 46, rot: -0.02 },
    { k: 'confetti', t: f - st(107) + 4 },
  ] });
// 17 CTA "Me segue agora, senão a geladeira volta."
shot({ a: st(119), set: 'end', env: 'cta', light: { c: [200, 1, 0], span: 4 },
  cam: (f) => push({ pos: [200, 1.25, 3.3], tgt: [200, 1.05, 0], fov: 40 }, { pos: [200, 1.3, 2.7], tgt: [200, 1.1, 0], fov: 40 }, f, st(119), st(126)),
  act: (f) => {
    const h = popIn(f, w('segue'), 9); K.hat.scale.setScalar(Math.max(0.001, h)); K.hat.position.y = 0.4 * (1 - h);
    LPpose(K.kid3, { arms: 'wave', face: f >= w('senão') ? 'smug' : 'open', blink: blinkAt(f, 2) }); K.kid3.armR.rotation.z -= 0.3 * Math.sin(f * 0.4);
    const v = ss(span(f, w('volta') - 10, w('volta') + 4)); K.mini.g.position.x = lerp(3.2, 1.25, v); K.mini.face.set('smug', blinkAt(f, 5));
  },
  ov: (f) => [{ k: 'cta', text: BRAND.follow, t: f - w('segue') }, { k: 'sparkles', t: f, x: 540, y: 560, r: 260, n: 7, seed: 21 }] });
// 18 "Porque..." -> back to the hook framing so the video loops
shot({ a: st(126), set: 'kitchen', env: 'room', light: kitchenLight,
  cam: (f) => push(HOOK0, HOOK1, f, st(126), TOTAL + 40),
  act: (f) => { kidIdle(K.kid, f, 1, { turn: 0.45 }); fridgeIdle(K.fridge, f, 'happy', { look: [-0.6, 0] }); },
  ov: () => [] });

// sound cues (tools/audio.mjs): frames + synth names
function cues() {
  return [
    { f: w('francês'), s: 'boing', g: 0.4 }, { f: w('tomada'), s: 'pop' }, { f: w('erro'), s: 'buzz' }, { f: w('abre'), s: 'whoosh', g: 0.4 }, { f: w('bonjour'), s: 'ding', g: 0.4 },
    ...Array.from({ length: 8 }, (_, i) => ({ f: w('chora') + i * 5, s: 'tick', g: 0.5 })), { f: w('vira'), s: 'magic', g: 0.4 }, { f: w('patinação') - 2, s: 'slideDown', g: 0.5 }, { f: w('patinação') + 6, s: 'thud' },
    ...Array.from({ length: 10 }, (_, i) => ({ f: w('quarenta') + i * 2, s: 'pop', g: 0.35 })), { f: w('patinação', 2), s: 'magic' }, { f: w('comem'), s: 'pop' }, { f: w('comem') + 7, s: 'pop' }, { f: w('comem') + 14, s: 'pop' },
    { f: w('guarda-chuva') + 2, s: 'whoosh', g: 0.7 }, { f: w('anzol'), s: 'magic' }, { f: w('vizinho', 2), s: 'slideUp' }, { f: w('polvo'), s: 'boing', g: 0.4 }, { f: w('furioso'), s: 'bum', g: 0.6 },
    { f: w('entrega'), s: 'step', g: 0.5 }, { f: w('entrega') + 8, s: 'step', g: 0.5 }, { f: w('entrega') + 16, s: 'step', g: 0.5 }, { f: w('agora'), s: 'pop' }, { f: w('francês', 2), s: 'ding', g: 0.4 },
    { f: w('parabéns'), s: 'fanfare', g: 0.8 }, { f: w(111) + 8, s: 'scratch', g: 0.4 }, { f: w(113), s: 'pop', g: 0.4 }, { f: w(117), s: 'pop', g: 0.4 }, { f: w('segue'), s: 'magic', g: 0.7 }, { f: w('volta'), s: 'whoosh', g: 0.5 },
    { f: st(126), s: 'whoosh', g: 0.4 },
  ];
}

export const STORY = {
  shots: SHOTS,
  brand: BRAND,
  build(api) { LPpose = api.LP.pose; build(api); },
  cues,
  music: { bpm: 116, root: 53, fanfareAt: w('parabéns') },
};
