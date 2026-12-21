// Raio-X dos ganchos de vídeos de referência (Whisper local, sem API): o que é dito nos primeiros segundos,
// o ritmo da fala, as pausas e o fecho (CTA) de cada vídeo que o usuário salvou.
//
//   node ganchos.mjs <pastaDoCanal | pasta com vídeos> [--py <python>] [--animados <pasta da skill video-animado>]
//
// Entrada: os arquivos (mp4, mov, webm, mp3, wav, m4a) em <canal>/pesquisa/referencias/ (ou a pasta passada).
// Só arquivos que o usuário já tem: o próprio vídeo, um que ele baixou pelo app oficial ou um que ele tem direito de usar.
// Esta ferramenta não baixa nada.
// Saída: <canal>/pesquisa/<AAAA-MM-DD>-ganchos.md + .json e, ao lado de cada vídeo, <arquivo>.palavras.json (cache).
// Precisa do Python com o Whisper da skill video-animado (~/.video-skills, criado pelo preparar.py dela).
// Serve para estudar PADRÕES (velocidade, quando a 1ª frase entra, tamanho do gancho, onde fica o CTA); o texto
// dos outros nunca vai para o roteiro.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), opts = {}, pos = [];
for (let i = 0; i < args.length; i++) { const a = args[i]; if (a.startsWith('--')) opts[a.slice(2)] = args[++i]; else pos.push(a); }
if (!pos[0]) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\nimport')[0]); process.exit(1); }

