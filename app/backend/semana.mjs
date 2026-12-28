// Relatório da semana: atualiza os números de um canal (ou de todos) e diz o que repetir no próximo lote.
//
//   node semana.mjs [<pastaDoCanal | pastaDosCanais>] [--sem-rede] [--dias 90]
//
// Padrão: ~/canais (todos os canais). Para cada canal:
//   1. lote.mjs historico         (canal-producao) refaz o histórico e o molde do gancho de cada vídeo
//   2. yt.mjs meus                (canal-pesquisa) views e views/dia; precisa da chave da YouTube Data API
//   3. youtube.mjs metricas       (canal-publicacao) retenção, % assistido, feed de Shorts; só com o login do canal
//      youtube.mjs diario         (canal-publicacao) views, horas, inscritos e receita por dia do canal (app do painel)
//   4. grava pesquisa/<data>-semana.md e .json: moldes de gancho que seguram, formato que o algoritmo empurra,
//      vídeos que morreram, o que vai ao ar, lotes parados, disco a liberar
// --sem-rede pula os passos 2 e 3 (só arquivos locais). O app (Dark Shark) mostra o resultado na aba Painel.
// Falha em um passo (sem chave, sem login, sem internet) não para o relatório: vira um aviso nele.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { AQUI, canaisEm, lerCanal, discoLiberavel, hoje, MOLDES } from './dados.mjs';

const args = process.argv.slice(2), opts = {}, pos = [];
for (let i = 0; i < args.length; i++) { const a = args[i]; if (!a.startsWith('--')) pos.push(a); else if (a === '--sem-rede') opts.semRede = true; else opts[a.slice(2)] = args[++i]; }
if (pos[0] === 'ajuda' || opts.ajuda !== undefined) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\nimport')[0]); process.exit(0); }

const alvo = path.resolve(pos[0] || path.join(os.homedir(), 'canais'));
const canais = canaisEm(alvo);
if (!canais.length) { console.log(`Nenhum canal em ${alvo} (um canal é uma pasta com canal.md, historico.json ou lotes/).`); process.exit(1); }

const SK = path.resolve(AQUI, '../../skills');
const ferramenta = (s, f) => { const p = path.join(SK, s, 'tools', f); return fs.existsSync(p) ? p : null; };
const LOTE = ferramenta('canal-producao', 'lote.mjs'), YT = ferramenta('canal-pesquisa', 'yt.mjs'), YTA = ferramenta('canal-publicacao', 'youtube.mjs');

function rodar(script, a, cwd) {
  const r = spawnSync(process.execPath, [script, ...a], { cwd, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 15 * 60000, env: process.env });
  const saida = ((r.stdout || '') + (r.stderr || '')).trim();
  return { ok: r.status === 0, fim: saida.split('\n').filter(Boolean).slice(-2).join(' / ').slice(0, 240) };
}

