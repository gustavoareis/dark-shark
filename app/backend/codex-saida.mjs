// Lê a saída do "codex exec --json" (uma linha JSON por evento) e a transforma no log legível da gaveta Tarefas,
// ao vivo, no mesmo formato do claude-saida.mjs: o que o Codex escreve, cada comando e arquivo que ele mexe, e os
// erros. No fim (turn.completed ou turn.failed) estado.resultado tem o mesmo desenho do Claude, para o app tratar
// os dois igual. Comandos recusados (status "declined") viram as "negadas" do pendencias.md.
//
// Eventos: thread.started, turn.started, turn.completed {usage}, turn.failed {error.message}, error {message},
// item.started / item.updated / item.completed {item}. Itens: agent_message {text}, reasoning {text},
// command_execution {command, aggregated_output, exit_code, status}, file_change {changes[{path, kind}], status},
// mcp_tool_call {server, tool, error, status}, web_search {query}, todo_list {items}, error {message}.
import { resumoFerramenta } from './claude-saida.mjs';

const curto = (s, n = 160) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const ultimaLinha = (s) => String(s || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean).at(-1) || '';
const KIND = { add: 'novo', delete: 'apagado', update: 'editado' };

// texto (ou null) de um evento; o fim do turno fica guardado em estado.resultado
export function textoDoEvento(o, estado) {
  const it = o?.item;
  if (o?.type === 'item.started' && it) {
    if (it.type === 'command_execution') return `→ ${resumoFerramenta('Shell', { command: it.command })}`;
    if (it.type === 'mcp_tool_call') return `→ MCP ${it.server}.${it.tool}`;
    if (it.type === 'web_search' && it.query) return `→ Busca: ${curto(it.query)}`;
    return null;
  }
  if (o?.type === 'item.completed' && it) {
    switch (it.type) {
      case 'agent_message': { const t = String(it.text || '').trim(); if (!t) return null; estado.ultimoTexto = t; return t; }
      case 'command_execution':
        if (it.status === 'declined') { estado.negadas.push({ tool_name: 'Shell', tool_input: { command: it.command } }); return `  ✗ recusado: ${curto(it.command)}`; }
        if (it.status === 'failed' || (it.exit_code != null && it.exit_code !== 0)) return `  ✗ (código ${it.exit_code ?? '?'}) ${curto(ultimaLinha(it.aggregated_output) || it.command)}`;
        return null;
      case 'file_change': {
        const arqs = (it.changes || []).map((c) => `${c.path}${KIND[c.kind] && c.kind !== 'update' ? ` (${KIND[c.kind]})` : ''}`);
        if (!arqs.length) return null;
        return `${it.status === 'failed' ? '  ✗ não gravou' : '→ Arquivos'}: ${curto(arqs.join(', '))}`;
      }
      case 'mcp_tool_call': return it.status === 'failed' ? `  ✗ ${it.server}.${it.tool}: ${curto(it.error?.message)}` : null;
      case 'error': return `  ${it.severity === 'warning' ? '⚠' : '✗'} ${curto(it.message)}`;
      default: return null; // reasoning, todo_list, web_search concluída...: não interessam no log
    }
  }
  if (o?.type === 'turn.completed' || o?.type === 'turn.failed') {
    const erro = o.type === 'turn.failed', msg = o.error?.message || '';
    estado.resultado = { erro, tipo: erro ? 'turn.failed' : 'success', texto: erro ? msg : estado.ultimoTexto || '', negadas: estado.negadas, custo: null, turnos: null, uso: o.usage || null };
    return erro ? `\n[resultado: ERRO]\n${msg}` : `\n[resultado]${estado.ultimoTexto ? ' (o texto acima)' : ''}`;
  }
  if (o?.type === 'error') return `  ✗ ${curto(o.message, 400)}`;
  return null; // thread.started, turn.started, item.updated
}

// leitor por pedaços: junta as linhas quebradas entre um "data" e outro
export function criarLeitor() {
  const estado = { resultado: null, negadas: [] };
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
