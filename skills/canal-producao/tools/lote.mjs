// Produção em série: controla um lote de vídeos descrito em serie.json.
//
//   node lote.mjs status     <serie.json>                        (em todos os comandos, pode passar a pasta do lote no lugar do serie.json)
//   node lote.mjs vozes      <serie.json> <pastaDosAudios>      01*.wav → 01-slug/voice.wav (converte para WAV se precisar)
//   node lote.mjs narrar     <serie.json> [--ids 01,02] [--voz <id>] [--estilo "..."]   gera as vozes no Voice Studio (API local) e já roda o "vozes"
//   node lote.mjs timing     <serie.json> [--ids 01,02]          roda tools/timing.mjs onde há voz + roteiro
//   node lote.mjs render     <serie.json> [--ids 01,02]          render → audio → mix → finish, um vídeo por vez (rode em background); no fim, o qa
//   node lote.mjs qa         <serie.json> [--ids 01,02]          checagem automática do MP4 final (preto, congelado, silêncio, volume, formato)
//   node lote.mjs calendario <serie.json> [--prontos] [--inicio AAAA-MM-DD] [--yt 18:00] [--por-dia 1] [--pular sab,dom] [--fuso -03:00]
//                                                                 sem opções: horários e frequência do canal.md, a partir do dia seguinte
//                                                                 ao último vídeo já agendado do canal. --prontos: só os vídeos prontos
//                                                                 (MP4 + publicação) ainda sem data futura; os outros ficam como estão
//   node lote.mjs postado    <serie.json> <id> [--yt <url>] [--data AAAA-MM-DD]   marca o vídeo como publicado (subido fora do lote.mjs)
//   node lote.mjs enviar     <serie.json> [--ids 01,02] [--forcar]  sobe no YouTube (agendado) os vídeos com publicação pronta e QA ok;
//                                                                 vídeo sem data, ou com a data já passada, ganha o próximo horário livre do canal
//   node lote.mjs limpar     <serie.json | pastaDoCanal> [--apagar] [--incluir-agendados]
//                                                                 apaga frames/, stills/, node_modules/ e áudios intermediários dos vídeos já no ar
//   node lote.mjs historico  <pastaDoCanal>                       refaz o histórico do canal a partir de todos os lotes
//
// Histórico do canal (atualizado por todo comando acima): <canal>/historico.json + historico.md, um registro por vídeo
// de todos os lotes (título, formato, status, agendamento, links, views). Os finais vão para <canal>/videos/
// como <lote>_<id>-<slug>.mp4 + .jpg (capa principal), para subir sem entrar nas pastas de produção.
//
// serie.json fica em <canal>/lotes/<data>/ e cada vídeo é uma pasta de projeto ao lado dele:
// { "canal": "...", "videos": [ { "id": "01", "slug": "geladeira-francesa", "skill": "video-low-poly",
//     "titulo": "...", "status": "roteiro", "roteiroAprovado": true, "agendamento": { "youtube": "..." } } ] }
// O roteiro de cada vídeo fica sempre em <id>-<slug>/work/script.txt (o app mostra e edita dali).
// A pasta de cada vídeo é "<id>-<slug>". O status é recalculado a partir dos arquivos em disco.
// Vídeos da skill video-animado ("skill": "video-animado", "modo": "desenhado|estilos|3d|avatarzinho",
// "projeto": pasta do projeto do modo, relativa ao lote ou absoluta): o narrar e o render chamam os scripts do modo
// (desenhado, avatarzinho e 3D prontos; estilos com "render": [comandos] e "final": "<mp4>" no serie.json, porque o
// comando de render muda com o estilo), com MASCOTE_PASTA = a pasta do canal. O final é copiado para
// <id>-<slug>/out/<id>-<slug>.mp4 e daí em diante (qa, publicação, envio, histórico) é igual.
// Opções: --animados <pasta da skill video-animado> e --py <python do ~/.video-skills> se não forem achados sozinhos.
// Molde do gancho: "molde": "<id>" em cada vídeo (lista em moldes.mjs: pergunta, numero, e-se, erro-comum, segredo,
// contraste, historia, afirmacao). Vai para o histórico com a 1ª frase; sem ele, é adivinhado pela frase.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { MOLDES, moldeDaFrase, primeiraFrase } from './moldes.mjs';