const pct = (x) => (x == null ? '—' : `${Math.round(x)} %`);
const num = (x) => (x == null ? '—' : x >= 1e6 ? (x / 1e6).toFixed(1).replace('.', ',') + ' mi' : x >= 1e3 ? (x / 1e3).toFixed(1).replace('.', ',') + ' mil' : String(Math.round(x)));
const cel = (s) => String(s ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
const mb = (b) => (b >= 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.round(b / 1e6) + ' MB');
const dt = (d) => (d ? d.split('-').reverse().join('/') : '—');

for (const canal of canais) {
  const nome = path.basename(canal), avisos = [];
  console.log(`\n== ${nome}`);
  const temLotes = fs.existsSync(path.join(canal, 'lotes'));
  if (LOTE && temLotes) { const r = rodar(LOTE, ['historico', canal]); if (!r.ok) avisos.push(`histórico: ${r.fim}`); }
  if (!opts.semRede) {
    const h = (() => { try { return JSON.parse(fs.readFileSync(path.join(canal, 'historico.json'), 'utf8')); } catch { return null; } })();
    const temLinks = h?.videos?.some((e) => e.postado?.youtube);
    if (YT && temLinks) { process.stdout.write('  views (yt.mjs meus)… '); const r = rodar(YT, ['meus', canal], canal); console.log(r.ok ? 'ok' : 'falhou'); if (!r.ok) avisos.push(`views: ${r.fim}`); }
    if (YTA && temLinks && fs.existsSync(path.join(canal, '.youtube', 'token.json'))) {
      process.stdout.write('  Analytics (youtube.mjs metricas)… ');
      const r = rodar(YTA, ['metricas', canal, '--dias', String(opts.dias || 90)], canal); console.log(r.ok ? 'ok' : 'falhou');
      if (!r.ok) avisos.push(`Analytics: ${r.fim}`);
    } else if (temLinks) avisos.push('sem login do YouTube neste canal: sem retenção nem % assistido (só views). Login: skill canal-publicacao.');
    if (YTA && fs.existsSync(path.join(canal, '.youtube', 'token.json'))) { // série diária do canal (gráfico e receita no app)
      process.stdout.write('  números do canal (youtube.mjs diario)… ');
      const r = rodar(YTA, ['diario', canal], canal); console.log(r.ok ? 'ok' : 'falhou');
      if (!r.ok) avisos.push(`números do canal: ${r.fim}`);
    }
    if (LOTE && temLotes) rodar(LOTE, ['historico', canal]); // grava as métricas novas no historico.md
  }

  const d = lerCanal(canal), disco = discoLiberavel(canal);
  const rel = { ...d, disco, avisos, semRede: !!opts.semRede };
  const linhaMolde = (g) => `| ${g.nome} | ${g.n}${g.n < 2 ? ' (pouco)' : ''} | ${pct(g.ret3)} | ${pct(g.assist)} | ${num(g.vdia)} | ${pct(g.feed)} |`;
  const linhaVideo = (v) => `| ${cel(v.titulo)} | ${cel(v.moldeNome)} | ${v.formato} | ${dt(v.pub)} | ${num(v.vdia)} | ${pct(v.ret3)} | ${pct(v.assist)} |`;
  const tabV = (vs) => (vs.length ? ['| Título | Molde | Formato | No ar desde | Views/dia | Ret. 3 s | % assistido |', '|---|---|---|---|---|---|---|', ...vs.map(linhaVideo)] : ['—']);
  const md = [
    `# Semana do canal ${d.nome} — ${dt(hoje())}`, '',
    `${d.totais.noAr} no ar · ${d.totais.agendados} agendado(s) · ${d.totais.prontos} pronto(s) para postar · ${d.totais.producao} em produção${d.totais.erros ? ` · **${d.totais.erros} com erro**` : ''}. Mediana do canal: ${num(d.geral.vdia)} views/dia, ${pct(d.geral.ret3)} em ~3 s, ${pct(d.geral.assist)} assistido.`, '',
    ...(avisos.length ? ['> ' + avisos.join('\n> '), ''] : []),
    '## Para o próximo lote', '', ...d.recomendacoes.map((r) => `- ${r}`), '',
    '## Moldes de gancho (do que mais segura em ~3 s)', '',
    ...(d.moldes.length ? ['| Molde | Vídeos | Ret. 3 s | % assistido | Views/dia | Feed Shorts |', '|---|---|---|---|---|---|', ...d.moldes.map(linhaMolde)] : ['Sem métricas ainda.']), '',
    `Moldes: ${Object.entries(MOLDES).map(([, m]) => `${m.nome} ("${m.ex}")`).join('; ')}.`, '',
    '## Formatos (views/dia)', '', ...(d.formatos.length ? d.formatos.map((g) => `- ${g.nome}: ${num(g.vdia)} views/dia, ${pct(g.ret3)} em ~3 s, ${pct(g.feed)} vindo do feed de Shorts (${g.n} vídeo(s))`) : ['—']), '',
    '## Postados nos últimos 7 dias', '', ...tabV(d.semana), '',
    '## Morreram (5+ dias no ar, menos da metade da mediana de views/dia)', '', ...tabV(d.morreram), '',
    '## Pendências', '',
    `- **Vai ao ar nos próximos 14 dias:** ${d.calendario.length ? d.calendario.map((c) => `${dt(c.data)}: ${cel(c.titulo)}${c.enviado ? '' : ' (ainda não subiu)'}`).join('; ') : 'nada agendado'}.`,
    `- **Lotes com vídeo por terminar:** ${d.lotes.length ? d.lotes.map((l) => `${l.lote} (${l.videos.length} vídeo(s): ${l.videos.map((v) => `${v.id} ${v.status}${v.qa === 'falhou' ? ' QA FALHOU' : ''}`).join(', ')})`).join('; ') : 'nenhum'}.`,
    `- **Pauta:** ${d.pauta.ideias} ideia(s) na fila, ${d.pauta.altas} de prioridade alta.${d.pauta.altas < 7 ? ' Pouca coisa para o próximo lote: rode a pesquisa (skill canal-pesquisa).' : ''}`,
    `- **Disco:** ${disco.bytes ? `${mb(disco.bytes)} a liberar em ${disco.videos} vídeo(s) já no ar (\`lote.mjs limpar ${canal} --apagar\`).` : 'nada a liberar.'}`, '',
    `Gerado por canal-painel/tools/semana.mjs${opts.semRede ? ' sem rede (números da última atualização)' : ''}. Molde adivinhado pela 1ª frase quando o serie.json não diz.`, '',
  ].join('\n');
  fs.mkdirSync(path.join(canal, 'pesquisa'), { recursive: true });
  const base = path.join(canal, 'pesquisa', `${hoje()}-semana`);
  fs.writeFileSync(base + '.md', md);
  fs.writeFileSync(base + '.json', JSON.stringify(rel, null, 1) + '\n');
  console.log(`  ${d.recomendacoes[0] || ''}`);
  if (avisos.length) console.log('  avisos: ' + avisos.join(' | '));
  console.log(`  relatório: ${base}.md`);
}

console.log('\nPronto. Veja os números na aba Painel do app (Dark Shark).');
