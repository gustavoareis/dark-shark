import { PHRASES, WORDS, TOTAL } from './timing.js';
// Captions: 'none' | 'phrase' (whole sentence, pops in) | 'word' (one word at a time, reference style)
export const CAPTIONS = 'phrase';
// Story: pure functions of the frame. 30 fps, 990 frames (33 s).
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const eo = (t) => 1 - Math.pow(1 - clamp(t), 3);
const lv = (A, B, t) => A.map((a, i) => lerp(a, B[i], t));
const span = (f, a, b) => clamp((f - a) / (b - a));
function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

// captions = narration phrases
const CAPS = [
  [0, 58, 'Um homem vendeu a Torre Eiffel.'],
  [58, 114, 'Depois, tentou vender de novo.'],
  [114, 160, 'Paris, 1925.'],
  [160, 245, 'A torre está enferrujada e custa uma fortuna.'],
  [245, 340, 'Victor Lustig lê isso no jornal e tem uma ideia.'],
  [340, 465, 'Finge ser do governo e chama comerciantes de sucata para uma reunião secreta.'],
  [465, 510, 'A torre vai virar sucata.'],
  [510, 560, 'Sete mil toneladas de ferro.'],
  [560, 598, 'Um deles paga.'],
  [598, 665, 'E ainda dá uma propina, para garantir.'],
  [665, 730, 'Quando descobre o golpe, não chama a polícia.'],
  [730, 775, 'Tem vergonha demais.'],
  [775, 845, 'Então Lustig volta e faz tudo de novo.'],
  [845, 922, 'Mas não foi a torre que o levou para a prisão.'],
  [922, 990, 'Foi dinheiro falso.', true],
];

// camera from keys: [{f, pos, tgt, fov, roll, e:'ss'|'out'}]
function camKeys(K, f) {
  if (f <= K[0].f) return { ...K[0] };
  for (let i = 1; i < K.length; i++) {
    const a = K[i - 1], b = K[i];
    if (f <= b.f) {
      const t = (f - a.f) / (b.f - a.f), e = b.e === 'out' ? eo(t) : ss(t);
      return { pos: lv(a.pos, b.pos, e), tgt: lv(a.tgt, b.tgt, e), fov: lerp(a.fov, b.fov, e), roll: lerp(a.roll || 0, b.roll || 0, e) };
    }
  }
  return { ...K[K.length - 1] };
}
function kick(cam, f, f0, amp = 0.03) {
  const s = f - f0; if (s < 0 || s >= 7) return cam;
  const k = amp * (1 - s / 7) * (s % 2 ? 1 : -1);
  cam.pos = [cam.pos[0], cam.pos[1] + k, cam.pos[2]]; cam.roll = (cam.roll || 0) + k * 0.6; return cam;
}

// living cards
function idle(f, seed) { return { bob: 0.012 * Math.sin(f * 0.11 + seed * 2.1), roll: 0.016 * Math.sin(f * 0.07 + seed * 1.7) }; }
function blinkAt(f, seed) { return ((f + Math.floor(seed * 37)) % 89) < 4; }
function A(id, who, pos, f, seed, o = {}) {
  const i = idle(f, seed);
  return { id, who, pos, bob: i.bob + (o.bob || 0), roll: i.roll + (o.roll || 0), blink: o.blink ?? blinkAt(f, seed), face: o.face || 'neutral', arms: o.arms || ['hang', 'hang'], look: o.look || 0, prop: o.prop, stamped: o.stamped, blush: o.blush, walk: o.walk, squash: o.squash };
}
// spring: anticipation -> overshoot -> settle, 0..1 progress after f0
function spring(f, f0, dur = 10) { const t = (f - f0) / dur; if (t < 0) return 0; if (t > 3) return 1; return 1 - Math.exp(-4 * t) * Math.cos(7 * t); }

