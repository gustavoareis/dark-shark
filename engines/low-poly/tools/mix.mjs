// node tools/mix.mjs voice.(wav|mp3) [out/music.wav] [out/sfx.wav] [out/premix.wav]
// Music bed at MUSIC_DB dB vs the voice's gated RMS (default -10 dB, measured on the reference videos:
// the bed sits ~10-12 dB under the narration). SFX at <= 50 % (-6 dB) with peaks <= 0.7x voice peak.
// Voice is never altered. Output is the plain sum (loudness gain + limiter happen once, later).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const [vin, mp = 'out/music.wav', sp = 'out/sfx.wav', op = 'out/premix.wav'] = process.argv.slice(2);
// the voice is only resampled to the mix format (44.1 kHz stereo 16-bit); its timing and level are untouched
const vp = 'out/voice44.wav';
execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', vin, '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', vp]);
function readWav(p) {
  const b = fs.readFileSync(p); let o = 12, fmt, data;
  while (o < b.length) { const id = b.toString('ascii', o, o + 4), sz = b.readUInt32LE(o + 4); if (id === 'fmt ') fmt = { ch: b.readUInt16LE(o + 10), sr: b.readUInt32LE(o + 12), bits: b.readUInt16LE(o + 22) }; if (id === 'data') data = b.subarray(o + 8, o + 8 + sz); o += 8 + sz + (sz & 1); }
  if (fmt.bits !== 16 || fmt.ch !== 2 || fmt.sr !== 44100) throw new Error(p + ': need 16-bit stereo 44.1k');
  const n = data.length / 4, L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = data.readInt16LE(i * 4) / 32768; R[i] = data.readInt16LE(i * 4 + 2) / 32768; }
  return [L, R];
}
function gatedRms(s, gateDb = -45) {
  const win = 2205; let acc = 0, cnt = 0; const g = Math.pow(10, gateDb / 20);
  for (let i = 0; i + win <= s[0].length; i += win) {
    let e = 0; for (let k = i; k < i + win; k++) e += (s[0][k] ** 2 + s[1][k] ** 2) / 2;
    const r = Math.sqrt(e / win); if (r > g) { acc += e; cnt += win; }
  }
  return Math.sqrt(acc / cnt);
}
const peak = (s) => { let p = 0; for (const c of s) for (const v of c) p = Math.max(p, Math.abs(v)); return p; };
const db = (x) => (20 * Math.log10(x)).toFixed(1);
const V = readWav(vp), M = readWav(mp), S = readWav(sp);
const vr = gatedRms(V), vpk = peak(V);
const MUSIC_DB = Number(process.env.MUSIC_DB ?? -10);
const mg = Math.pow(10, MUSIC_DB / 20) * vr / gatedRms(M);
let sg = 0.5 * vr / gatedRms(S, -50);
sg = Math.min(sg, 0.7 * vpk / peak(S));
const n = V[0].length, out = [new Float32Array(n), new Float32Array(n)];
for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++) out[c][i] = V[c][i] + (M[c][i] || 0) * mg + (S[c][i] || 0) * sg;
const mm = [M[0].map((v) => v * mg), M[1].map((v) => v * mg)], ss = [S[0].map((v) => v * sg), S[1].map((v) => v * sg)];
console.log(`voice gated RMS ${db(vr)} dBFS, peak ${db(vpk)}`);
console.log(`music ${db(gatedRms(mm) / vr)} dB vs voice`);
console.log(`sfx   ${db(gatedRms(ss, -50 + 20 * Math.log10(sg)) / vr)} dB vs voice, peak ${(peak(ss) / vpk).toFixed(2)}x voice peak`);
// write 32-bit float wav
const data = Buffer.alloc(n * 8);
for (let i = 0; i < n; i++) { data.writeFloatLE(out[0][i], i * 8); data.writeFloatLE(out[1][i], i * 8 + 4); }
const h = Buffer.alloc(44);
h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22);
h.writeUInt32LE(44100, 24); h.writeUInt32LE(44100 * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
fs.writeFileSync(op, Buffer.concat([h, data]));
