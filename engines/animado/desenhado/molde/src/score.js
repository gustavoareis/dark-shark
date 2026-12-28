  // =====================================================================
  //  TRILHA (dentro do buildScore do kit/score-head.js). Fica BAIXA sob a voz (piece.json "voice.music").
  //  Um acorde por cena, um "swish" de papel em cada corte, e o golpe mais forte no corte do CTA (com 0,5 s de silêncio antes).
  //  to = 'm' (música) ou 's' (efeitos). Ver craft.md -> Sound.
  // =====================================================================
  const T = TIMELINE, C = [0, ...T.cuts], D = T.duration, NC = C.length;
  const ACORDES = [['D3', 'A3', 'Fs4'], ['B2', 'Fs3', 'D4'], ['G2', 'D3', 'B3'], ['A2', 'E3', 'Cs4'], ['E3', 'B3', 'G4']];
  to = 'm';
  C.forEach((t0, i) => {
    const last = i === NC - 1, t1 = last ? D : C[i + 1] - (i === NC - 2 ? 0.5 : 0);   // a cena antes do CTA para 0,5 s antes (o silêncio)
    pad(t0, t1 + (last ? 0.05 : 0), last ? ['D3', 'A3', 'D4', 'Fs4'] : ACORDES[i % ACORDES.length], last ? 0.05 : 0.03, { cut: last ? 1400 : 900, att: 0.06, rel: 0.12, send: 0.3 });
    const notas = ['D5', 'A4', 'Fs5', 'E5'];
    for (let t = t0; t < t1 - 0.2; t += BEAT) pluck(t, nz(notas[Math.round(t / BEAT) % 4]), 0.05, 0.2 * Math.sin(t), 0.3, 3000, 0.25);
  });
  to = 's';
  C.slice(1, -1).forEach((t) => sweep(t - 0.22, t + 0.02, 0.010, 500, 2600, 0));   // papel virando em cada corte
  const tp = C[NC - 1];                                                           // o golpe: corte do CTA
  [['D4', 0], ['A4', 0], ['Fs5', 0.02]].forEach(([n, dt], i) => pluck(tp + dt, nz(n), 0.32, 0.15 - i * 0.15, 0.5, 4200, 0.35));
  sub(tp, 0.55);