const ROOM = [1000, 0, 0], JAIL = [-1000, 0, 0];
const R = (x, y, z) => [ROOM[0] + x, ROOM[1] + y, ROOM[2] + z];
const J = (x, y, z) => [JAIL[0] + x, JAIL[1] + y, JAIL[2] + z];

// ---- shots ----
const L1 = [-0.22, 0, 95];
const CAFE = [30, 0, 110];
const S1end = { pos: [0.0, 1.05, 97.2], tgt: [-0.05, 1.58, 95], fov: 40 };

function roomDealers(f, variant, face, leanF) {
  const lean = leanF ? ss(span(f, leanF, leanF + 14)) : 0;
  const L = variant === 'a'
    ? [['d1', -1.1, -2.0], ['d3', -1.1, 0.0], ['d4', -1.1, 1.9], ['d2', 1.1, -1.1], ['poisson', 1.1, 1.0]]
    : [['d5', -1.1, -2.0], ['d2', -1.1, 0.0], ['d1', -1.1, 1.9], ['d4', 1.1, -1.1], ['d3', 1.1, 1.0]];
  return L.map(([who, x, z], k) => A(who + variant, who, R(x * (1 - lean * 0.12), 0, z), f, k + 3, {
    face: typeof face === 'function' ? face(who, k) : face, look: x < 0 ? 0.7 : -0.7, roll: lean * (x < 0 ? -0.06 : 0.06),
  }));
}
function lustigStamp(f, id, pos, seed, t0, extra = {}) {
  // holds the document, raises the stamp arm, slams down at t0
  const up = f >= t0 - 12 && f < t0, down = f >= t0 && f < t0 + 5;
  const arms = up ? ['hang', 'stamp'] : down ? ['hang', 'stampDown'] : ['hang', 'hang'];
  const sq = f >= t0 && f < t0 + 3 ? 0.05 : 0;
  return A(id, 'lustig', pos, f, seed, { prop: 'document', arms, stamped: f >= t0, squash: sq, ...extra });
}

