import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarCanal, lote, videosDe, lerJSON, gravarJSON } from './ajuda.mjs';
import { agendaDoCanal, planejar } from '../core/producao/calendario.mjs';

const tres = [{ id: '01', slug: 'a' }, { id: '02', slug: 'b' }, { id: '03', slug: 'c' }];
const datas = (serie) => Object.values(videosDe(serie)).map((v) => v.agendamento.youtube);

test('calendário: nunca dois vídeos no mesmo dia e hora', () => {
  const c = criarCanal({ perfil: '- Frequência: 2 por dia\n- Horários: 18:00\n', videos: tres });
  const r = lote(['calendario', c.lote, '--inicio', '2027-02-01']);
  assert.equal(r.status, 0, r.saida);
  assert.match(r.saida, /AVISO: 2 vídeo\(s\) por dia, mas só 1 horário/);
  assert.deepEqual(datas(c.serie), ['2027-02-01T18:00:00-03:00', '2027-02-02T18:00:00-03:00', '2027-02-03T18:00:00-03:00']);
});

test('calendário: dois horários, dois por dia', () => {
  const c = criarCanal({ perfil: '- Frequência: 2 por dia\n- Horários: 18:00, 12:00\n', videos: tres });
  lote(['calendario', c.lote, '--inicio', '2027-02-01']);
  assert.deepEqual(datas(c.serie), ['2027-02-01T12:00:00-03:00', '2027-02-01T18:00:00-03:00', '2027-02-02T12:00:00-03:00']);
});

test('calendário: pula os dias pedidos', () => {
  const c = criarCanal({ perfil: '- Horários: 18:00\n', videos: tres });
  lote(['calendario', c.lote, '--inicio', '2027-02-05', '--pular', 'sab,dom']); // 05/02/2027 é sexta
  assert.deepEqual(datas(c.serie).map((d) => d.slice(0, 10)), ['2027-02-05', '2027-02-08', '2027-02-09']);
});

test('calendário: começa no dia seguinte ao último vídeo já agendado', () => {
  const c = criarCanal({ perfil: '- Horários: 18:00\n', videos: tres });
  const s = lerJSON(c.serie);
  s.videos[2].postado = { data: '2099-03-10', youtube: 'https://www.youtube.com/shorts/abcdefghijk', youtubeId: 'abcdefghijk', publicaEm: '2099-03-10T18:00:00-03:00' };
  gravarJSON(c.serie, s);
  lote(['calendario', c.lote]);
  const v = videosDe(c.serie);
  assert.equal(v['01'].agendamento.youtube, '2099-03-11T18:00:00-03:00');
  assert.equal(v['02'].agendamento.youtube, '2099-03-12T18:00:00-03:00');
});

test('calendário: fuso do canal.md, fixo ou por nome (com horário de verão)', () => {
  const c = criarCanal({ perfil: '- Horários: 18:00\n- Fuso: Europe/Lisbon\n', videos: [{ id: '01', slug: 'a' }] });
  const em = (inicio, ...extra) => { const r = lote(['calendario', c.lote, '--inicio', inicio, ...extra]); assert.equal(r.status, 0, r.saida); return datas(c.serie)[0]; };
  assert.equal(em('2027-07-10'), '2027-07-10T18:00:00+01:00'); // verão em Lisboa
  assert.equal(em('2027-01-10'), '2027-01-10T18:00:00+00:00');
  assert.equal(em('2027-01-10', '--fuso', 'America/Sao_Paulo'), '2027-01-10T18:00:00-03:00');
  assert.equal(em('2027-01-10', '--fuso', 'UTC+5:30'), '2027-01-10T18:00:00+05:30');
  const r = lote(['calendario', c.lote, '--fuso', 'Marte/Base']);
  assert.equal(r.status, 1);
  assert.match(r.saida, /não reconhecido/);
});

test('calendário: horários equivalentes ocupam uma única vaga e campos vazios não leem a próxima linha', () => {
  const cfg = agendaDoCanal('- Fuso:\n- Frequência:\n- Observação: 7 por dia\n');
  assert.equal(cfg.fuso, null);
  assert.equal(cfg.porDia, 0);
  const { datas } = planejar(3, '2028-02-28', cfg, { yt: '12:00,09:00,9h00' });
  assert.deepEqual(datas, ['2028-02-28T09:00:00-03:00', '2028-02-28T12:00:00-03:00', '2028-02-29T09:00:00-03:00']);
});

test('calendário: rejeita dias, fusos e horários impossíveis antes de alterar o lote', () => {
  const c = criarCanal({ videos: tres });
  const antes = lerJSON(c.serie);
  for (const [opcao, valor, mensagem] of [
    ['--inicio', '2027-02-29', /data válida/],
    ['--yt', '24:10', /Horário inválido/],
    ['--fuso', 'UTC+01:65', /não reconhecido/],
    ['--pular', 'dom,seg,ter,qua,qui,sex,sáb', /dia livre/],
    ['--por-dia', '0', /inteiro positivo/],
  ]) {
    const r = lote(['calendario', c.lote, opcao, valor]);
    assert.equal(r.status, 1, r.saida);
    assert.match(r.saida, mensagem);
    assert.deepEqual(lerJSON(c.serie), antes);
  }
});
