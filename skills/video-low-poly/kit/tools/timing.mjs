// node tools/timing.mjs voice.wav script.txt [--noise -38] [--min 0.18] [--sem-whisper] [--animados <pasta da skill video-animado>]
// Aligns script phrases (split at . ! ? … and line breaks) to the voice's speech segments (ffmpeg silencedetect),
// with a DP that matches syllables to duration and prefers phrase ends at the longest pauses.
// Script markup: *palavra* = caption word in yellow. Lines starting with # are comments (not spoken).
// Writes work/phrases.json and web/timing.js (PHRASES/WORDS in frames, TOTAL frames). With the video-animado skill installed, word and phrase times come from the
// local Whisper (exact captions); without it, the pause-based alignment stays (no speech recognition needed).
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? Number(args[i + 1]) : d; };
const VALOR = new Set(['--noise', '--min', '--animados']); // flags com valor; --sem-whisper não tem
const [voice, scriptPath] = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && VALOR.has(args[i - 1])));
const NOISE = opt('--noise', -38), MIN = opt('--min', 0.18), FPS = 30;
if (!voice || !scriptPath) { console.error('usage: node tools/timing.mjs voice.wav script.txt'); process.exit(1); }

const DUR = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', voice]).toString());
const sd = spawnSync('ffmpeg', ['-hide_banner', '-i', voice, '-af', `silencedetect=noise=${NOISE}dB:d=${MIN}`, '-f', 'null', '-'], { encoding: 'utf8' });
const sil = []; let cur = null;
for (const ln of sd.stderr.split('\n')) {
  const a = ln.match(/silence_start: ([\d.]+)/); if (a) cur = { s: +a[1] };
  const b = ln.match(/silence_end: ([\d.]+)/); if (b && cur) { cur.e = +b[1]; sil.push(cur); cur = null; }
}
if (cur) { cur.e = DUR; sil.push(cur); }
const segs = []; let t = 0;
for (const s of sil) { if (s.s - t > 0.05) segs.push({ a: t, b: s.s }); t = s.e; }
if (DUR - t > 0.05) segs.push({ a: t, b: DUR });