const SHOTS = [
  { // S1 hook MCU in front of the tower
    a: 0, b: 114, set: 'paris', light: 'day', lf: { c: [0, 0, 80], span: 60 },
    cam: (f) => camKeys([{ f: 0, pos: [0.02, 1.05, 97.6], tgt: [-0.04, 1.56, 95], fov: 40 }, { f: 114, ...S1end }], f),
    dof: () => ({ focus: 2.4, amt: 5 }),
    actors: (f) => {
      const two = f >= 58; const pop = spring(f, 56, 8);
      return [A('lustig', 'lustig', L1, f, 1, { face: two ? 'sly' : 'smirk', arms: two ? ['hip', 'up2'] : ['hip', 'hip'], bob: two ? 0.04 * (1 - pop) : 0 })];
    },
    fx: (f) => f >= 60 && f < 80 ? [{ kind: 'sparkle', pos: [L1[0] + 0.55, 1.78, L1[2] + 0.1], size: 0.32 * spring(f, 60, 5), rot: f * 0.1 }] : [],
  },
  { // S2 pull back into the wide: rusty tower, money pouring out
    a: 114, b: 245, set: 'paris', light: 'day', lf: { c: [0, 30, 20], span: 150 },
    cam: (f) => camKeys([{ f: 114, ...S1end }, { f: 172, pos: [22, 16, 160], tgt: [0, 42, 0], fov: 46 }, { f: 245, pos: [15, 12, 136], tgt: [0, 50, 0], fov: 46 }], f),
    dof: (f) => ({ focus: 2.4, amt: 5 * (1 - span(f, 114, 140)) }),
    actors: (f) => [A('lustig', 'lustig', L1, f, 1, { face: 'smirk', arms: ['hip', 'hip'], look: 0 })],
    fx: (f) => {
      const out = [];
      for (let i = 0; i < 40; i++) {
        const b = 160 + i * 2; if (f < b) continue;
        const t = (f - b) / 30, y = 36 - 0.5 * 16 * t * t; if (y < 0.6) continue;
        const x = (hash(i) - 0.5) * 30 + (hash(i + 9) - 0.5) * 6 * t, z = 18.8 + hash(i + 3) * 3;
        out.push({ kind: 'coin', pos: [x, y, z], size: 2.4, sx: Math.cos(f * 0.35 + i), rot: 0 });
      }
      return out;
    },
  },
  { // S3 café: newspaper insert, tilt up, idea
    a: 245, b: 340, set: 'paris', light: 'day', lf: { c: CAFE, span: 10 },
    cam: (f) => camKeys([
      { f: 245, pos: [30.0, 1.2, 111.75], tgt: [30, 1.22, 110], fov: 36 },
      { f: 283, pos: [30.02, 1.22, 111.7], tgt: [30, 1.25, 110], fov: 36 },
      { f: 301, pos: [30.05, 1.5, 112.15], tgt: [30, 1.68, 110], fov: 38 },
      { f: 340, pos: [30.08, 1.55, 112.55], tgt: [30, 1.74, 110], fov: 38 }], f),
    dof: (f) => ({ focus: f < 290 ? 1.6 : 2.7, amt: 12 }),
    actors: (f) => {
      const face = f < 286 ? 'neutral' : f < 300 ? 'doubt' : f < 322 ? 'idea' : 'smirk';
      return [A('lustig', 'lustig', CAFE, f, 1, { prop: 'newspaper', arms: ['hold', 'hold'], face, look: f < 286 ? -0.4 : 0, bob: f >= 300 ? 0.03 * (1 - spring(f, 300, 8)) : 0 })];
    },
    fx: (f) => f >= 300 ? [{ kind: 'bulb', pos: [CAFE[0], 2.28 + 0.03 * Math.sin(f * 0.2), CAFE[2] + 0.05], size: 0.5 * spring(f, 300, 7), rot: 0.05 * Math.sin(f * 0.15) }] : [],
  },
  { // S4 hotel salon: the secret meeting, the stamp
    a: 340, b: 465, set: 'room', light: 'room', lf: { c: R(0, 1, -1), span: 9 },
    cam: (f) => kick(camKeys([{ f: 340, pos: R(1.5, 3.4, 8.4), tgt: R(0, 1.2, -1.4), fov: 40 }, { f: 465, pos: R(0.6, 2.9, 6.8), tgt: R(0, 1.4, -2.4), fov: 40 }], f), f, 398, 0.04),
    dof: () => ({ focus: 9, amt: 3 }),
    actors: (f) => [
      f < 352 ? A('lustig', 'lustig', R(0, 0, -3.5), f, 1, { face: 'smile', arms: ['hang', 'hang'] }) : lustigStamp(f, 'lustig', R(0, 0, -3.5), 1, 398, { face: f < 420 ? 'sly' : 'smirk' }),
      ...roomDealers(f, 'a', (who) => f < 420 ? 'doubt' : 'greedy', 420),
    ],
    fx: (f) => f >= 398 && f < 412 ? [{ kind: 'puff', pos: R(0.25, 0.95, -3.3), size: 0.45 + 0.04 * (f - 398), op: 1 - (f - 398) / 14 }] : [],
  },
  { // S5 the tower as scrap: crane up past the tags
    a: 465, b: 560, set: 'paris', light: 'day', lf: { c: [0, 40, 10], span: 80 },
    cam: (f) => camKeys([{ f: 465, pos: [10, 2.2, 74], tgt: [0, 26, 18], fov: 52 }, { f: 510, pos: [8, 22, 62], tgt: [0, 48, 12], fov: 50 }, { f: 560, pos: [4, 52, 44], tgt: [0, 64, 8], fov: 50 }], f),
    dof: () => null, actors: () => [], fx: () => [],
  },
  { // S6 the buyer pays, then slips a bribe
    a: 560, b: 665, set: 'room', light: 'room', lf: { c: R(0, 1, 3), span: 6 },
    cam: (f) => camKeys([{ f: 560, pos: R(0.05, 1.45, 8.0), tgt: R(0, 1.25, 3.3), fov: 38 }, { f: 600, pos: R(-0.05, 1.42, 7.6), tgt: R(0, 1.25, 3.3), fov: 38 }, { f: 622, pos: R(0.2, 1.25, 6.0), tgt: R(0.22, 1.15, 3.6), fov: 38 }, { f: 665, pos: R(0.24, 1.22, 5.7), tgt: R(0.22, 1.15, 3.6), fov: 38 }], f),
    dof: (f) => ({ focus: f < 610 ? 4.6 : 2.3, amt: 10 }),
    actors: (f) => {
      const brief = f >= 566 && f < 598, env = f >= 600;
      return [
        A('poisson', 'poisson', R(-0.45, 0, 3.7), f, 2, { face: env ? 'sly' : brief ? 'smile' : 'greedy', arms: brief || env ? ['hang', 'give'] : ['hang', 'hang'], prop: brief ? 'briefcase' : env ? 'envelope' : null, look: env ? 1 : 0.5 }),
        A('lustig', 'lustig', R(0.45, 0, 2.9), f, 1, { face: f < 580 ? 'smile' : f < 600 ? 'greedy' : 'grin', look: -0.8, arms: ['hip', 'hang'] }),
      ];
    },
    fx: (f) => f >= 606 && f < 640 ? [{ kind: 'sparkle', pos: R(0.2, 1.4, 3.85), size: 0.18 * spring(f, 606, 5) * (1 - span(f, 630, 640)), rot: f * 0.12 }] : [],
  },
  { // S7 the buyer discovers the scam, too ashamed to report it
    a: 665, b: 775, set: 'paris', light: 'golden', lf: { c: [-19, 1, 45], span: 12 },
    cam: (f) => kick(camKeys([{ f: 665, pos: [-18.95, 1.3, 49.9], tgt: [-18.75, 1.5, 44.4], fov: 40 }, { f: 728, pos: [-18.85, 1.35, 49.3], tgt: [-18.75, 1.5, 44.4], fov: 40 }, { f: 748, pos: [-19.0, 1.55, 47.0], tgt: [-18.95, 1.55, 44.6], fov: 38 }, { f: 775, pos: [-19.0, 1.58, 46.75], tgt: [-18.95, 1.56, 44.6], fov: 38 }], f), f, 672, 0.03),
    dof: (f) => ({ focus: f < 728 ? 4.6 : 2.3, amt: 9 }),
    actors: (f) => {
      const wt = span(f, 690, 716), x = lerp(-19.3, -18.95, ss(wt)), z = lerp(45, 44.6, ss(wt));
      const shame = f >= 730;
      return [A('poisson', 'poisson', [x, 0, z], f, 2, {
        face: f < 672 ? 'neutral' : f < 690 ? 'shock' : shame ? 'embarrassed' : 'worried',
        prop: shame ? null : 'document', arms: shame ? ['face', 'face'] : ['hold', 'hold'], look: f < 690 ? 0 : f < 718 ? 1 : 0,
        walk: f >= 690 && f < 716 ? f * 0.55 : 0, bob: f >= 690 && f < 716 ? Math.abs(Math.sin(f * 0.55)) * 0.05 : 0,
        blush: shame ? 1.6 * ss(span(f, 730, 748)) : 0,
      })];
    },
    fx: (f) => {
      const o = [];
      if (f >= 672 && f < 712) o.push({ kind: 'question', pos: [-19.3, 2.55, 45.05], size: 0.55 * spring(f, 672, 6), rot: 0.1 * Math.sin(f * 0.3) });
      if (f >= 738) for (const s of [-1, 1]) { const t = ((f - 738 + (s > 0 ? 9 : 0)) % 18) / 18; o.push({ kind: 'sweat', pos: [-18.95 + s * 0.62, 2.05 - t * 0.35, 44.65], size: 0.2, op: 1 - t }); }
      return o;
    },
  },
  { // S8 white flash: he does it all again
    a: 775, b: 845, set: 'room', light: 'room', lf: { c: R(0, 1, -1), span: 9 },
    cam: (f) => kick(camKeys([{ f: 775, pos: R(-1.8, 2.6, 5.6), tgt: R(-0.4, 1.4, -2), fov: 40 }, { f: 793, pos: R(0.9, 2.5, 5.2), tgt: R(0, 1.5, -2.8), fov: 40, e: 'out' }, { f: 845, pos: R(0.5, 2.25, 4.4), tgt: R(0, 1.6, -3.0), fov: 40 }], f), f, 808, 0.04),
    dof: () => ({ focus: 8, amt: 3 }),
    actors: (f) => [
      f < 818 ? lustigStamp(f, 'lustig', R(0, 0, -3.5), 1, 808, { face: 'sly' }) : A('lustig', 'lustig', R(0, 0, -3.5), f, 1, { face: 'grin', arms: ['hip', 'up2'], bob: 0.04 * (1 - spring(f, 818, 8)) }),
      ...roomDealers(f, 'b', 'greedy', 790),
    ],
    fx: (f) => f >= 808 && f < 820 ? [{ kind: 'puff', pos: R(0.25, 0.95, -3.3), size: 0.45 + 0.04 * (f - 808), op: 1 - (f - 808) / 12 }] : [],
  },
  { // S9 sting: jail at night, fake money rains on the last words
    a: 845, b: 990, set: 'jail', light: 'night', lf: { c: J(0, 1, 0), span: 6 },
    cam: (f) => kick(camKeys([{ f: 845, pos: J(0, 1.45, 6.2), tgt: J(0, 1.4, -0.6), fov: 40 }, { f: 918, pos: J(-0.02, 1.5, 2.7), tgt: J(0, 1.5, -0.6), fov: 40, roll: 0.055 }, { f: 962, pos: J(0, 1.48, 0.95), tgt: J(0, 1.42, -0.6), fov: 40, roll: 0.02 }, { f: 990, pos: J(0, 1.47, 0.82), tgt: J(0, 1.42, -0.6), fov: 40, roll: 0.01 }], f), f, 922, 0.035),
    dof: (f) => ({ focus: f < 918 ? 6.2 - 3.4 * ss(span(f, 845, 918)) : 1.55, amt: 9 }),
    actors: (f) => {
      const face = f < 880 ? 'sad' : f < 922 ? 'doubt' : f < 940 ? 'shock' : 'sly';
      return [A('lustig', 'lustig', J(0, 0, -0.6), f, 1, { face, arms: f >= 948 ? ['shrug', 'shrug'] : ['hang', 'hang'], look: f >= 880 && f < 922 ? 0.6 : 0 })];
    },
    fx: (f) => {
      const o = [];
      for (let i = 0; i < 14; i++) {
        const b = 920 + i * 1.5; if (f < b) continue;
        const t = (f - b) / 30, x = (hash(i) - 0.5) * 2.4, z = -1.4 + hash(i + 5) * 1.6;
        const y = Math.max(0.03, 3.6 - t * 2.6);
        if (y <= 0.03) o.push({ kind: 'fakebill', pos: J(x, 0.03 + i * 0.002, z), size: 0.22, face: [-Math.PI / 2, 0, hash(i + 2) * 3] });
        else o.push({ kind: 'fakebill', pos: J(x + Math.sin(f * 0.25 + i) * 0.15, y, z), size: 0.22, sx: Math.cos(f * 0.2 + i), rot: Math.sin(f * 0.18 + i) * 0.5 });
      }
      if (f >= 924) { const t = span(f, 924, 968); o.push({ kind: 'fakebill', pos: J(0.3 + Math.sin(f * 0.12) * 0.05, lerp(2.0, 1.22, ss(t)), 0.2), size: 0.22, sx: 1, rot: 0.25 * Math.sin(f * 0.1) * (1 - t) - 0.08 }); }
      return o;
    },
  },
];

