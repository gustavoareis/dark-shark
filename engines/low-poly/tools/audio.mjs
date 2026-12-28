// node tools/audio.mjs  ->  out/music.wav + out/sfx.wav (44.1 kHz stereo 16-bit stems)
// Music: a light, bouncy comedy bed (marimba plucks, staccato bass, soft brushes) that loops under the whole voice,
// with a short fanfare at STORY.music.fanfareAt (the "PARABÉNS!" beat). SFX: synthesized from STORY.cues
// ([{f, s:'pop'|'whoosh'|..., g?, pan?}], frames at 30 fps). Levels are set later by mix.mjs.
import fs from 'node:fs';
import { STORY } from '../web/story.js';
import { TOTAL } from '../web/timing.js';
const SR = 44100, FPS = 30, DUR = TOTAL / FPS, N = Math.ceil(DUR * SR) + SR;
const T = (f) => f / FPS;
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const stem = () => [new Float32Array(N), new Float32Array(N)];
function add(buf, t0, dur, fn, gain = 1, pan = 0) {
  const i0 = Math.floor(t0 * SR), n = Math.floor(dur * SR);
  const gl = gain * Math.sqrt((1 - pan) / 2), gr = gain * Math.sqrt((1 + pan) / 2);
  for (let i = 0; i < n && i0 + i < N; i++) { if (i0 + i < 0) continue; const v = fn(i / SR, i); buf[0][i0 + i] += v * gl; buf[1][i0 + i] += v * gr; }
}
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));
function lp(fn, cut) { let y = 0; const k = 1 - Math.exp(-2 * Math.PI * cut / SR); return (t, i) => (y += k * (fn(t, i) - y)); }
function hp(fn, cut) { let y = 0, x0 = 0; const a = 1 / (1 + 2 * Math.PI * cut / SR); return (t, i) => { const x = fn(t, i); y = a * (y + x - x0); x0 = x; return y; }; }
const sine = (f) => (t) => Math.sin(2 * Math.PI * f * t);

// ---------- music ----------
const MU = { bpm: 112, root: 53, ...(STORY.music || {}) };   // root 53 = F3
const music = stem();
const BEAT = 60 / MU.bpm, BAR = BEAT * 4;
const PROG = MU.prog || [[0, [0, 4, 7]], [-3, [-3, 0, 4]], [5, [5, 9, 12]], [7, [7, 11, 14]]]; // I vi IV V (semitones from root)
const MEL = MU.melody || [[12, 0, 16, 0, 14, 12, 0, 9], [12, 0, 0, 16, 19, 0, 16, 0], [17, 0, 16, 0, 14, 0, 12, 0], [14, 0, 11, 0, 7, 0, 0, 0],
  [12, 0, 16, 0, 19, 0, 21, 19], [16, 0, 12, 0, 9, 0, 0, 0], [17, 16, 14, 0, 12, 0, 14, 0], [11, 0, 14, 0, 12, 0, 0, 0]];