const script = fs.readFileSync(scriptPath, 'utf8').replace(/\r/g, '').split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
const phrases = script.split('\n').flatMap((l) => l.match(/[^.!?…]+[.!?…]*["”»]?/g) || []).map((s) => s.trim()).filter(Boolean);
const clean = (s) => s.replace(/\*/g, '');
const syl = (w) => Math.max(1, (w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[aeiouy]+/g) || []).length);
const pSyl = phrases.map((p) => clean(p).split(/\s+/).reduce((a, w) => a + syl(w), 0) + (/\d/.test(p) ? 4 : 0));
const N = phrases.length, M = segs.length;
if (M < 1) { console.error('no speech found: try --noise -45'); process.exit(1); }
const speech = segs.reduce((a, s) => a + s.b - s.a, 0), rate = pSyl.reduce((a, b) => a + b, 0) / speech;

let assign;
if (M >= N) {
  const INF = 1e18, cost = Array.from({ length: N + 1 }, () => new Array(M + 1).fill(INF)), back = Array.from({ length: N + 1 }, () => new Array(M + 1).fill(-1));
  cost[0][0] = 0;
  for (let i = 1; i <= N; i++) for (let k = i; k <= M - (N - i); k++) for (let j = i - 1; j < k; j++) {
    if (cost[i - 1][j] === INF) continue;
    const d = segs[k - 1].b - segs[j].a, want = pSyl[i - 1] / rate;
    let gaps = 0; for (let q = j; q < k - 1; q++) gaps += segs[q + 1].a - segs[q].b;
    const c = cost[i - 1][j] + ((d - want) ** 2) / Math.max(want, 0.3) + 2.5 * gaps * gaps;
    if (c < cost[i][k]) { cost[i][k] = c; back[i][k] = j; }
  }
  assign = []; let k = M;
  for (let i = N; i >= 1; i--) { const j = back[i][k]; assign.unshift([segs[j].a, segs[k - 1].b]); k = j; }
} else {
  // fewer pauses than phrases (fast narration): spread phrases over the segments by syllables
  console.warn(`only ${M} speech segments for ${N} phrases: splitting segments by syllables (check work/phrases.json)`);
  const tot = pSyl.reduce((a, b) => a + b, 0); assign = []; let acc = 0;
  const at = (q) => { let x = q * speech; for (const s of segs) { const d = s.b - s.a; if (x <= d) return s.a + x; x -= d; } return DUR; };
  for (let i = 0; i < N; i++) { const a = at(acc / tot); acc += pSyl[i]; assign.push([a, at(acc / tot)]); }
}

const TOTAL = Math.round(DUR * FPS);
const P = phrases.map((txt, i) => ({ text: clean(txt), t0: +assign[i][0].toFixed(3), t1: +assign[i][1].toFixed(3) }));
const PF = P.map((p, i) => ({ text: p.text, a: i === 0 ? 0 : Math.max(0, Math.round(p.t0 * FPS) - 3), b: 0, on: Math.round(p.t0 * FPS), off: Math.round(p.t1 * FPS) }));
PF.forEach((p, i) => { p.b = i + 1 < PF.length ? PF[i + 1].a : TOTAL; });
// words: syllable-proportional inside each phrase. cap = caption form (Title-case, no punctuation), hl = *marked*
const title = (s) => s.charAt(0).toLocaleUpperCase('pt-BR') + s.slice(1);
const WORDS = [];
phrases.forEach((raw, i) => {
  const p = P[i]; const ws = raw.split(/\s+/).filter(Boolean); const tot = ws.reduce((a, w) => a + syl(clean(w)), 0); let x = p.t0;
  for (const w0 of ws) {
    const hl = /\*/.test(w0), w = clean(w0); const d = (p.t1 - p.t0) * syl(w) / tot;
    const cap = title(w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%"]+$/gu, ''));
    WORDS.push({ w, cap, hl, a: Math.round(x * FPS), b: Math.round((x + d) * FPS) }); x += d;
  }
});
// ---- Whisper local (skill video-animado): exact word times from the voice itself ----
// Default when ~/.video-skills (Python with faster-whisper) and the video-animado skill are installed; otherwise the
// pause-based timing above stays. --sem-whisper turns it off. Paths: VIDEO_SKILLS_PY, VIDEOS_ANIMADOS_DIR or --animados <dir>.
function whisperTimes(tokens) {
  if (args.includes('--sem-whisper')) return null;
  const home = os.homedir(), win = process.platform === 'win32';
  const py = process.env.VIDEO_SKILLS_PY || path.join(home, '.video-skills', 'venv', ...(win ? ['Scripts', 'python.exe'] : ['bin', 'python']));
  const ia = args.indexOf('--animados');
  const dirs = [ia >= 0 ? args[ia + 1] : null, process.env.VIDEOS_ANIMADOS_DIR, ...['.claude', '.agents'].flatMap((a) => ['video-animado', 'videos-animados'].map((n) => path.join(home, a, 'skills', n)))] // Claude Code ou Codex.filter(Boolean);
  const vl = dirs.flatMap((d) => [path.join(d, 'comum', 'vozlocal.py'), path.join(d, 'scripts', 'vozlocal.py')]).find((f) => fs.existsSync(f));
  if (!fs.existsSync(py) || !vl) { console.log('timing: Whisper local não encontrado (skill video-animado), usando só as pausas'); return null; }
  const norm = (w) => w.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');
  const text = tokens.join(' '), st = fs.statSync(voice), key = JSON.stringify([text, st.size, st.mtimeMs]);
  fs.mkdirSync('work', { recursive: true });
  let heard = null;
  try { const c = JSON.parse(fs.readFileSync('work/whisper.json', 'utf8')); if (c.key === key) heard = c.words; } catch {}
  if (!heard) {
    fs.writeFileSync('work/whisper_text.txt', text);
    console.log('timing: Whisper local ouvindo a voz (tempo de cada palavra)...');
    const r = spawnSync(py, [vl, 'palavras', voice, '--texto', 'work/whisper_text.txt', '--saida', 'work/whisper_words.json'], { encoding: 'utf8' });
    if (r.status) { console.log('timing: Whisper falhou, usando só as pausas\n' + (r.stderr || '').split('\n').slice(-3).join('\n')); return null; }
    heard = JSON.parse(fs.readFileSync('work/whisper_words.json', 'utf8'));
    fs.writeFileSync('work/whisper.json', JSON.stringify({ key, words: heard }));
  }
  const want = tokens.filter((t) => norm(t)).length;
  if (heard.length !== want) { console.log(`timing: Whisper alinhou ${heard.length} de ${want} palavras, usando só as pausas`); return null; }
  let k = 0, last = 0;
  return tokens.map((t) => { if (!norm(t)) return [last, last]; const h = heard[k++]; last = h.e; return [h.s, h.e]; });
}
function applyWhisper(counts) { // counts = words per phrase, in WORDS order
  const wt = whisperTimes(WORDS.map((x) => x.w));
  if (!wt) return false;
  WORDS.forEach((x, i) => { x.a = Math.round(wt[i][0] * FPS); x.b = Math.max(x.a, Math.round(wt[i][1] * FPS)); });
  let i0 = 0;
  counts.forEach((n, i) => { if (n) { P[i].t0 = +wt[i0][0].toFixed(3); P[i].t1 = +wt[i0 + n - 1][1].toFixed(3); } i0 += n; });
  PF.forEach((p, i) => { p.a = i === 0 ? 0 : Math.max(0, Math.round(P[i].t0 * FPS) - 3); p.on = Math.round(P[i].t0 * FPS); p.off = Math.round(P[i].t1 * FPS); });
  PF.forEach((p, i) => { p.b = i + 1 < PF.length ? PF[i + 1].a : TOTAL; });
  console.log('timing: palavras e frases no tempo do Whisper local');
  return true;
}
const WHISPER = applyWhisper(phrases.map((raw) => raw.split(/\s+/).filter(Boolean).length));

fs.mkdirSync('work', { recursive: true });
fs.writeFileSync('work/phrases.json', JSON.stringify({ duration: DUR, total: TOTAL, whisper: WHISPER, segments: segs, phrases: P }, null, 1));
fs.writeFileSync('web/timing.js', `// generated by tools/timing.mjs from ${voice.split(/[\\/]/).pop()}\nexport const FPS = 30;\nexport const TOTAL = ${TOTAL};\nexport const PHRASES = ${JSON.stringify(PF)};\nexport const WORDS = ${JSON.stringify(WORDS)};\n`);
console.log(`voice ${DUR.toFixed(2)} s = ${TOTAL} frames, ${M} speech segments, ${N} phrases, ${WORDS.length} words, ${rate.toFixed(2)} syll/s`);
WORDS.forEach((x, i) => { if (i === 0 || WORDS[i - 1].w.match(/[.!?…]$/)) process.stdout.write('\n'); process.stdout.write(`${i}:${x.cap}@${x.a} `); });
console.log('\n(word index:Caption@frame — use these indexes/words in story.js)');
