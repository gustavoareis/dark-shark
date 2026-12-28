import { execFileSync, spawnSync } from 'node:child_process';

// ---------- QA automático do MP4 final (barreira antes do envio) ----------
// Falha: sem áudio, trecho preto >= 0,5 s no meio, short vertical com mais de 3 min, resolução fora de 1080x1920 / 1920x1080 / 1280x720.
// Aviso: imagem parada >= 4 s, silêncio >= 2 s no meio, volume longe de -14 LUFS, pico acima de -0,5 dBTP.
export function qaArquivo(f) {
  const falhas = [], avisos = [];
  let info;
  try { info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json', f]).toString()); } catch { return { ok: false, falhas: ['ffprobe não leu o arquivo'], avisos }; }
  const vs = info.streams.find((x) => x.codec_type === 'video'), as = info.streams.find((x) => x.codec_type === 'audio'), D = +info.format.duration;
  if (!vs) falhas.push('sem vídeo');
  if (!as) falhas.push('sem áudio');
  const w = vs?.width, h = vs?.height, vertical = h > w;
  if (vs && !['1080x1920', '1920x1080', '1280x720'].includes(`${w}x${h}`)) falhas.push(`resolução ${w}x${h}`);
  if (vertical && D > 180) falhas.push(`short com ${Math.round(D)} s (o Shorts aceita até 3 min)`);
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-vf', 'blackdetect=d=0.5:pix_th=0.10,freezedetect=n=0.001:d=4',
    ...(as ? ['-af', 'silencedetect=n=-45dB:d=2,ebur128=peak=true'] : []), '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) falhas.push('ffmpeg não conseguiu concluir a análise do arquivo');
  const t = r.stderr || '';
  const pretos = [...t.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => [+m[1], +m[2]])
    .filter(([a, b]) => !(a < 0.1 && b <= 1) && !(a >= D - 1.5)); // fade de entrada/saída curto é normal
  if (pretos.length) falhas.push(`tela preta em ${pretos.map(([a, b]) => `${a.toFixed(1)}-${b.toFixed(1)} s`).join(', ')}`);
  const parados = [...t.matchAll(/freeze_start: ([\d.]+)[\s\S]*?freeze_end: ([\d.]+)/g)].map((m) => [+m[1], +m[2]]).filter(([a]) => a < D - 4); // o cartão final parado é normal
  if (parados.length) avisos.push(`imagem parada em ${parados.map(([a, b]) => `${a.toFixed(1)}-${b.toFixed(1)} s`).join(', ')}`);
  const sil = [...t.matchAll(/silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)/g)].map((m) => [+m[1], +m[2]]).filter(([a, b]) => a > 0.5 && b < D - 1.5);
  if (sil.length) avisos.push(`silêncio em ${sil.map(([a, b]) => `${a.toFixed(1)}-${b.toFixed(1)} s`).join(', ')}`);
  const I = +(/I:\s+(-?[\d.]+) LUFS/.exec(t.slice(t.lastIndexOf('Summary:')))?.[1] ?? NaN), P = +(/Peak:\s+(-?[\d.]+) dBFS/.exec(t.slice(t.lastIndexOf('Summary:')))?.[1] ?? NaN);
  if (as && !Number.isNaN(I) && (I < -16.5 || I > -11.5)) avisos.push(`volume ${I} LUFS (alvo -14)`);
  if (as && !Number.isNaN(P) && P > -0.5) avisos.push(`pico ${P} dBTP (pode distorcer)`);
  return { ok: !falhas.length, falhas, avisos, duracao: Math.round(D * 10) / 10, resolucao: `${w}x${h}`, lufs: Number.isNaN(I) ? null : I, em: new Date().toISOString() };
}
