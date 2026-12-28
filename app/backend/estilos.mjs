import { biblioteca, escolherEstilo, estilo } from '../../integrations/lemo-opuscar/biblioteca.mjs';

export const lemo = biblioteca();

export function pedidoEstilo(id, tema, nicho) {
  if (!id) return '';
  const auto = id === 'auto';
  const escolhido = estilo(auto ? escolherEstilo(tema, nicho) : id);
  const instrucao = auto
    ? `Use o estilo automático por tema. Grave "estiloLemo":"auto". Para o tema informado, a sugestão é ${escolhido.nome}.`
    : `Use ${escolhido.nome} e grave "estiloLemo":"${escolhido.id}".`;
  return `\nEm cada vídeo do serie.json grave "skill":"video-animado", "modo":"estilos". ${instrucao} Inclua um título descritivo. Não baixe nem renderize durante a escrita dos roteiros.`;
}

export function estiloDoVideo(v, nicho) {
  if (v.skill !== 'video-animado' || v.modo !== 'estilos' || !v.estiloLemo) return null;
  return estilo(v.estiloLemo === 'auto' ? escolherEstilo(v.titulo, v.slug, nicho) : v.estiloLemo);
}

export function instrucaoMontagem(v, nicho) {
  const item = estiloDoVideo(v, nicho);
  if (!item) return '';
  return `\nEstilo obrigatório: ${item.nome} (${item.id}). Leia ${lemo.lib}/styles/${item.id}/STYLE.md e siga engines/animado/estilos/MODO.md. Crie o projeto com lines.json a partir do roteiro aprovado e grave "projeto" antes de narrar. O modo já gera os tempos de cada palavra. Grave "estiloLemo":"${item.id}", "projeto", os comandos "render" e o caminho "final" no serie.json antes de marcar stills-ok. O painel renderiza depois.`;
}
