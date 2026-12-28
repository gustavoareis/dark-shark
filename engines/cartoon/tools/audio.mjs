// Synth stems: out/music.wav and out/sfx.wav (44.1 kHz stereo). Cues in frames/30.
import fs from 'node:fs';
import { unwarp } from '../web/story.js';
import { TOTAL } from '../web/timing.js';
const SR = 44100, FPS = 30, DUR = TOTAL / FPS;
const N = Math.ceil(DUR * SR);
const T = (f) => unwarp(f) / FPS;
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function stem() { return [new Float32Array(N), new Float32Array(N)]; }
function addVoice(buf, t0, dur, fn, gain = 1, pan = 0) {
  const i0 = Math.floor(t0 * SR), n = Math.floor(dur * SR);
  const gl = gain * Math.sqrt((1 - pan) / 2), gr = gain * Math.sqrt((1 + pan) / 2);
  for (let i = 0; i < n && i0 + i < N; i++) { if (i0 + i < 0) continue; const v = fn(i / SR, i); buf[0][i0 + i] += v * gl; buf[1][i0 + i] += v * gr; }
}
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));
// one-pole lowpass helper on a generated signal
function lp(fn, cut) { let y = 0; const k = 1 - Math.exp(-2 * Math.PI * cut / SR); return (t, i) => (y += k * (fn(t, i) - y)); }

// ---------- music: sneaky 1920s pizzicato march, 132 bpm ----------
const music = stem();
const BPM = 132, BEAT = 60 / BPM, BAR = BEAT * 4;
const STOP = T(845);
const chords = [[48, [60, 63, 67]], [44, [60, 63, 68]], [41, [60, 65, 68]], [43, [59, 62, 65, 67]]]; // Cm Ab Fm G7
const melody = [ // eighth notes per bar (midi, 0 = rest)
  [72, 0, 75, 0, 74, 72, 71, 0], [72, 0, 68, 0, 67, 0, 0, 0], [65, 0, 68, 72, 71, 0, 68, 0], [67, 0, 71, 0, 74, 0, 77, 0],
  [79, 0, 77, 75, 74, 0, 72, 0], [75, 0, 72, 0, 68, 0, 0, 0], [68, 72, 77, 0, 75, 74, 72, 0], [71, 0, 67, 0, 74, 0, 0, 0],
];
for (let bar = 0; bar * BAR < STOP; bar++) {
  const t0 = bar * BAR, [root, ch] = chords[bar % 4];
  for (let b = 0; b < 4; b++) {
    const tb = t0 + b * BEAT; if (tb >= STOP) break;
    // kick on 1 & 3
    if (b % 2 === 0) addVoice(music, tb, 0.25, (t) => Math.sin(2 * Math.PI * (50 + 90 * Math.exp(-t * 30)) * t) * env(t, 0.002, 0.08), 0.55);
    // brushed snare on 2 & 4
    if (b % 2 === 1) { seed = bar * 7 + b; addVoice(music, tb, 0.2, lp(() => rnd(), 5000), 0.0, 0); addVoice(music, tb, 0.18, (t) => rnd() * env(t, 0.002, 0.05), 0.16, 0.2); }
    // plucked bass: root / fifth
    const bn = b % 2 === 0 ? root - 12 : root - 5;
    addVoice(music, tb, 0.4, lp((t) => (((mtof(bn) * t) % 1) * 2 - 1) * env(t, 0.004, 0.14), 900), 0.42, -0.1);
    // pizzicato chord stabs on off-beats
    for (const [k, n] of ch.entries()) addVoice(music, tb + BEAT / 2, 0.22, (t) => Math.sin(2 * Math.PI * mtof(n) * t) * env(t, 0.002, 0.07) * (1 + 0.3 * Math.sin(2 * Math.PI * mtof(n) * 2 * t)), 0.09, (k - 1) * 0.3);
  }
  // clarinet-ish melody (odd harmonics, vibrato)
  melody[bar % 8].forEach((n, k) => {
    if (!n) return; const tn = t0 + k * BEAT / 2; if (tn >= STOP) return;
    addVoice(music, tn, BEAT * 0.45, lp((t) => { const ph = mtof(n) * t + 0.002 * Math.sin(2 * Math.PI * 5.5 * t); const s = Math.sin(2 * Math.PI * ph) + 0.33 * Math.sin(6 * Math.PI * ph) + 0.15 * Math.sin(10 * Math.PI * ph); return s * env(t, 0.012, 0.12); }, 2600), 0.13, 0.25);
  });
  // soft brass pad
  addVoice(music, t0, Math.min(BAR, STOP - t0), lp((t) => ch.reduce((a, n) => a + (((mtof(n - 12) * t) % 1) * 2 - 1), 0) / ch.length * Math.min(1, t * 6) * Math.min(1, (BAR - t) * 8), 700), 0.08, 0);
}
// after the twist: low drone
addVoice(music, STOP, DUR - STOP, (t) => (Math.sin(2 * Math.PI * 41.2 * t) + 0.5 * Math.sin(2 * Math.PI * 61.7 * t) + 0.25 * Math.sin(2 * Math.PI * 82.4 * t * (1 + 0.002 * Math.sin(t)))) * Math.min(1, t * 2) * Math.min(1, (DUR - STOP - t) * 2), 0.18, 0);
// final resolve: a sly 3-note pizzicato button on "falso"
[[T(950), 60], [T(956), 67], [T(962), 72]].forEach(([t, n]) => addVoice(music, t, 0.4, (x) => Math.sin(2 * Math.PI * mtof(n) * x) * env(x, 0.002, 0.12), 0.25, 0));