const alvo = path.resolve(pos[0]);
const ehCanal = fs.existsSync(path.join(alvo, 'canal.md'));
const pasta = ehCanal ? path.join(alvo, 'pesquisa', 'referencias') : alvo;
const saida = ehCanal ? path.join(alvo, 'pesquisa') : alvo;
if (!fs.existsSync(pasta)) { fs.mkdirSync(pasta, { recursive: true }); console.log(`Criei ${pasta}. Ponha lá os vídeos de referência e rode de novo.`); process.exit(1); }
const arquivos = fs.readdirSync(pasta).filter((f) => /\.(mp4|mov|webm|mkv|mp3|wav|m4a)$/i.test(f)).sort();
if (!arquivos.length) { console.log(`Nenhum vídeo em ${pasta}.`); process.exit(1); }

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const py = opts.py || process.env.VIDEO_SKILLS_PY || path.join(os.homedir(), '.video-skills', 'venv', ...(process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python']));
// a skill video-animado ao lado desta (repositório skills/, ~/.claude/skills/ ou ~/.agents/skills/); videos-animados = nome antigo
const vl = [opts.animados, process.env.VIDEOS_ANIMADOS_DIR, path.resolve(AQUI, '../../video-animado'), path.resolve(AQUI, '../../videos-animados')]
  .filter(Boolean).flatMap((d) => [path.join(path.resolve(d), 'comum', 'vozlocal.py'), path.join(path.resolve(d), 'scripts', 'vozlocal.py')]).find((f) => fs.existsSync(f));
if (!fs.existsSync(py) || !vl) { console.log('Falta o Whisper local: prepare a skill video-animado (scripts/preparar.py) ou passe --py e --animados.'); process.exit(1); }

const info = (f) => {
  try {
    const j = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json', f]).toString());
    const v = j.streams.find((s) => s.codec_type === 'video');
    return { dur: +j.format.duration, formato: v ? (v.height > v.width ? '9:16' : '16:9') : 'áudio' };
  } catch { return { dur: null, formato: '?' }; }
};
const ate = (ws, t) => ws.filter((w) => w.s < t).map((w) => w.w).join(' ');
const r1 = (x) => Math.round(x * 10) / 10;

const res = [];
for (const f of arquivos) {
  const arq = path.join(pasta, f), cache = arq + '.palavras.json';
  let ws;
  if (fs.existsSync(cache) && fs.statSync(cache).mtimeMs >= fs.statSync(arq).mtimeMs) ws = JSON.parse(fs.readFileSync(cache, 'utf8'));
  else {
    console.log(`${f}: ouvindo (Whisper local)...`);
    const r = spawnSync(py, [vl, 'palavras', arq, '--saida', cache], { encoding: 'utf8' });
    if (r.status) { console.log(`${f}: falhou\n${(r.stderr || '').split('\n').slice(-3).join('\n')}`); continue; }
    ws = JSON.parse(fs.readFileSync(cache, 'utf8'));
  }
  const { dur, formato } = info(arq);
  if (!ws.length) { res.push({ arquivo: f, formato, duracao: dur && r1(dur), palavras: 0 }); continue; }
  const fala = ws.at(-1).e - ws[0].s;
  let pausa = 0, pausaEm = 0;
  for (let i = 1; i < ws.length; i++) { const p = ws[i].s - ws[i - 1].e; if (p > pausa) { pausa = p; pausaEm = ws[i - 1].e; } }
  const frases = ws.map((w) => w.w).join(' ').split(/(?<=[.!?])\s+/).filter(Boolean);
  const fim = dur || ws.at(-1).e;
  res.push({
    arquivo: f, formato, duracao: dur && r1(dur), palavras: ws.length,
    palavrasPorSeg: r1(ws.length / Math.max(fala, 1)),
    primeiraFalaEm: r1(ws[0].s),
    maiorPausa: r1(pausa), maiorPausaEm: r1(pausaEm),
    palavras3s: ws.filter((w) => w.s < ws[0].s + 3).length,
    primeiraFrase: frases[0] || '',
    gancho3s: ate(ws, ws[0].s + 3),
    gancho15s: ate(ws, ws[0].s + 15),
    fecho: ws.filter((w) => w.s >= fim - 8).map((w) => w.w).join(' '),
    pergunta: /\?/.test(frases[0] || ''), numeroNoGancho: /\d|\b(um|dois|três|quatro|cinco|seis|sete|oito|nove|dez|cem|mil)\b/i.test(ate(ws, ws[0].s + 3)),
  });
}
if (!res.length) process.exit(1);

const data = new Date().toISOString().slice(0, 10);
const md = [`# Ganchos das referências — ${data}`, '',
  `${res.length} vídeo(s) de \`${path.relative(saida, pasta) || '.'}\`, transcritos pelo Whisper local. Use os **padrões** (ritmo, quando a fala entra, tamanho do gancho, tipo de fecho); o texto é dos outros e não vai para roteiro.`, '',
  '| Arquivo | Formato | Duração | Palavras/s | 1ª fala em | Palavras nos 3 s | Maior pausa | Gancho com pergunta | Número no gancho |',
  '|---|---|---|---|---|---|---|---|---|',
  ...res.map((x) => `| ${x.arquivo} | ${x.formato} | ${x.duracao ?? '—'} s | ${x.palavrasPorSeg ?? '—'} | ${x.primeiraFalaEm ?? '—'} s | ${x.palavras3s ?? '—'} | ${x.maiorPausa != null ? `${x.maiorPausa} s (em ${x.maiorPausaEm} s)` : '—'} | ${x.pergunta ? 'sim' : 'não'} | ${x.numeroNoGancho ? 'sim' : 'não'} |`),
  ''];
const ok = res.filter((x) => x.palavras);
if (ok.length > 1) {
  const med = (k) => { const v = ok.map((x) => x[k]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
  md.push('## Mediana', '', `- ${med('palavrasPorSeg')} palavras/s (as skills de vídeo usam ~2,8)`, `- 1ª fala em ${med('primeiraFalaEm')} s`, `- ${med('palavras3s')} palavras nos 3 primeiros segundos`, `- duração ${med('duracao')} s`, '');
}
md.push('## Por vídeo', '');
for (const x of ok) md.push(`### ${x.arquivo}`, '', `- **1ª frase:** ${x.primeiraFrase}`, `- **3 s:** ${x.gancho3s}`, `- **15 s:** ${x.gancho15s}`, `- **Fecho (8 s finais):** ${x.fecho}`, '');
const base = path.join(saida, `${data}-ganchos`);
fs.writeFileSync(base + '.json', JSON.stringify(res, null, 1) + '\n');
fs.writeFileSync(base + '.md', md.join('\n'));
console.log(md.slice(0, 6 + res.length).join('\n'));
console.log(`\nsalvo: ${base}.md`);