function shotAt(f) { for (const s of SHOTS) if (f >= s.a && f < s.b) return s; return SHOTS[SHOTS.length - 1]; }

// crossfades (old frames): the incoming shot fades in over the outgoing one, which keeps moving
const XFADE = [245, 340, 465, 560, 665];
const XF_LEN = 7;
function stateOf(s, f) {
  return { f, set: s.set, light: s.light, lightFocus: s.lf, cam: s.cam(f), dof: s.dof(f), actors: s.actors(f), fx: s.fx(f), flash: 0 };
}
function frameOld(f) {
  const s = shotAt(f);
  const xc = XFADE.find((c) => f >= c && f < c + XF_LEN);
  const xfade = xc !== undefined ? { alpha: ss((f - xc + 1) / (XF_LEN + 1)), from: stateOf(shotAt(xc - 1), f) } : null;
  const cap = CAPS.find((c) => f >= c[0] && f < c[1]);
  return {
    f, xfade, set: s.set, light: s.light, lightFocus: s.lf,
    cam: s.cam(f), dof: s.dof(f), actors: s.actors(f), fx: s.fx(f),
    flash: f >= 775 && f < 781 ? 1 - (f - 775) / 6 : 0,
    caption: cap ? { text: cap[2], t: f - cap[0], hl: cap[3] } : null,
  };
}