// ---------- sfx ----------
const sfx = stem();
const whoosh = (f, dur = 0.7, g = 0.5) => { seed = f; addVoice(sfx, T(f), dur, lp((t) => rnd() * Math.sin(Math.PI * t / dur) ** 2, 900 + 0 ), g, 0); };
const ting = (f, n = 96, g = 0.35, pan = 0) => addVoice(sfx, T(f), 1.0, (t) => (Math.sin(2 * Math.PI * mtof(n) * t) + 0.4 * Math.sin(2 * Math.PI * mtof(n) * 2.76 * t) * Math.exp(-t * 9)) * env(t, 0.001, 0.25), g, pan);
const thunk = (f, g = 0.8) => { addVoice(sfx, T(f), 0.3, (t) => Math.sin(2 * Math.PI * (80 + 120 * Math.exp(-t * 40)) * t) * env(t, 0.001, 0.07), g); seed = f; addVoice(sfx, T(f), 0.12, (t) => rnd() * env(t, 0.001, 0.025), g * 0.4); };
const lowhit = (f, g = 0.9) => addVoice(sfx, T(f), 2.2, (t) => (Math.sin(2 * Math.PI * (38 + 40 * Math.exp(-t * 6)) * t) + 0.3 * Math.sin(2 * Math.PI * 57 * t)) * env(t, 0.003, 0.7), g);
const clank = (f, g = 0.4) => { for (const [fr, d] of [[523, 0.5], [781, 0.35], [1197, 0.2]]) addVoice(sfx, T(f), 0.9, (t) => Math.sin(2 * Math.PI * fr * t) * env(t, 0.001, d) * (1 + 0.5 * Math.sin(2 * Math.PI * 7 * t)), g / 2.2); thunk(f, g * 0.6); };
const step = (f, g = 0.25) => { seed = f * 3; addVoice(sfx, T(f), 0.1, lp((t) => rnd() * env(t, 0.001, 0.02), 1500), g); };
const flutter = (f0, f1, g = 0.18) => { seed = 99; const dur = T(f1 - f0); addVoice(sfx, T(f0), dur, (t) => rnd() * (0.5 + 0.5 * Math.sin(2 * Math.PI * 13 * t + Math.sin(t * 5) * 3)) * Math.min(1, t * 4) * Math.min(1, (dur - t) * 3), g, 0.1); };
const boing = (f, g = 0.35) => addVoice(sfx, T(f), 0.5, (t) => Math.sin(2 * Math.PI * (220 + 160 * Math.sin(t * 30) * Math.exp(-t * 6)) * t) * env(t, 0.002, 0.18), g);
const pop = (f, g = 0.3) => addVoice(sfx, T(f), 0.15, (t) => Math.sin(2 * Math.PI * (500 + 900 * t * 8) * t) * env(t, 0.001, 0.04), g);

ting(60, 100, 0.3, 0.3);            // two fingers sparkle
whoosh(116, 1.6, 0.55);             // pull back to the wide
for (let i = 0; i < 18; i++) ting(166 + i * 4 + (i % 3), 88 + (i * 5) % 12, 0.08, ((i % 5) - 2) * 0.25); // coins
whoosh(243, 0.35, 0.3);
pop(300, 0.3); ting(301, 91, 0.3);  // idea bulb
whoosh(338, 0.4, 0.3);
thunk(398, 0.9);                    // stamp
whoosh(465, 1.5, 0.45);             // crane up
clank(506, 0.55);                   // tag drops
thunk(568, 0.5);                    // briefcase
ting(606, 98, 0.22, 0.2);           // bribe sparkle
boing(672, 0.35);                   // realises
for (let f = 690; f < 716; f += 9) step(f);
whoosh(773, 0.5, 0.45); ting(776, 103, 0.18);  // flash
thunk(808, 0.9);                    // stamp again
ting(820, 100, 0.22, -0.2);
lowhit(845, 0.95);                  // sting
lowhit(922, 0.8); flutter(922, 975); // fake money rains

// write wav
function writeWav(path, buf) {
  const data = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) data.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(buf[c][i] * 32767))), i * 4 + c * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(path, Buffer.concat([h, data]));
}
function peak(b) { let p = 0; for (const c of b) for (const v of c) p = Math.max(p, Math.abs(v)); return p; }
// normalise each stem's peak so nothing clips before the mix
for (const [b, target] of [[music, 0.5], [sfx, 0.7]]) { const p = peak(b); for (const c of b) for (let i = 0; i < N; i++) c[i] *= target / p; }
fs.mkdirSync('out', { recursive: true });
writeWav('out/music.wav', music); writeWav('out/sfx.wav', sfx);
console.log('stems written', DUR.toFixed(2), 's');
