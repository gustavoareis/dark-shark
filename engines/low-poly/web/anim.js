// Motion helpers + word lookups. All pure functions of the frame number (30 fps).
import { WORDS, PHRASES, TOTAL, FPS } from './timing.js';
export { WORDS, PHRASES, TOTAL, FPS };

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const lv = (A, B, t) => A.map((a, i) => lerp(a, B[i], t));
export const span = (f, a, b) => clamp((f - a) / (b - a));
export const ss = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };   // smootherstep
export const eo = (t) => 1 - Math.pow(1 - clamp(t), 3);                                    // ease out
export const ei = (t) => Math.pow(clamp(t), 3);                                            // ease in
export const backOut = (x) => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

// pop-in scale: 0 before f0, overshoots ~10 % and settles over d frames (objects appearing "POF!")
export const popIn = (f, f0, d = 8) => (f < f0 ? 0 : backOut((f - f0) / d));
// pop-out: 1 until f0, then shrinks to 0 in d frames
export const popOut = (f, f0, d = 6) => (f < f0 ? 1 : 1 - eo((f - f0) / d));
// spring 0..1 with overshoot and settle (actions: anticipation is up to the caller)
export function spring(f, f0, dur = 10) { const t = (f - f0) / dur; if (t < 0) return 0; if (t > 3) return 1; return 1 - Math.exp(-4 * t) * Math.cos(7 * t); }
// squash on impact: returns squash amount (0..amp) for a few frames after f0
export const squashAt = (f, f0, amp = 0.18, d = 8) => (f < f0 || f > f0 + d ? 0 : amp * Math.sin(((f - f0) / d) * Math.PI) * (1 - (f - f0) / d));
// living idle: breathing bob + tiny sway, never frozen
export const idle = (f, seed = 0) => ({ bob: 0.008 * Math.sin(f * 0.12 + seed * 2.1), sway: 0.02 * Math.sin(f * 0.05 + seed), tilt: 0.03 * Math.sin(f * 0.043 + seed * 3) });
export const blinkAt = (f, seed = 0) => ((f + Math.floor(seed * 37)) % 97) < 3;
export const walkPhase = (f, f0, speed = 0.42) => (f - f0) * speed;
// shake for impacts: returns [dx, dy, droll]
export function shake(f, f0, amp = 0.06, d = 9) { const s = f - f0; if (s < 0 || s >= d) return [0, 0, 0]; const k = amp * (1 - s / d); return [k * (s % 2 ? 1 : -1), k * 0.6 * (s % 3 - 1), k * 0.4 * (s % 2 ? -1 : 1)]; }

// camera from keys: [{f, pos:[x,y,z], tgt:[x,y,z], fov, roll, e:'ss'|'out'|'in'|'lin'}]
export function camKeys(K, f) {
  if (f <= K[0].f) return { pos: K[0].pos, tgt: K[0].tgt, fov: K[0].fov ?? 40, roll: K[0].roll || 0 };
  for (let i = 1; i < K.length; i++) {
    const a = K[i - 1], b = K[i];
    if (f <= b.f) {
      const t = (f - a.f) / Math.max(1, b.f - a.f), e = b.e === 'out' ? eo(t) : b.e === 'in' ? ei(t) : b.e === 'lin' ? clamp(t) : ss(t);
      return { pos: lv(a.pos, b.pos, e), tgt: lv(a.tgt, b.tgt, e), fov: lerp(a.fov ?? 40, b.fov ?? 40, e), roll: lerp(a.roll || 0, b.roll || 0, e) };
    }
  }
  const L = K[K.length - 1]; return { pos: L.pos, tgt: L.tgt, fov: L.fov ?? 40, roll: L.roll || 0 };
}
// slow push-in between two framings over the whole shot (the reference default: every shot creeps)
export const push = (a, b, f, f0, f1, e = 'ss') => camKeys([{ f: f0, ...a }, { f: f1, e, ...b }], f);

// ---------- words ----------
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
// index of the first word equal to `text` (accents/case ignored) at or after word index `from`
export function wi(text, from = 0) { const n = norm(text); for (let i = from; i < WORDS.length; i++) if (norm(WORDS[i].w) === n) return i; throw new Error(`word "${text}" not found after #${from}`); }
// start frame of a word: w(3) by index, w('usina') by text, w('usina', 2) = second occurrence
export function w(x, nth = 1) { if (typeof x === 'number') return WORDS[clamp(x, 0, WORDS.length - 1)].a; let i = -1; for (let k = 0; k < nth; k++) i = wi(x, i + 1); return WORDS[i].a; }
export const wEnd = (x, nth = 1) => { if (typeof x === 'number') return WORDS[x].b; let i = -1; for (let k = 0; k < nth; k++) i = wi(x, i + 1); return WORDS[i].b; };
// start frame of phrase i (sentence/clause as split by timing.mjs)
export const p = (i) => PHRASES[clamp(i, 0, PHRASES.length - 1)].a;
// current caption word at frame f (persists through pauses until the next word)
export function wordAt(f) { let cur = null; for (const x of WORDS) { if (x.a <= f) cur = x; else break; } return cur; }