const mar = (n, t) => (Math.sin(2 * Math.PI * mtof(n) * t) + 0.25 * Math.sin(2 * Math.PI * mtof(n) * 4 * t) * Math.exp(-t * 30)) * env(t, 0.002, 0.16);
const END = MU.stopAt !== undefined ? T(MU.stopAt) : DUR;
for (let bar = 0; bar * BAR < END; bar++) {
  const t0 = bar * BAR, [r, ch] = PROG[bar % PROG.length];
  for (let b = 0; b < 4; b++) {
    const tb = t0 + b * BEAT; if (tb >= END) break;
    add(music, tb, 0.3, lp((t) => (((mtof(MU.root - 12 + r + (b % 2 ? 7 : 0)) * t) % 1) * 2 - 1) * env(t, 0.003, 0.09), 700), 0.38, -0.05);        // staccato bass
    if (b % 2 === 0) add(music, tb, 0.2, (t) => Math.sin(2 * Math.PI * (55 + 70 * Math.exp(-t * 35)) * t) * env(t, 0.002, 0.07), 0.35);             // soft kick
    if (b % 2 === 1) { seed = bar * 9 + b; add(music, tb, 0.15, hp(() => rnd(), 2500), 0, 0); add(music, tb, 0.14, (t) => rnd() * env(t, 0.002, 0.04), 0.1, 0.15); } // brush
    seed = bar * 31 + b; add(music, tb + BEAT / 2, 0.05, (t) => rnd() * env(t, 0.001, 0.012), 0.05, 0.3);                                                // hat tick
    for (const [k, n] of ch.entries()) add(music, tb + BEAT / 2, 0.25, (t) => mar(MU.root + 12 + r * 0 + n, t), 0.07, (k - 1) * 0.35);             // off-beat chord plucks
  }
  MEL[bar % MEL.length].forEach((n, k) => { if (!n) return; const tn = t0 + k * BEAT / 2; if (tn < END) add(music, tn, 0.4, (t) => mar(MU.root + 12 + n, t), 0.16, 0.2); });
}
if (END < DUR) add(music, END, DUR - END, (t) => (Math.sin(2 * Math.PI * mtof(MU.root - 12) * t) + 0.5 * Math.sin(2 * Math.PI * mtof(MU.root - 5) * t)) * Math.min(1, t * 3) * Math.min(1, (DUR - END - t) * 3), 0.12);
if (MU.fanfareAt !== undefined) {   // ta-da: three rising brass notes + chord
  const tf = T(MU.fanfareAt), brass = (n, d) => lp((t) => (((mtof(n) * t) % 1) * 2 - 1 + 0.5 * (((mtof(n) * 2.001 * t) % 1) * 2 - 1)) * Math.min(1, t * 40) * Math.min(1, (d - t) * 12), 2400);
  [[0, 0.12, 60], [0.13, 0.12, 64], [0.26, 0.7, 67]].forEach(([dt, d, n]) => add(music, tf + dt, d, brass(n + MU.root - 53, d), 0.12, 0));
  [64, 67, 72].forEach((n) => add(music, tf + 0.26, 0.7, brass(n + MU.root - 53, 0.7), 0.06, 0));
}
// fade the very end
for (const c of music) { const n0 = Math.floor((DUR - 0.4) * SR); for (let i = n0; i < N; i++) c[i] *= Math.max(0, 1 - (i - n0) / (0.4 * SR)); }