const [cmd, arq, ...resto] = process.argv.slice(2);
const opts = {}, pos = [];
const FLAGS = new Set(['apagar', 'incluir-agendados', 'forcar', 'prontos']);
for (let i = 0; i < resto.length; i++) { const a = resto[i]; if (!a.startsWith('--')) pos.push(a); else if (FLAGS.has(a.slice(2))) opts[a.slice(2)] = true; else opts[a.slice(2)] = resto[++i]; }
if (!cmd || !arq) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\nimport')[0]); process.exit(cmd ? 1 : 0); }
let SERIE, LOTE, serie, base; // base = o serie.json como estava no disco na última leitura/gravação deste processo
const copia = (o) => JSON.parse(JSON.stringify(o));
const usarLote = (f) => { SERIE = path.resolve(f); LOTE = path.dirname(SERIE); serie = JSON.parse(fs.readFileSync(SERIE, 'utf8')); base = copia(serie); };
// grava sem deixar o arquivo pela metade (outro processo pode estar lendo): escreve ao lado e troca
function gravarAtomico(f, texto) {
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, texto);
  try { fs.renameSync(tmp, f); } catch { fs.writeFileSync(f, texto); fs.rmSync(tmp, { force: true }); } // Windows: arquivo aberto por outro programa
}
// Traz para a memória o que OUTROS mudaram no serie.json desde a nossa leitura (o Claude marcando "stills-ok", o app
// aprovando roteiro, mudando a data...). Um render longo segura o lote na memória; sem isto, ao gravar no fim ele
// apagaria essas mudanças. Campo que este processo também mudou: vale o nosso (é a mudança mais nova).
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function mesclarDoDisco() {
  if (!SERIE) return;
  let disco; try { disco = JSON.parse(fs.readFileSync(SERIE, 'utf8')); } catch { return; } // ilegível agora: fica o nosso
  if (!Array.isArray(disco?.videos)) return;
  const mesclar = (mem, ant, dsk, pular = []) => {
    for (const k of new Set([...Object.keys(ant), ...Object.keys(dsk)])) {
      if (pular.includes(k) || igual(ant[k], dsk[k]) || !igual(mem[k], ant[k])) continue; // ninguém mudou, ou nós mudamos
      if (dsk[k] === undefined) delete mem[k]; else mem[k] = copia(dsk[k]);
    }
  };
  mesclar(serie, base, disco, ['videos']);
  const ant = new Map(base.videos.map((v) => [v.id, v])), dsk = new Map(disco.videos.map((v) => [v.id, v]));
  for (const v of serie.videos) if (dsk.has(v.id)) mesclar(v, ant.get(v.id) || {}, dsk.get(v.id));
  serie.videos = serie.videos.filter((v) => dsk.has(v.id) || !ant.has(v.id)); // tirado do lote por outro: sai
  for (const d of disco.videos) if (!serie.videos.some((v) => v.id === d.id)) serie.videos.push(copia(d)); // vídeo novo no lote
  base = copia(disco);
}
const ehCanal = (f) => fs.existsSync(path.join(f, 'lotes')) && !fs.existsSync(path.join(f, 'serie.json'));
if (cmd !== 'historico' && !(cmd === 'limpar' && ehCanal(arq))) {
  usarLote(fs.existsSync(arq) && fs.statSync(arq).isDirectory() ? path.join(arq, 'serie.json') : arq); // aceita o serie.json ou a pasta do lote
}
const salvar = () => { mesclarDoDisco(); gravarAtomico(SERIE, JSON.stringify(serie, null, 1) + '\n'); base = copia(serie); sincronizar(); };
// o app roda o Claude com DARK_SHARK_SEM_ENVIO=1: subir vídeo ou marcar como postado é sempre um clique do usuário
const travarEnvio = (o) => { if (process.env.DARK_SHARK_SEM_ENVIO) { console.log(`Recusado: "${o}" não roda dentro de uma tarefa do Claude pelo app. Quem sobe é o usuário, no botão Subir.`); process.exit(5); } };
const ids = opts.ids ? new Set(opts.ids.split(',').map((s) => s.trim())) : null;
const alvo = () => serie.videos.filter((v) => !ids || ids.has(v.id));
const dir = (v) => path.join(LOTE, `${v.id}-${v.slug}`);
const existe = (v, f) => fs.existsSync(path.join(dir(v), f));
const log = (m) => { const l = `[${new Date().toLocaleString('pt-BR')}] ${m}`; console.log(l); fs.appendFileSync(path.join(LOTE, 'lote.log'), l + '\n'); };
const dur = (f) => { try { return +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim(); } catch { return null; } };
const voz = (v) => ['voice.wav', 'voice.mp3'].find((f) => existe(v, f));
const total = (v) => { try { return +/TOTAL = (\d+)/.exec(fs.readFileSync(path.join(dir(v), 'web/timing.js'), 'utf8'))[1]; } catch { return null; } };
const nFrames = (v) => (existe(v, 'frames') ? fs.readdirSync(path.join(dir(v), 'frames')).filter((f) => /^f\d{4}\.jpg$/.test(f)).length : 0);
const mp4 = (v) => (existe(v, 'out') ? fs.readdirSync(path.join(dir(v), 'out')).find((f) => f.endsWith('.mp4')) : null);
// nomes antigos das skills (serie.json de lotes feitos antes da reorganização)
const ALIAS = { 'videos-animados': 'video-animado', 'cartoon-short': 'video-cartoon', 'low-poly-short-generico': 'video-low-poly', 'low-poly-short-mago': 'video-low-poly' };
const skillDe = (v) => ALIAS[v.skill] || v.skill;
const animado = (v) => skillDe(v) === 'video-animado';
const projeto = (v) => (v.projeto ? path.resolve(LOTE, v.projeto) : null);
const formato = (v) => (v.modo ? `${skillDe(v)}/${v.modo}` : skillDe(v));
const VOZ_MODO = ['voice/voice.wav', 'voices/dur.json', 'work/voz.wav', 'tempo.json']; // desenhado, estilos, avatarzinho, 3D
const VOZ_DE = { desenhado: 'voice/voice.wav', estilos: 'voices/dur.json', avatarzinho: 'work/voz.wav', '3d': 'tempo.json' };
const vozAnimado = (v) => { const pr = projeto(v); if (!pr) return false; const f = VOZ_DE[v.modo]; return f ? fs.existsSync(path.join(pr, f)) : VOZ_MODO.some((x) => fs.existsSync(path.join(pr, x))); };
const AQUI = path.dirname(fileURLToPath(import.meta.url));
function skillAnimados() { // ao lado desta skill (repositório skills/, ~/.claude/skills/ ou ~/.agents/skills/)
  const c = [opts.animados, process.env.VIDEOS_ANIMADOS_DIR, path.resolve(AQUI, '../../video-animado')].filter(Boolean).map((x) => path.resolve(x));
  const a = c.find((x) => fs.existsSync(path.join(x, 'SKILL.md')));
  if (!a) { console.log('Não achei a skill video-animado. Passe --animados <pasta>.'); process.exit(1); }
  return a;
}
function pythonSkills() {
  const p = opts.py || process.env.VIDEO_SKILLS_PY || path.join(os.homedir(), '.video-skills', 'venv', ...(process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python']));
  if (!fs.existsSync(p)) { console.log(`Não achei o Python da video-animado (${p}). Rode o preparar.py da skill (ou passe --py).`); process.exit(1); }
  return p;
}
const envAnimado = () => ({ MASCOTE_PASTA: process.env.MASCOTE_PASTA || canalDe(LOTE) || '' });
function exec(v, exe, a, cwd, extraEnv = {}) { // roda um comando, guarda o fim da saída no lote.log
  const shell = !a.length; // comando livre (estilos): string inteira no shell
  log(`${v.id} $ ${shell ? exe : `${path.basename(exe)} ${a.map((x) => (/\s/.test(x) ? `"${x}"` : x)).join(' ')}`}`);
  const r = spawnSync(exe, a, { cwd, encoding: 'utf8', shell, env: { ...process.env, ...extraEnv }, maxBuffer: 1 << 28 });
  const saida = (r.stdout || '') + (r.stderr || '') + (r.error ? String(r.error) : '');
  fs.appendFileSync(path.join(LOTE, 'lote.log'), saida.split('\n').slice(-25).join('\n') + '\n');
  return { ok: r.status === 0, status: r.status, saida };
}
const palavras = (v) => { try { return fs.readFileSync(path.join(dir(v), 'work/script.txt'), 'utf8').split('\n').filter((l) => !l.startsWith('#')).join(' ').split(/\s+/).filter(Boolean).length; } catch { return 0; } };

// status derivado do disco (o campo "status" do JSON só avança; "stills-ok" e "erro" vêm de quem conduz o lote)
// só conta como enviado com o link do YouTube: sem link, um "postado" é só plano e o vídeo segue na fila
const temLink = (v) => !!(v.postado && (v.postado.youtube || v.postado.youtubeId));
function estado(v) {
  if (temLink(v) && v.postado.privado) return 'enviado-privado';
  if (temLink(v)) { // sem publicaEm (registro à mão), a data do registro decide: dia que ainda não chegou é agendado
    const quando = v.postado.publicaEm ? Date.parse(v.postado.publicaEm) : v.postado.data ? Date.parse(v.postado.data + 'T00:00:00') : 0;
    return quando > Date.now() ? 'agendado' : 'postado';
  }
  if (existe(v, 'publicacao/publicacao.json') && mp4(v)) return 'publicacao-ok';
  if (mp4(v)) return 'pronto';
  if (animado(v)) { // produzido pelo modo, fora do lote
    if (['stills-ok', 'renderizando', 'erro'].includes(v.status)) return v.status;
    const pr = projeto(v);
    if (vozAnimado(v)) return 'voz-ok';
    return pr && fs.existsSync(pr) ? 'roteiro' : 'ideia';
  }
  const t = total(v);
  if (t && nFrames(v) >= t) return 'frames-ok';
  if (['stills-ok', 'renderizando', 'erro'].includes(v.status)) return v.status;
  if (voz(v) && existe(v, 'web/timing.js') && fs.statSync(path.join(dir(v), 'web/timing.js')).mtimeMs >= fs.statSync(path.join(dir(v), voz(v))).mtimeMs) return 'timing-ok';
  if (voz(v)) return 'voz-ok';
  if (existe(v, 'work/narracao.txt')) return 'aguardando-voz';
  if (existe(v, 'work/script.txt')) return 'roteiro';
  return 'ideia';
}

function status() {
  mesclarDoDisco(); // o status "stills-ok" que o Claude acabou de gravar conta no cálculo
  const linhas = serie.videos.map((v) => {
    const e = estado(v); v.status = e;
    const d = voz(v) ? dur(path.join(dir(v), voz(v))) : null, t = total(v), n = nFrames(v);
    const est = palavras(v) ? `${Math.round(palavras(v) / 2.9)} s` : '—';
    const ag = v.agendamento?.youtube ? v.agendamento.youtube.slice(5, 16).replace('T', ' ') : '—';
    const q = lerJSON(path.join(dir(v), 'out', 'qa.json'), null), qa = !q ? '—' : q.ok ? (q.avisos.length ? `ok (${q.avisos.length} aviso${q.avisos.length > 1 ? 's' : ''})` : 'ok') : 'FALHOU';
    return `| ${v.id} | ${v.slug} | ${formato(v)} | ${e} | ${d ? d.toFixed(1) + ' s' : '—'} (est. ${est}) | ${t ? `${n}/${t}` : '—'} | ${mp4(v) || '—'} | ${qa} | ${ag} |`;
  });
  salvar();
  const md = [`# Lote ${path.basename(LOTE)} — ${serie.canal || ''}`, '', `Atualizado em ${new Date().toLocaleString('pt-BR')}`, '',
    '| # | Vídeo | Formato | Status | Voz | Frames | MP4 | QA | Agendamento |', '|---|---|---|---|---|---|---|---|---|', ...linhas].join('\n');
  fs.writeFileSync(path.join(LOTE, 'status.md'), md + '\n');
  console.log(md);
}

function vozes() {
  const pasta = path.resolve(pos[0] || LOTE);
  const arquivos = fs.readdirSync(pasta).filter((f) => /\.(wav|mp3|m4a|ogg|flac|aac|webm)$/i.test(f));
  for (const v of alvo()) {
    if (animado(v)) continue;
    const cand = arquivos.filter((f) => f.startsWith(v.id) || f.toLowerCase().includes(v.slug)).sort();
    if (!cand.length) { console.log(`${v.id}: nenhum áudio (esperado ${v.id}.wav ou ${v.id}-*.wav em ${pasta})`); continue; }
    const destino = path.join(dir(v), 'voice.wav');
    if (cand.length === 1 && /\.wav$/i.test(cand[0])) fs.copyFileSync(path.join(pasta, cand[0]), destino);
    else { // converte e/ou junta as partes em ordem, sem mexer na voz
      const lista = path.join(dir(v), 'work', 'partes.txt');
      fs.writeFileSync(lista, cand.map((f) => `file '${path.join(pasta, f).replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
      const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lista, '-c:a', 'pcm_s16le', destino], { encoding: 'utf8' });
      if (r.status) { console.log(`${v.id}: falhou ao converter (${r.stderr.trim()})`); continue; }
    }
    const d = dur(destino), est = palavras(v) / 2.9;
    const alerta = est && d > est * 1.2 ? `  ATENÇÃO: ${Math.round((d / est - 1) * 100)} % mais longa que a estimativa` : '';
    console.log(`${v.id}: ${cand.join(' + ')} → ${path.relative(LOTE, destino)} (${d?.toFixed(1)} s, estimado ${est.toFixed(0)} s)${alerta}`);
  }
  status();
}

// ---------- narração automática (voz.mjs da skill voz → API local do Voice Studio) ----------
function configVoz() { // --voz/--estilo > serie.json (voz, estiloVoz) > canal.md ("- Voz (Voice Studio): <id>", "- Estilo da voz: ...", "- Pausa entre frases: 0.35")
  const canal = canalDe(LOTE), cm = canal && path.join(canal, 'canal.md'), txt = cm && fs.existsSync(cm) ? fs.readFileSync(cm, 'utf8') : '';
  const linha = (re) => re.exec(txt)?.[1]?.trim().replace(/^`|`$/g, '') || null;
  return { voz: opts.voz || serie.voz || linha(/^-[ \t]*Voz[^:\n]*:[ \t]*(.+)$/im), estilo: opts.estilo || serie.estiloVoz || linha(/^-[ \t]*Estilo da voz:[ \t]*(.+)$/im), modelo: opts.modelo || serie.modeloVoz || linha(/^-[ \t]*Engine da voz:[ \t]*(.+)$/im), pausa: opts.pausa ?? serie.pausaVoz ?? linha(/^-[ \t]*Pausa entre frases:[ \t]*([\d.,]+)/im)?.replace(',', '.') };
}

// endereço do Voice Studio: VOICESTUDIO_URL, senão o "voiceStudio" do <pastaDosCanais>/.painel/config.json (o mesmo que o app usa);
// os filhos (voz.mjs, scripts da video-animado) herdam pela variável
function enderecoVoiceStudio() {
  if (process.env.VOICESTUDIO_URL) return;
  const canal = canalDe(LOTE), cfg = canal ? lerJSON(path.join(path.dirname(canal), '.painel', 'config.json'), {}) : {};
  if (cfg.voiceStudio) process.env.VOICESTUDIO_URL = String(cfg.voiceStudio);
}

function narrar() {
  enderecoVoiceStudio();
  const cfg = configVoz();
  const kits = alvo().filter((v) => !animado(v)), anim = alvo().filter(animado);
  if (anim.length) narrarAnimados(anim, cfg);
  if (!kits.length) { status(); return; }
  const vz = opts['voz-mjs'] ? path.resolve(opts['voz-mjs']) : path.resolve(AQUI, '../../voz/tools/voz.mjs'); // skill voz, ao lado
  const script = fs.existsSync(vz) ? vz : null;
  if (!script) { console.log(`Não achei voz.mjs (skill voz). Passe --voz-mjs <caminho>.`); process.exit(1); }
  if (!cfg.voz) { console.log('Falta a voz: rode "voz.mjs vozes", peça ao usuário para escolher e grave "- Voz (Voice Studio): <id>" no canal.md (ou passe --voz).'); process.exit(1); }
  const pasta = path.join(LOTE, 'audios'); fs.mkdirSync(pasta, { recursive: true });
  for (const v of kits) {
    const txt = path.join(dir(v), 'work', 'narracao.txt');
    if (!fs.existsSync(txt)) { if (ids) console.log(`${v.id}: sem work/narracao.txt`); continue; }
    if (voz(v) && !ids) continue; // já tem voz; para refazer, passe --ids
    const destino = path.join(pasta, `${v.id}.wav`);
    const a = [script, 'gerar', txt, destino, '--voz', cfg.voz, ...(v.estiloVoz || cfg.estilo ? ['--estilo', v.estiloVoz || cfg.estilo] : []), ...(cfg.modelo ? ['--modelo', cfg.modelo] : []), ...(cfg.pausa != null ? ['--pausa', String(cfg.pausa)] : [])];
    log(`${v.id}: gerando voz no Voice Studio (${cfg.voz})`);
    const r = spawnSync(process.execPath, a, { stdio: 'inherit' });
    if (r.status === 4) { log('Voice Studio fechado: abra o app e rode de novo'); process.exit(4); }
    if (r.status) log(`${v.id}: voz FALHOU`);
  }
  pos[0] = pasta; vozes();
}

// video-animado: cada modo gera a própria voz (uma fala por linha, Whisper local para o tempo de cada palavra)
function narrarAnimados(lista, cfg) {
  const A = skillAnimados(), PY = pythonSkills(), env = envAnimado();
  for (const v of lista) {
    const pr = projeto(v);
    if (!pr || !fs.existsSync(pr)) { console.log(`${v.id}: falta "projeto" (pasta do projeto do modo) no serie.json`); continue; }
    if (vozAnimado(v) && !ids) continue; // já tem voz; para refazer, passe --ids
    const estilo = v.estiloVoz || cfg.estilo, vozId = v.voz || opts.voz || serie.voz; // sem isso, o modo escolhe: a do projeto, depois a do canal.md
    const comVoz = [...(vozId ? ['--voz', vozId] : []), ...(estilo ? ['--estilo', estilo] : [])];
    const refazer = ids ? ['--refazer'] : [];
    const cmd = {
      desenhado: [path.join(A, 'desenhado/scripts/voz.py'), pr, ...comVoz, ...refazer],
      estilos: [path.join(A, 'estilos/voz.py'), path.join(pr, 'lines.json'), path.join(pr, 'voices'), ...comVoz, ...refazer],
      avatarzinho: [path.join(A, 'comum/voz.py'), 'falar', pr, ...(estilo ? ['--estilo', estilo] : [])], // voz do mascote.json / canal.md
      '3d': [path.join(A, '3d/scripts/modo3d.py'), 'vozes', pr], // duas vozes: personagem.json e marca.json
    }[v.modo];
    if (!cmd) { console.log(`${v.id}: modo "${v.modo}" desconhecido (desenhado, estilos, avatarzinho ou 3d)`); continue; }
    log(`${v.id}: gerando voz no Voice Studio (video-animado/${v.modo})`);
    const r = exec(v, PY, cmd, pr, env);
    if (r.status === 4) { log('Voice Studio fechado: abra o app e rode de novo'); process.exit(4); }
    log(`${v.id}: ${r.ok ? 'voz ok' : `voz FALHOU (código ${r.status}, veja lote.log)`}`);
  }
}

function rodar(v, a, extraEnv = {}) { // roda "node <a...>" dentro da pasta do vídeo
  log(`${v.id} $ node ${a.join(' ')}`);
  const r = spawnSync(process.execPath, a, { cwd: dir(v), encoding: 'utf8', env: { ...process.env, ...extraEnv }, maxBuffer: 1 << 28 });
  const saida = (r.stdout || '') + (r.stderr || '');
  fs.appendFileSync(path.join(LOTE, 'lote.log'), saida.split('\n').slice(-25).join('\n') + '\n');
  return { ok: r.status === 0 || (a[0].endsWith('finish.mjs') && r.status === 2), status: r.status, saida };
}

function timing() {
  for (const v of alvo()) {
    if (animado(v)) continue;
    const vz = voz(v);
    if (!vz || !existe(v, 'work/script.txt')) { console.log(`${v.id}: falta ${vz ? 'work/script.txt' : 'voice.wav'}`); continue; }
    const r = rodar(v, ['tools/timing.mjs', vz, 'work/script.txt']);
    console.log(`${v.id}: ${r.ok ? 'timing ok' : 'timing FALHOU (veja lote.log)'}`);
  }
  status();
}

function render() {
  const pronto = (v) => ['stills-ok', 'renderizando', 'erro'].includes(estado(v)) || (!animado(v) && estado(v) === 'frames-ok');
  const fila = alvo().filter((v) => ids || pronto(v));
  if (!fila.length) { console.log('Nada para renderizar: marque os vídeos aprovados com "status": "stills-ok" no serie.json (ou passe --ids).'); return; }
  log(`render do lote: ${fila.map((v) => v.id).join(', ')}`);
  for (const v of fila) {
    mesclarDoDisco();
    if (animado(v)) { renderAnimado(v); continue; }
    const t = total(v), vz = voz(v);
    if (!t || !vz) { log(`${v.id}: sem timing ou sem voz, pulando`); continue; }
    v.status = 'renderizando'; salvar();
    const passos = [
      [['tools/render.mjs', 'frames', `0-${t - 1}`], { RESUME: '1' }],
      [['tools/audio.mjs']],
      [['tools/mix.mjs', vz]],
      [['tools/finish.mjs', v.titulo || v.slug]],
    ];
    let ok = true;
    for (const [a, env] of passos) {
      const r = rodar(v, a, env);
      if (!r.ok) { ok = false; log(`${v.id}: FALHOU em ${a[0]} (código ${r.status})`); break; }
      if (a[0].endsWith('finish.mjs')) { const qa = r.saida.split('\n').filter((l) => /^(video|QA|audio)/.test(l)).join(' | '); log(`${v.id}: ${qa}`); if (r.status === 2) log(`${v.id}: QA achou trechos congelados ou pretos, confira out/qa_sheet.jpg`); }
    }
    v.status = ok ? 'pronto' : 'erro'; salvar();
    log(`${v.id}: ${v.status}`);
    if (ok) checar(v);
  }
  status();
}

// video-animado: o render de cada modo, e o final copiado para <id>-<slug>/out/<id>-<slug>.mp4
function renderAnimado(v) {
  const A = skillAnimados(), pr = projeto(v), env = envAnimado();
  if (!pr || !fs.existsSync(pr)) { log(`${v.id}: falta "projeto" no serie.json, pulando`); return; }
  if (!vozAnimado(v)) { log(`${v.id}: sem voz (rode o narrar), pulando`); return; }
  const prontos = path.join(env.MASCOTE_PASTA || path.join(os.homedir(), 'Documents', 'Mascote'), 'prontos');
  let passos, final;
  if (Array.isArray(v.render) && v.render.length) { // comandos próprios (estilos de cinema; serve para qualquer modo)
    passos = v.render.map((c) => [c, []]);
    final = v.final ? path.resolve(pr, v.final) : null;
    if (!final) { log(`${v.id}: com "render" próprio, diga também "final": "<caminho do mp4>" no serie.json`); return; }
  } else if (v.modo === 'desenhado') {
    const T = path.join(A, 'desenhado/animate/tools');
    passos = [[process.execPath, [path.join(T, 'build.mjs'), pr]],
      [process.execPath, [path.join(T, 'export.mjs'), pr, ...(v.formatos ? ['--formats', v.formatos] : [])]],
      [process.execPath, [path.join(T, 'review.mjs'), pr], 'review']];
    final = path.join(pr, 'renders', 'final.mp4');
  } else if (v.modo === 'avatarzinho') {
    const PY = pythonSkills();
    passos = [[PY, [path.join(A, 'avatarzinho/scripts/montar.py'), pr]], [PY, [path.join(A, 'avatarzinho/scripts/render.py'), 'final', pr]]];
    final = path.join(prontos, `${path.basename(pr)}.mp4`);
  } else if (v.modo === '3d') {
    const PY = pythonSkills();
    passos = [[PY, [path.join(A, '3d/scripts/modo3d.py'), 'video', pr]]];
    final = path.join(pr, 'out', `${path.basename(pr)}_reels.mp4`);
  } else {
    log(`${v.id}: modo "${v.modo}" sem render automático. Estilos de cinema: grave "render": ["<comando>", ...] e "final": "<mp4>" no serie.json (os comandos do estilos/MODO.md, passo 4), ou renderize pelo MODO.md e copie o final para ${v.id}-${v.slug}/out/${v.id}-${v.slug}.mp4.`);
    return;
  }
  v.status = 'renderizando'; salvar();
  // o final antigo sai do caminho durante o render (a data do arquivo não serve: cópia no Windows mantém a antiga); volta se o render falhar
  const anterior = final + '.anterior';
  if (fs.existsSync(final)) fs.renameSync(final, anterior);
  let ok = true;
  for (const [exe, a, tipo] of passos) {
    const r = exec(v, exe, a, pr, env);
    if (tipo === 'review') { // revisão do animate: não trava, mas fica no log
      const res = r.saida.split('\n').filter((l) => /^(all cuts|narration|story arc|anchor|format|dead beats|text)/i.test(l.trim()) || /\bFAIL\b/.test(l)).slice(0, 12);
      log(`${v.id}: review → ${res.join(' | ') || 'sem resumo (veja lote.log)'}`);
      continue;
    }
    if (!r.ok) { ok = false; log(`${v.id}: FALHOU (código ${r.status}) em ${a.length ? path.basename(a[0]) : exe}`); break; }
  }
  if (ok && !fs.existsSync(final)) { ok = false; log(`${v.id}: o render terminou mas não achei o final novo em ${final}`); }
  if (fs.existsSync(anterior)) { if (ok) fs.rmSync(anterior); else if (!fs.existsSync(final)) fs.renameSync(anterior, final); }
  if (ok) {
    fs.mkdirSync(path.join(dir(v), 'out'), { recursive: true });
    fs.copyFileSync(final, path.join(dir(v), 'out', `${v.id}-${v.slug}.mp4`));
    for (const extra of ['renders/narration.srt', 'capitulos.txt']) { const f = path.join(pr, extra); if (fs.existsSync(f)) fs.copyFileSync(f, path.join(dir(v), 'out', path.basename(f))); }
  }
  v.status = ok ? 'pronto' : 'erro'; salvar();
  log(`${v.id}: ${v.status}`);
  if (ok) checar(v);
}

// ---------- QA automático do MP4 final (barreira antes do envio) ----------
// Falha: sem áudio, trecho preto >= 0,5 s no meio, short vertical com mais de 3 min, resolução fora de 1080x1920 / 1920x1080 / 1280x720.
// Aviso: imagem parada >= 4 s, silêncio >= 2 s no meio, volume longe de -14 LUFS, pico acima de -0,5 dBTP.
function qaArquivo(f) {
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

function checar(v) {
  const m = mp4(v); if (!m) return null;
  const q = qaArquivo(path.join(dir(v), 'out', m));
  fs.writeFileSync(path.join(dir(v), 'out', 'qa.json'), JSON.stringify(q, null, 1) + '\n');
  log(`${v.id}: QA ${q.ok ? 'ok' : 'FALHOU'} (${q.duracao} s, ${q.resolucao}${q.lufs != null ? `, ${q.lufs} LUFS` : ''})${q.falhas.length ? ' · falhas: ' + q.falhas.join('; ') : ''}${q.avisos.length ? ' · avisos: ' + q.avisos.join('; ') : ''}`);
  return q;
}

function qa() {
  const lista = alvo().filter((v) => mp4(v));
  if (!lista.length) { console.log('Nenhum vídeo com MP4 final em <id>-<slug>/out/.'); return; }
  for (const v of lista) checar(v);
  status();
}

// horários e frequência do canal.md: "- Horários: 18:00" (ou "YouTube 12:00 e 18:00"), "- Frequência: 2 por dia"
function agendaDoCanal() {
  const canal = canalDe(LOTE), cm = canal && path.join(canal, 'canal.md'), txt = cm && fs.existsSync(cm) ? fs.readFileSync(cm, 'utf8') : '';
  let h = /^-[ \t]*Hor[aá]rios?[^:\n]*:[ \t]*(.+)$/im.exec(txt)?.[1] || '';
  const yt = /youtube/i.exec(h); if (yt) h = h.slice(yt.index).split(/tiktok|instagram|reels/i)[0]; // ignora horários de outras redes (perfis antigos)
  const horas = [...h.matchAll(/(\d{1,2})[:h](\d{2})/g)].map((m) => `${m[1].padStart(2, '0')}:${m[2]}`);
  const porDia = +(/(\d+)\s*(?:v[ií]deos?\s*)?(?:por|\/)\s*dia/i.exec(/^-\s*Frequ[eê]ncia:\s*(.+)$/im.exec(txt)?.[1] || '')?.[1] || 0);
  const fuso = /^-\s*Fuso[^:\n]*:\s*(.+)$/im.exec(txt)?.[1]?.trim().replace(/^`|`$/g, '') || null;
  return { horas, porDia, fuso };
}
// Fuso do agendamento: "-03:00" (fixo), "UTC-3" / "GMT-03" ou um nome do banco de fusos ("America/Sao_Paulo",
// "Europe/Lisbon"), que acompanha o horário de verão na data de cada vídeo. Devolve (data, hora) → "-03:00".
const pad = (n) => String(n).padStart(2, '0');
const offsetTexto = (min) => `${min < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(min) / 60))}:${pad(Math.abs(min) % 60)}`;
function resolverFuso(f) {
  const s = String(f || '-03:00').trim();
  const m = /^(?:utc|gmt)?\s*([+-])\s*(\d{1,2})(?::?(\d{2}))?$/i.exec(s);
  if (m) { const t = offsetTexto((m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +(m[3] || 0))); return { nome: t, de: () => t }; }
  try { new Intl.DateTimeFormat('en-US', { timeZone: s }); } catch { return null; }
  const offsetEm = (t) => { // minutos entre a hora local desse fuso e o UTC, no instante t
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: s, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(t / 6e4) * 6e4) / 6e4);
  };
  return { nome: s, de: (data, hora) => { // a hora "data hora" nesse fuso: acha o instante e o offset dele
    const comoUTC = Date.parse(`${data}T${hora}:00Z`);
    return offsetTexto(offsetEm(comoUTC - offsetEm(comoUTC) * 6e4));
  } };
}
const diaLocal = (t) => new Date(t - new Date(t).getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const jaEnviado = (v) => !!(temLink(v) || lerJSON(path.join(dir(v), 'publicacao', 'youtube.json'), null)?.id);

// distribui os vídeos da fila nos próximos horários livres do canal; devolve as linhas da tabela do calendário
function agendar(fila) {
  const cfg = agendaDoCanal();
  const yt = [...new Set((opts.yt ? opts.yt.split(',') : cfg.horas.length ? cfg.horas : ['18:00']).map((x) => x.trim()).filter(Boolean))].sort();
  let porDia = Math.max(1, Math.floor(+(opts['por-dia'] || cfg.porDia || yt.length)) || 1);
  if (porDia > yt.length) { // nunca dois vídeos no mesmo dia e hora: um horário por vídeo
    console.log(`AVISO: ${porDia} vídeo(s) por dia, mas só ${yt.length} horário(s) (${yt.join(', ')}). Usando ${yt.length} por dia; para mais, ponha mais horários em "- Horários:" no canal.md (ex.: 12:00, 18:00) ou passe --yt.`);
    porDia = yt.length;
  }
  const fuso = resolverFuso(opts.fuso || cfg.fuso);
  if (!fuso) { console.log(`Fuso "${opts.fuso || cfg.fuso}" não reconhecido. Use "-03:00" ou um nome como "America/Sao_Paulo" (em "- Fuso:" no canal.md ou --fuso).`); process.exit(1); }
  const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
  const pular = new Set((opts.pular || '').split(',').map((s) => s.trim().slice(0, 3).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')).filter(Boolean));
  let inicio = opts.inicio;
  if (!inicio) { // o dia seguinte ao último vídeo já agendado do canal (fora os desta fila), e nunca antes de amanhã
    const canal = canalDe(LOTE), naFila = new Set(fila.map((v) => `${path.basename(LOTE)}/${v.id}-${v.slug}`));
    const firme = (st) => ['pronto', 'publicacao-ok', 'enviado-privado', 'agendado', 'postado'].includes(st); // datas de vídeos inacabados são provisórias
    const outros = serie.videos.filter((v) => !fila.includes(v) && firme(estado(v))).map((v) => v.postado?.publicaEm || v.agendamento?.youtube);
    const datas = [...(lerJSON(canal ? path.join(canal, 'historico.json') : '', { videos: [] }).videos || [])
      .filter((e) => !naFila.has(e.chave) && !e.chave.startsWith(path.basename(LOTE) + '/') && firme(e.status)).map((e) => e.postado?.publicaEm || e.agendamento?.youtube), ...outros].filter(Boolean).map((d) => d.slice(0, 10));
    const amanha = diaLocal(Date.now() + 864e5), ultimo = datas.sort().at(-1);
    inicio = ultimo && ultimo >= amanha ? new Date(Date.parse(ultimo + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10) : amanha;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio)) { console.log('--inicio precisa ser AAAA-MM-DD'); process.exit(1); }
  let dia = new Date(inicio + 'T12:00:00Z'), slot = 0;
  const linhas = [];
  for (const v of fila) {
    while (pular.has(DIAS[dia.getUTCDay()])) dia = new Date(dia.getTime() + 864e5);
    const data = dia.toISOString().slice(0, 10), hora = yt[slot % yt.length];
    v.agendamento = { youtube: `${data}T${hora}:00${fuso.de(data, hora)}` };
    linhas.push(`| ${DIAS[dia.getUTCDay()]} ${data.split('-').reverse().join('/')} | ${hora} | ${v.id} | ${v.titulo || v.slug} |`);
    const pj = path.join(dir(v), 'publicacao', 'publicacao.json');
    if (fs.existsSync(pj)) { const p = JSON.parse(fs.readFileSync(pj, 'utf8')); p.agendamento = v.agendamento; fs.writeFileSync(pj, JSON.stringify(p, null, 2) + '\n'); }
    if (++slot >= porDia) { slot = 0; dia = new Date(dia.getTime() + 864e5); }
  }
  salvar();
  return { linhas, resumo: `Fuso ${fuso.nome}. ${porDia} por dia, às ${yt.join(', ')}.` };
}

function calendario() {
  const futura = (v) => Date.parse(v.agendamento?.youtube || '') > Date.now();
  const fila = alvo().filter((v) => !jaEnviado(v) && (!opts.prontos || (['pronto', 'publicacao-ok'].includes(estado(v)) && !futura(v)))); // o que já subiu mantém a data do YouTube
  if (!fila.length) { console.log(opts.prontos ? 'Nenhum vídeo pronto sem envio: nada para agendar.' : 'Todos os vídeos deste lote já foram enviados: nada para agendar.'); return; }
  const { linhas, resumo } = agendar(fila);
  const todas = serie.videos.filter((v) => v.agendamento?.youtube).sort((a, b) => a.agendamento.youtube.localeCompare(b.agendamento.youtube))
    .map((v) => { const d = new Date(Date.parse(v.agendamento.youtube.slice(0, 10) + 'T12:00:00Z')); return `| ${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'][d.getUTCDay()]} ${v.agendamento.youtube.slice(0, 10).split('-').reverse().join('/')} | ${v.agendamento.youtube.slice(11, 16)} | ${v.id} | ${v.titulo || v.slug}${jaEnviado(v) ? ' (já no YouTube)' : ''} |`; });
  const md = [`# Calendário de postagem — ${serie.canal || path.basename(LOTE)}`, '', `${resumo} O botão Subir do app (ou "lote.mjs enviar") sobe cada vídeo agendado para essa hora; se a data passar antes de subir, ele ganha o próximo horário livre.`, '',
    '| Dia | Hora | # | Vídeo |', '|---|---|---|---|', ...todas].join('\n');
  fs.writeFileSync(path.join(LOTE, 'calendario.md'), md + '\n');
  console.log(`Agendados agora:\n${linhas.join('\n')}\n\n${md}`);
}

// ---------- histórico do canal ----------
const canalDe = (lote) => (path.basename(path.dirname(lote)) === 'lotes' ? path.dirname(path.dirname(lote)) : null);
const lerJSON = (f, def) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return def; } };
// 1ª frase falada do vídeo: roteiro do kit (work/script.txt) ou o do modo da video-animado
function ganchoDe(v) {
  const ler = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
  const txt = ler(path.join(dir(v), 'work', 'script.txt'));
  if (txt) return primeiraFrase(txt.split('\n').filter((l) => l.trim() && !l.startsWith('#')).join(' '));
  const pr = projeto(v); if (!pr) return '';
  const sj = lerJSON(path.join(pr, 'voice', 'script.json'), null), lj = lerJSON(path.join(pr, 'lines.json'), null), rj = lerJSON(path.join(pr, 'roteiro.json'), null);
  const t = sj?.lines?.[0]?.text || (Array.isArray(lj) ? lj[0]?.legenda || lj[0]?.text : null) || rj?.falas?.[0]?.texto || ler(path.join(pr, 'roteiro.txt'));
  return t ? primeiraFrase(t) : '';
}

function copiar(de, para) { // copia só se mudou
  if (!fs.existsSync(de)) return false;
  if (fs.existsSync(para)) { const a = fs.statSync(de), b = fs.statSync(para); if (a.size === b.size && b.mtimeMs >= a.mtimeMs) return true; }
  fs.copyFileSync(de, para); return true;
}
const ytId = (u) => /(?:shorts\/|[?&]v=|youtu\.be\/|live\/)([\w-]{11})/.exec(u || '')?.[1] || null;

function sincronizar() {
  const canal = canalDe(LOTE); if (!canal) return;
  const fh = path.join(canal, 'historico.json'), h = lerJSON(fh, { videos: [] }), nomeLote = path.basename(LOTE);
  for (const v of serie.videos) {
    const chave = `${nomeLote}/${v.id}-${v.slug}`;
    let e = h.videos.find((x) => x.chave === chave);
    if (!e) { e = { chave, criadoEm: new Date().toISOString().slice(0, 10) }; h.videos.push(e); }
    const pub = lerJSON(path.join(dir(v), 'publicacao', 'publicacao.json'), null);
    if (v.postado) e.postado = v.postado; else if (e.postado) v.postado = e.postado;
    Object.assign(e, { lote: nomeLote, id: v.id, slug: v.slug, titulo: pub?.titulo || v.titulo || v.slug, formato: formato(v), status: estado(v),
      agendamento: v.agendamento || pub?.agendamento || null, projeto: path.relative(canal, dir(v)).replace(/\\/g, '/') });
    const g = ganchoDe(v); if (g) e.gancho = g;
    if (v.molde && !MOLDES[v.molde]) console.log(`${v.id}: molde "${v.molde}" não existe (use um de: ${Object.keys(MOLDES).join(', ')}); vai pelo automático`);
    if (v.molde && MOLDES[v.molde]) { e.molde = v.molde; delete e.moldeAuto; }
    else { const m = moldeDaFrase(e.gancho); if (m) { e.molde = m; e.moldeAuto = true; } }
    const m = mp4(v);
    if (m) {
      const vd = path.join(canal, 'videos'), base = `${nomeLote}_${v.id}-${v.slug}`; fs.mkdirSync(vd, { recursive: true });
      const de = path.join(dir(v), 'out', m);
      if (copiar(de, path.join(vd, base + '.mp4'))) { e.arquivo = `videos/${base}.mp4`; e.duracaoS = Math.round(dur(de) || 0) || e.duracaoS; }
      if (pub?.capa?.vertical && copiar(path.join(dir(v), pub.capa.vertical), path.join(vd, base + '.jpg'))) e.capa = `videos/${base}.jpg`;
    }
  }
  h.videos.sort((a, b) => b.chave.localeCompare(a.chave));
  gravarAtomico(fh, JSON.stringify(h, null, 1) + '\n');
  gravarAtomico(path.join(canal, 'historico.md'), historicoMd(h, canal));
}

function historicoMd(h, canal) {
  const cm = path.join(canal, 'canal.md');
  const nome = (/^#\s*(.+)/m.exec(fs.existsSync(cm) ? fs.readFileSync(cm, 'utf8') : '') || [])[1]?.trim() || path.basename(canal);
  const n = (k) => h.videos.filter((e) => e.status === k).length;
  const fmt = (x) => (x == null ? '—' : x >= 1e6 ? (x / 1e6).toFixed(1).replace('.', ',') + ' mi' : x >= 1e3 ? (x / 1e3).toFixed(1).replace('.', ',') + ' mil' : String(x));
  const dt = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—');
  const linhas = h.videos.map((e) => {
    const yt = e.postado?.youtube ? `[YouTube](${e.postado.youtube})` : '';
    const mt = e.metricas?.youtube, ya = e.metricas?.youtubeAnalytics;
    return `| ${dt(e.postado?.data || e.agendamento?.youtube)} | ${e.lote} #${e.id} | ${String(e.titulo).replace(/\|/g, '/')} | ${e.formato || '—'} | ${e.molde ? MOLDES[e.molde]?.nome || e.molde : '—'}${e.moldeAuto ? '*' : ''} | ${e.status} | ${yt || '—'} | ${mt ? `${fmt(mt.views)} (${fmt(mt.viewsDia)}/dia, ${dt(mt.em)})` : '—'}${ya?.assistidoPct != null ? ` · ${Math.round(ya.assistidoPct)} % assistido` : ''} | ${e.arquivo ? `[mp4](${e.arquivo})` : '—'} |`;
  });
  const comViews = h.videos.filter((e) => e.metricas?.youtube?.viewsDia != null).sort((a, b) => b.metricas.youtube.viewsDia - a.metricas.youtube.viewsDia);
  return [`# Histórico — ${nome}`, '', `${h.videos.length} vídeo(s): ${n('postado')} no ar, ${n('agendado')} agendado(s), ${n('publicacao-ok') + n('pronto') + n('enviado-privado')} pronto(s) para postar, ${h.videos.length - n('postado') - n('agendado') - n('publicacao-ok') - n('pronto') - n('enviado-privado')} em produção. Atualizado em ${new Date().toLocaleString('pt-BR')}.`, '',
    'Gerado pelo lote.mjs (não edite à mão). Data = publicação, ou agendamento se ainda não foi ao ar. Views: `yt.mjs meus <canal>`; % assistido: `youtube.mjs metricas <canal>`.', '',
    '| Data | Lote | Título | Formato | Molde do gancho | Status | Link | Views | Arquivo |', '|---|---|---|---|---|---|---|---|---|', ...linhas, '', '\\* molde adivinhado pela 1ª frase (ponha "molde" no serie.json para fixar).',
    ...(comViews.length ? ['', '## Melhores por views/dia', '', ...comViews.slice(0, 5).map((e, i) => `${i + 1}. ${e.titulo} — ${fmt(e.metricas.youtube.viewsDia)}/dia (${e.formato})`)] : []), ''].join('\n');
}

function postado() {
  travarEnvio('postado');
  const id = pos[0], v = serie.videos.find((x) => x.id === id || x.slug === id);
  if (!v) { console.log(`Vídeo "${id}" não está neste lote (ids: ${serie.videos.map((x) => x.id).join(', ')})`); process.exit(1); }
  if (!opts.yt && !temLink(v)) { console.log('Falta o link do YouTube: lote.mjs postado <lote> <id> --yt <url>. Sem o link o vídeo não conta como no ar.'); process.exit(1); }
  if (opts.yt && !ytId(opts.yt)) { console.log('Link do YouTube não reconhecido: ' + opts.yt); process.exit(1); }
  v.postado = { ...(v.postado || {}), data: opts.data || v.postado?.data || new Date().toISOString().slice(0, 10) };
  if (opts.yt) { v.postado.youtube = opts.yt; v.postado.youtubeId = ytId(opts.yt); }
  const ag = v.agendamento?.youtube; // registro à mão no dia do calendário: o horário de publicação é o do calendário
  if (ag && ag.slice(0, 10) === v.postado.data) v.postado.publicaEm = ag; else if (opts.data) delete v.postado.publicaEm;
  console.log(`${v.id}: postado em ${v.postado.data}${opts.yt ? ' · ' + opts.yt : ''}`);
  status();
}

function historico() {
  const canal = path.resolve(arq), pl = path.join(canal, 'lotes');
  if (!fs.existsSync(pl)) { console.log(`Não achei ${pl}. Passe a pasta do canal (a que tem canal.md e lotes/).`); process.exit(1); }
  const lotes = fs.readdirSync(pl).filter((d) => fs.existsSync(path.join(pl, d, 'serie.json'))).sort();
  for (const l of lotes) { usarLote(path.join(pl, l, 'serie.json')); for (const v of serie.videos) v.status = estado(v); salvar(); }
  console.log(fs.readFileSync(path.join(canal, 'historico.md'), 'utf8'));
}

// ---------- envio para o YouTube (youtube.mjs da skill canal-publicacao) ----------
function registrar(v, reg) {
  const quando = v.agendamento?.youtube && reg.publicaEm && Date.parse(v.agendamento.youtube) === Date.parse(reg.publicaEm) ? v.agendamento.youtube : reg.publicaEm || reg.enviadoEm;
  v.postado = { ...(v.postado || {}), data: quando.slice(0, 10), youtube: reg.url, youtubeId: reg.id, publicaEm: reg.publicaEm || null };
  if (!reg.publicaEm) v.postado.privado = true; else delete v.postado.privado;
}

function enviar() {
  travarEnvio('enviar');
  const yt = opts.youtube ? path.resolve(opts.youtube) : path.resolve(AQUI, '../../canal-publicacao/tools/youtube.mjs');
  if (!fs.existsSync(yt)) { console.log(`Não achei ${yt} (skill canal-publicacao). Passe --youtube <caminho do youtube.mjs>.`); process.exit(1); }
  const canal = canalDe(LOTE), extra = canal ? ['--canal', canal] : [];
  for (const v of alvo()) {
    const fy = path.join(dir(v), 'publicacao', 'youtube.json'), ja = lerJSON(fy, null);
    if (ja?.id) { // já enviado: só registra e publica o comentário que estava esperando o vídeo ir ao ar
      registrar(v, ja);
      if (ja.comentarioPendente && !(ja.publicaEm && Date.parse(ja.publicaEm) > Date.now())) spawnSync(process.execPath, [yt, 'comentar', dir(v), ...extra], { stdio: 'inherit' });
      continue;
    }
    const e = estado(v);
    if (e !== 'publicacao-ok') { if (ids) console.log(`${v.id}: está em "${e}", precisa de publicacao-ok para enviar`); continue; }
    const fq = path.join(dir(v), 'out', 'qa.json'), m = mp4(v);
    const q = lerJSON(fq, null), velho = !q || fs.statSync(fq).mtimeMs < fs.statSync(path.join(dir(v), 'out', m)).mtimeMs;
    const res = velho ? checar(v) : q;
    if (!res.ok && !opts.forcar) { log(`${v.id}: não enviado, o QA falhou (${res.falhas.join('; ')}). Corrija e rode de novo, ou use --forcar se conferiu o vídeo.`); continue; }
    const quando = Date.parse(v.agendamento?.youtube || '');
    if (!(quando > Date.now() + 30 * 6e4)) { // sem data, ou a data já passou (ou falta menos de 30 min): próximo horário livre do canal
      const antes = v.agendamento?.youtube; agendar([v]);
      log(`${v.id}: ${antes ? `a data ${antes.slice(0, 16).replace('T', ' ')} já passou` : 'estava sem data'}, agendado para ${v.agendamento.youtube.slice(0, 16).replace('T', ' ')}`);
    }
    log(`${v.id}: enviando para o YouTube`);
    const r = spawnSync(process.execPath, [yt, 'enviar', dir(v), ...extra], { encoding: 'utf8', maxBuffer: 1 << 24 });
    const saida = (r.stdout || '') + (r.stderr || '');
    process.stdout.write(saida); fs.appendFileSync(path.join(LOTE, 'lote.log'), saida + '\n');
    const novo = lerJSON(fy, null);
    if (r.status && novo?.id) log(`${v.id}: o vídeo subiu, mas um passo depois falhou (código ${r.status}): confira capa, playlist e comentário acima`);
    if (!novo?.id) {
      log(`${v.id}: envio FALHOU`);
      if (r.status === 3 || /cota|login|limite de uploads/i.test(saida)) { log('parando o envio: resolva o problema acima e rode de novo (os já enviados não sobem de novo)'); break; }
      continue;
    }
    registrar(v, novo); salvar();
    log(`${v.id}: ${novo.url}${novo.publicaEm ? ' · vai ao ar ' + (v.agendamento?.youtube || novo.publicaEm) : ' · PRIVADO (sem agendamento)'}`);
  }
  status();
}

// ---------- limpeza de disco ----------
const LIXO = ['frames', 'stills', 'node_modules', 'out/music.wav', 'out/sfx.wav', 'out/premix.wav', 'out/voice44.wav', 'out/mix_final.wav'];
function tamanho(f) {
  const st = fs.statSync(f);
  return st.isDirectory() ? fs.readdirSync(f).reduce((s, x) => s + tamanho(path.join(f, x)), 0) : st.size;
}
const mb = (b) => (b >= 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.round(b / 1e6) + ' MB');

function limpar() {
  const series = SERIE ? [SERIE] : fs.readdirSync(path.join(arq, 'lotes')).sort().map((d) => path.join(arq, 'lotes', d, 'serie.json')).filter((f) => fs.existsSync(f));
  let total = 0, n = 0;
  for (const s of series) {
    usarLote(s);
    let mudou = false;
    for (const v of alvo()) {
      const e = estado(v);
      if (!(e === 'postado' || (opts['incluir-agendados'] && e === 'agendado'))) continue;
      // trava: só limpa se o MP4 final está guardado, igual, em <canal>/videos/
      const canal = canalDe(LOTE), m = mp4(v), guardado = canal && m && path.join(canal, 'videos', `${path.basename(LOTE)}_${v.id}-${v.slug}.mp4`);
      if (!guardado || !fs.existsSync(guardado) || fs.statSync(guardado).size !== fs.statSync(path.join(dir(v), 'out', m)).size) {
        console.log(`${path.basename(LOTE)} ${v.id}-${v.slug}: pulado, o MP4 final não está guardado em <canal>/videos/ (rode "lote.mjs status" para copiar)`); continue;
      }
      const itens = LIXO.map((f) => path.join(dir(v), f)).filter((f) => fs.existsSync(f)).map((f) => [f, tamanho(f)]).filter(([, t]) => t > 0);
      if (!itens.length) continue;
      const t = itens.reduce((x, [, b]) => x + b, 0); total += t; n++;
      console.log(`${path.basename(LOTE)} ${v.id}-${v.slug}: ${mb(t)} (${itens.map(([f]) => path.relative(dir(v), f).replace(/\\/g, '/')).join(', ')})`);
      if (opts.apagar) { for (const [f] of itens) fs.rmSync(f, { recursive: true, force: true }); v.limpo = new Date().toISOString().slice(0, 10); mudou = true; }
    }
    if (mudou) salvar();
  }
  if (!n) console.log('Nada para limpar (só entram vídeos já no ar, com o MP4 guardado em <canal>/videos/).');
  else console.log(opts.apagar ? `Apagado: ${mb(total)} de ${n} vídeo(s). Roteiro, voz, story.js, publicacao/ e o MP4 ficaram.` : `${n} vídeo(s), ${mb(total)} a liberar. Nada foi apagado: rode de novo com --apagar.`);
}

const cmds = { status, vozes, narrar, timing, render, qa, calendario, postado, enviar, limpar, historico };
if (!cmds[cmd]) { console.log('Comando desconhecido: ' + cmd); process.exit(1); }
await cmds[cmd]();
