// Lê a saída do "claude -p --output-format stream-json --verbose" (uma linha JSON por evento) e a transforma no log
// legível da gaveta Tarefas, ao vivo: o que o Claude escreve, cada ferramenta que ele usa e os erros. No fim, o
// evento "result" traz o resumo e as permissões negadas (comandos fora da lista que o app libera), que o app anota
// no pendencias.md para o usuário ver por que um vídeo "parou".

const curto = (s, n = 160) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

// uma linha para cada uso de ferramenta: "Bash: node lote.mjs status ..." / "Write: lotes/x/serie.json"
export function resumoFerramenta(nome, e = {}) {
  const alvo = e.command ?? e.file_path ?? e.path ?? e.pattern ?? e.skill ?? e.url ?? e.description;
  return `${nome}${alvo != null ? `: ${curto(alvo)}` : ''}`;
}

// texto (ou null) de um evento do stream-json; o evento "result" fica guardado em estado.resultado
export function textoDoEvento(o, estado) {
  if (o?.type === 'assistant') {
    const partes = [];
    for (const c of o.message?.content || []) {
      if (c.type === 'text' && c.text?.trim()) { partes.push(c.text.trim()); estado.ultimoTexto = c.text.trim(); }
      else if (c.type === 'tool_use') partes.push(`→ ${resumoFerramenta(c.name, c.input)}`);
    }
    return partes.join('\n') || null;
  }
  if (o?.type === 'user') {
    const erros = (o.message?.content || []).filter((c) => c?.type === 'tool_result' && c.is_error)
      .map((c) => `  ✗ ${curto(Array.isArray(c.content) ? c.content.map((x) => x.text || '').join(' ') : c.content)}`);
    return erros.join('\n') || null;
  }
  if (o?.type === 'result') {
    estado.resultado = { erro: !!o.is_error || (o.subtype && o.subtype !== 'success'), tipo: o.subtype, texto: o.result || '', negadas: o.permission_denials || [], custo: o.total_cost_usd ?? null, turnos: o.num_turns ?? null };
    const repetido = (o.result || '').trim() === (estado.ultimoTexto || ''); // o resumo final já apareceu acima
    return `\n[resultado${estado.resultado.erro ? `: ERRO (${o.subtype})` : ''}]${repetido ? ' (o texto acima)' : `\n${o.result || ''}`}`;
  }
  return null; // init, stream_event, status, rate_limit...: não interessam no log
}

// leitor por pedaços: junta as linhas quebradas entre um "data" e outro
export function criarLeitor() {
  const estado = { resultado: null };
  let resto = '';
  const linha = (l) => {
    if (!l.trim()) return null;
    let o; try { o = JSON.parse(l); } catch { return l; } // não é JSON (aviso do próprio CLI): vai como está
    return textoDoEvento(o, estado);
  };
  return {
    estado,
    ler(pedaco) { const ls = (resto + pedaco).split('\n'); resto = ls.pop(); return ls.map(linha).filter(Boolean); },
    fim() { const l = resto; resto = ''; return [linha(l)].filter(Boolean); },
  };
}

// trecho para o pendencias.md com o que a IA quis rodar e não pôde (repetidos aparecem uma vez); serve ao Claude e ao Codex
const PORQUE = {
  claude: 'pelo app ele só pode ler e escrever arquivos e rodar node, python, ffmpeg e afins',
  codex: 'pelo app ele roda numa sandbox que só escreve na pasta dos canais, nas skills e nas pastas dos vídeos',
};
export function textoNegadas(titulo, negadas, quando = new Date(), motor = { id: 'claude', nome: 'Claude', programa: 'Claude Code' }) {
  const itens = [...new Set(negadas.map((n) => resumoFerramenta(n.tool_name, n.tool_input)))];
  if (!itens.length) return '';
  return [`## ${quando.toLocaleString('pt-BR')} · ${titulo}`, '',
    `O ${motor.nome} tentou e não teve permissão (${PORQUE[motor.id] || PORQUE.claude}):`,
    ...itens.map((i) => `- ${i.replace(/`/g, "'")}`), '',
    `Se algum era necessário, rode você mesmo ou peça pelo chat do ${motor.programa}, e clique em Produzir de novo.`, '', ''].join('\n');
}