// ---------- sfx library ----------
const sfx = stem();
const S = {
  pop: (t0, g) => { add(sfx, t0, 0.14, (t) => Math.sin(2 * Math.PI * (380 + 1500 * t) * t) * env(t, 0.001, 0.035), g); seed = 7; add(sfx, t0, 0.02, (t) => rnd() * env(t, 0.0005, 0.004), g * 0.4); },
  whoosh: (t0, g, d = 0.5) => { seed = Math.floor(t0 * 100); add(sfx, t0, d, lp((t) => rnd() * Math.sin(Math.PI * t / d) ** 2, 1100), g * 1.6); },
  toc: (t0, g) => { for (const dt of [0, 0.13]) add(sfx, t0 + dt, 0.09, (t) => (Math.sin(2 * Math.PI * 520 * t) * 0.7 + Math.sin(2 * Math.PI * 1170 * t) * 0.3) * env(t, 0.0005, 0.018), g); },
  ding: (t0, g, n = 88) => add(sfx, t0, 1.2, (t) => (Math.sin(2 * Math.PI * mtof(n) * t) + 0.35 * Math.sin(2 * Math.PI * mtof(n) * 2.76 * t) * Math.exp(-t * 6)) * env(t, 0.001, 0.35), g),
  magic: (t0, g) => [84, 88, 91, 96, 100].forEach((n, i) => add(sfx, t0 + i * 0.05, 0.6, (t) => Math.sin(2 * Math.PI * mtof(n) * t) * env(t, 0.001, 0.15), g * 0.45, (i - 2) * 0.25)),
  boing: (t0, g) => add(sfx, t0, 0.5, (t) => Math.sin(2 * Math.PI * (200 + 150 * Math.sin(t * 34) * Math.exp(-t * 5)) * t) * env(t, 0.002, 0.18), g),
  bum: (t0, g) => { add(sfx, t0, 1.6, (t) => Math.sin(2 * Math.PI * (40 + 60 * Math.exp(-t * 8)) * t) * env(t, 0.002, 0.45), g); seed = 3; add(sfx, t0, 1.0, lp((t) => rnd() * env(t, 0.002, 0.25), 900), g * 1.2); },
  crash: (t0, g) => { seed = 11; add(sfx, t0, 0.9, (t) => rnd() * env(t, 0.001, 0.2), g * 0.5); [523, 787, 1210, 1650].forEach((fr) => add(sfx, t0 + Math.random() * 0.05, 0.6, (t) => Math.sin(2 * Math.PI * fr * t) * env(t, 0.001, 0.12), g * 0.18)); },
  thud: (t0, g) => add(sfx, t0, 0.3, (t) => Math.sin(2 * Math.PI * (70 + 90 * Math.exp(-t * 40)) * t) * env(t, 0.001, 0.08), g),
  slideUp: (t0, g, d = 0.45) => add(sfx, t0, d, (t) => Math.sin(2 * Math.PI * (500 * t + 900 * t * t / d)) * Math.sin(Math.PI * t / d), g * 0.6),
  slideDown: (t0, g, d = 0.45) => add(sfx, t0, d, (t) => Math.sin(2 * Math.PI * (1400 * t - 900 * t * t / d)) * Math.sin(Math.PI * t / d), g * 0.6),
  zip: (t0, g, d = 0.6) => { let ph = 0; add(sfx, t0, d, (t) => { ph += (300 + 2600 * t / d) / SR; return (((ph * 8) % 1) * 2 - 1) * 0.3 * Math.sin(Math.PI * t / d) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 30 * t)); }, g); },
  rewind: (t0, g, d = 0.6) => { let ph = 0; add(sfx, t0, d, (t) => { ph += (2600 - 2200 * t / d) / SR; return (((ph * 8) % 1) * 2 - 1) * 0.3 * Math.sin(Math.PI * t / d); }, g); },
  tick: (t0, g) => add(sfx, t0, 0.04, (t) => Math.sin(2 * Math.PI * 2400 * t) * env(t, 0.0005, 0.006), g),
  fanfare: (t0, g) => { S.magic(t0, g * 0.8); S.pop(t0 + 0.02, g * 0.6); seed = 5; for (let k = 0; k < 10; k++) add(sfx, t0 + 0.05 + k * 0.045, 0.03, (t) => rnd() * env(t, 0.0005, 0.006), g * 0.25, ((k % 5) - 2) * 0.3); },
  buzz: (t0, g) => add(sfx, t0, 0.35, lp((t) => ((Math.floor(t * 130 * 2) % 2) * 2 - 1) * Math.min(1, (0.35 - t) * 20), 1800), g * 0.5),
  ping: (t0, g) => { add(sfx, t0, 0.3, (t) => Math.sin(2 * Math.PI * 1320 * t) * env(t, 0.001, 0.08), g * 0.6); add(sfx, t0 + 0.1, 0.4, (t) => Math.sin(2 * Math.PI * 1760 * t) * env(t, 0.001, 0.12), g * 0.6); },
  scratch: (t0, g) => { seed = 17; add(sfx, t0, 0.35, hp((t) => rnd() * Math.sin(2 * Math.PI * 9 * t) ** 2, 800), g * 0.9); },
  squeak: (t0, g) => add(sfx, t0, 0.18, (t) => Math.sin(2 * Math.PI * (1800 + 900 * Math.sin(t * 30)) * t) * env(t, 0.005, 0.06), g * 0.5),
  roll: (t0, g, d = 1.0) => { seed = 23; for (let k = 0; k * 0.045 < d; k++) add(sfx, t0 + k * 0.045, 0.05, (t) => rnd() * env(t, 0.0005, 0.015), g * (0.3 + 0.7 * k * 0.045 / d)); },
  splash: (t0, g) => { seed = 29; add(sfx, t0, 0.7, hp((t) => rnd() * env(t, 0.005, 0.18), 1200), g); },
  type: (t0, g, d = 0.6) => { seed = 31; for (let k = 0; k * 0.07 < d; k++) add(sfx, t0 + k * 0.07 + Math.abs(rnd()) * 0.02, 0.02, (t) => rnd() * env(t, 0.0003, 0.004), g * 0.5); },
  step: (t0, g) => { seed = Math.floor(t0 * 1000); add(sfx, t0, 0.08, lp((t) => rnd() * env(t, 0.001, 0.02), 1400), g * 0.6); },
};
const cues = typeof STORY.cues === 'function' ? STORY.cues() : STORY.cues || [];
for (const c of cues) { const fn = S[c.s]; if (!fn) { console.warn('unknown sfx', c.s); continue; } fn(T(c.f), c.g ?? 0.6, c.d); }

// ---------- write ----------
function writeWav(path, buf) {
  const n = Math.ceil(DUR * SR), data = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) data.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(buf[c][i] * 32767))), i * 4 + c * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(path, Buffer.concat([h, data]));
}
const peak = (b) => { let p = 0; for (const c of b) for (const v of c) p = Math.max(p, Math.abs(v)); return p || 1; };
for (const [b, target] of [[music, 0.5], [sfx, 0.7]]) { const p = peak(b); for (const c of b) for (let i = 0; i < N; i++) c[i] *= target / p; }
fs.mkdirSync('out', { recursive: true });
writeWav('out/music.wav', music); writeWav('out/sfx.wav', sfx);
console.log(`stems written: ${DUR.toFixed(2)} s, ${cues.length} sfx cues`);