function world(f, anim) {
  anim.water.offset.x = f * 0.0016;
  anim.flag.rotation.y = 0.25 * Math.sin(f * 0.21);
  anim.tag1.visible = f >= 440 && f < 560;
  anim.tag1.rotation.z = 0.08 * Math.sin(f * 0.09);
  anim.tag2.visible = f >= 506 && f < 560;
  const drop = spring(f, 506, 8);
  anim.tag2.scale.set(1, Math.max(0.01, drop), 1);
  anim.tag2.rotation.z = 0.12 * Math.sin(f * 0.11 + 1) * (1 - 0.5 * drop);
  anim.banner.visible = f < 245;
  anim.chand.rotation.z = 0.015 * Math.sin(f * 0.05);
}

// ---- time warp: picture timed to the voiceover (old phrase starts -> voice phrase starts) ----
const OLD = [0, 58, 114, 160, 245, 340, 465, 510, 560, 598, 665, 730, 775, 845, 922, 990];
const NEW = [...PHRASES.map((p) => p.a), TOTAL]; // from tools/timing.mjs
export function warp(g) { // new frame -> old frame
  for (let i = 1; i < NEW.length; i++) if (g <= NEW[i]) return OLD[i - 1] + (g - NEW[i - 1]) * (OLD[i] - OLD[i - 1]) / (NEW[i] - NEW[i - 1]);
  return OLD[OLD.length - 1];
}
export function unwarp(f) { // old frame -> new frame
  for (let i = 1; i < OLD.length; i++) if (f <= OLD[i]) return NEW[i - 1] + (f - OLD[i - 1]) * (NEW[i] - NEW[i - 1]) / (OLD[i] - OLD[i - 1]);
  return NEW[NEW.length - 1];
}
function captionAt(g) {
  if (CAPTIONS === 'none') return null;
  if (CAPTIONS === 'word') {
    const i = WORDS.findIndex((w, k) => g >= w.a && g < (k + 1 < WORDS.length ? WORDS[k + 1].a : TOTAL));
    return i >= 0 ? { text: WORDS[i].w.replace(/[.,!?]$/, ''), t: g - WORDS[i].a, word: true } : null;
  }
  const i = PHRASES.findIndex((p) => g >= p.a && g < p.b);
  return i >= 0 ? { text: PHRASES[i].text, t: g - PHRASES[i].a, hl: i === PHRASES.length - 1 } : null;
}
const frame = (g) => ({ ...frameOld(warp(g)), caption: captionAt(g) });
const worldNew = (g, anim) => world(warp(g), anim);
export const STORY = { total: TOTAL, frame, world, SHOTS, CAPS }; // world() takes the story (old) frame: S.f
