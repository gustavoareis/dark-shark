// horários e frequência do canal.md: "- Horários: 18:00" (ou "YouTube 12:00 e 18:00"), "- Frequência: 2 por dia"
export function agendaDoCanal(txt) {
  let h = /^-[ \t]*Hor[aá]rios?[^:\n]*:[ \t]*(.+)$/im.exec(txt)?.[1] || '';
  const yt = /youtube/i.exec(h); if (yt) h = h.slice(yt.index).split(/tiktok|instagram|reels/i)[0]; // ignora horários de outras redes (perfis antigos)
  const horas = [...h.matchAll(/(\d{1,2})[:h](\d{2})/g)].map((m) => `${m[1].padStart(2, '0')}:${m[2]}`);
  const porDia = +(/(\d+)\s*(?:v[ií]deos?\s*)?(?:por|\/)\s*dia/i.exec(/^-[ \t]*Frequ[eê]ncia:[ \t]*(.+)$/im.exec(txt)?.[1] || '')?.[1] || 0);
  const fuso = /^-[ \t]*Fuso[^:\n]*:[ \t]*(.+)$/im.exec(txt)?.[1]?.trim().replace(/^`|`$/g, '') || null;
  return { horas, porDia, fuso };
}
// Fuso do agendamento: "-03:00" (fixo), "UTC-3" / "GMT-03" ou um nome do banco de fusos ("America/Sao_Paulo",
// "Europe/Lisbon"), que acompanha o horário de verão na data de cada vídeo. Devolve (data, hora) → "-03:00".
const pad = (n) => String(n).padStart(2, '0');
const offsetTexto = (min) => `${min < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(min) / 60))}:${pad(Math.abs(min) % 60)}`;
function resolverFuso(f) {
  const s = String(f || '-03:00').trim();
  const m = /^(?:utc|gmt)?\s*([+-])\s*(\d{1,2})(?::?(\d{2}))?$/i.exec(s);
  if (m) {
    if (+m[2] > 23 || +m[3] > 59) return null;
    const t = offsetTexto((m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +(m[3] || 0)));
    return { nome: t, de: () => t };
  }
  let formato;
  try {
    formato = new Intl.DateTimeFormat('en-US', {
      timeZone: s, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    });
  } catch { return null; }
  const offsetEm = (t) => {
    const p = Object.fromEntries(formato.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(t / 6e4) * 6e4) / 6e4);
  };
  return { nome: s, de: (data, hora) => { // a hora "data hora" nesse fuso: acha o instante e o offset dele
    const comoUTC = Date.parse(`${data}T${hora}:00Z`);
    return offsetTexto(offsetEm(comoUTC - offsetEm(comoUTC) * 6e4));
  } };
}

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];

function horario(valor) {
  const m = /^(\d{1,2})[:h](\d{2})$/.exec(valor.trim());
  if (!m || +m[1] > 23 || +m[2] > 59) throw new Error(`Horário inválido "${valor}". Use HH:MM.`);
  return `${pad(m[1])}:${m[2]}`;
}

// Calcula o lote inteiro antes de alterar os arquivos de publicação.
export function planejar(quantidade, inicio, cfg, opts) {
  const dia = new Date(inicio + 'T12:00:00Z');
  if (!Number.isFinite(dia.getTime()) || dia.toISOString().slice(0, 10) !== inicio) {
    throw new Error('--inicio precisa ser uma data válida em AAAA-MM-DD');
  }
  const horarios = opts.yt != null ? opts.yt.split(',') : cfg.horas.length ? cfg.horas : ['18:00'];
  const yt = [...new Set(horarios.map(horario))].sort();
  const pedidos = Number(opts['por-dia'] ?? (cfg.porDia || yt.length));
  if (!Number.isInteger(pedidos) || pedidos < 1) throw new Error('--por-dia precisa ser um inteiro positivo');
  const porDia = Math.min(yt.length, pedidos);
  const aviso = pedidos > porDia
    ? `AVISO: ${pedidos} vídeo(s) por dia, mas só ${yt.length} horário(s) (${yt.join(', ')}). Usando ${porDia} por dia.`
    : null;
  const fuso = resolverFuso(opts.fuso || cfg.fuso);
  if (!fuso) throw new Error(`Fuso "${opts.fuso || cfg.fuso}" não reconhecido. Use "-03:00" ou "America/Sao_Paulo".`);
  const pular = new Set((opts.pular || '').split(',').map((s) =>
    s.trim().slice(0, 3).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')));
  if (DIAS.every((d) => pular.has(d))) throw new Error('--pular precisa deixar pelo menos um dia livre');

  const datas = [];
  for (let i = 0; i < quantidade; i++) {
    while (pular.has(DIAS[dia.getUTCDay()])) dia.setUTCDate(dia.getUTCDate() + 1);
    const data = dia.toISOString().slice(0, 10);
    const hora = yt[i % porDia];
    datas.push(`${data}T${hora}:00${fuso.de(data, hora)}`);
    if ((i + 1) % porDia === 0) dia.setUTCDate(dia.getUTCDate() + 1);
  }
  return { datas, aviso, resumo: `Fuso ${fuso.nome}. ${porDia} por dia, às ${yt.slice(0, porDia).join(', ')}.` };
}

export function linhaCalendario(v, enviado = false) {
  const data = v.agendamento.youtube.slice(0, 10);
  const hora = v.agendamento.youtube.slice(11, 16);
  const dia = DIAS[new Date(data + 'T12:00:00Z').getUTCDay()];
  return `| ${dia} ${data.split('-').reverse().join('/')} | ${hora} | ${v.id} | ${v.titulo || v.slug}${enviado ? ' (já no YouTube)' : ''} |`;
}
