// node tools/finish.mjs "Title" [framesDir=frames] [premix=out/premix.wav]
// One linear gain to -14 LUFS + a peak limiter (true peak <= -1 dBTP), H.264 CRF 17 + AAC, then QA:
// frozen spans >= 0.4 s, black frames, loudness, and a 16-tile out/qa_sheet.jpg.
import { spawnSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
const [title = 'short', frames = 'frames', premix = 'out/premix.wav'] = process.argv.slice(2);
const slug = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '_').replace(/^_|_$/g, '');
const ff = (args) => spawnSync('ffmpeg', ['-hide_banner', ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
const n = fs.readdirSync(frames).filter((f) => /^f\d{4}\.jpg$/.test(f)).length;
if (!n) { console.error('no frames in ' + frames); process.exit(1); }

// 1. loudness: measure, one linear gain, limiter
const m = ff(['-i', premix, '-af', 'loudnorm=I=-14:TP=-1:print_format=json', '-f', 'null', '-']).stderr;
const I = parseFloat(m.match(/"input_i"\s*:\s*"([-\d.]+)"/)[1]);
let gain = -14 - I, ceiling = 0.79;
for (let k = 0; k < 3; k++) {
  ff(['-y', '-loglevel', 'error', '-i', premix, '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=${ceiling}:level=false:attack=3:release=60`, '-ar', '48000', '-c:a', 'pcm_s16le', 'out/mix_final.wav']);
  const e = ff(['-i', 'out/mix_final.wav', '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr;
  const li = parseFloat([...e.matchAll(/I:\s+([-\d.]+) LUFS/g)].pop()[1]);
  const pk = parseFloat([...e.matchAll(/Peak:\s+([-\d.]+) dBFS/g)].pop()[1]);
  console.log(`audio: gain ${gain.toFixed(2)} dB -> ${li} LUFS, true peak ${pk} dBFS`);
  if (pk > -1) { ceiling *= 0.9; continue; }
  if (Math.abs(li + 14) > 0.5) { gain += -14 - li; continue; }
  break;
}
// 2. encode
const outMp4 = `out/${slug}.mp4`;
const enc = ff(['-y', '-loglevel', 'error', '-framerate', '30', '-i', `${frames}/f%04d.jpg`, '-i', 'out/mix_final.wav', '-map', '0:v', '-map', '1:a',
  '-c:v', 'libx264', '-crf', '17', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', outMp4]);
if (enc.status) { console.error(enc.stderr); process.exit(1); }
// 3. QA
const qa = ff(['-i', outMp4, '-vf', 'freezedetect=n=0.001:d=0.4,blackdetect=d=0.05:pix_th=0.05', '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr;
const freezes = [...qa.matchAll(/freeze_start: ([\d.]+)/g)].map((x) => +x[1]);
const blacks = [...qa.matchAll(/black_start:([\d.]+)/g)].map((x) => +x[1]);
const dur = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', outMp4]).toString().trim();
ff(['-y', '-loglevel', 'error', '-i', outMp4, '-vf', `fps=16/${dur},scale=216:384,tile=8x2`, '-frames:v', '1', 'out/qa_sheet.jpg']);
console.log(`video: ${outMp4}  ${n} frames, ${(+dur).toFixed(2)} s`);
console.log(`QA: frozen spans >=0.4 s: ${freezes.length ? freezes.map((t) => t.toFixed(2) + 's').join(', ') : 'none'}; black frames: ${blacks.length ? blacks.join(', ') : 'none'}`);
console.log('QA sheet: out/qa_sheet.jpg');
if (freezes.length || blacks.length) process.exitCode = 2;
