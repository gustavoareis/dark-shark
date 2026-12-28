// =====================================================================
//  herois/avatarzinho.js: o AVATARZINHO do usuário (o personagem de IA do modo avatarzinho) como herói do reel desenhado.
//  Quem instala é o scripts/avatarzinho.py (copia para <reel>/src/avatar.js, gera src/avatarzinho-dados.js e assets/avz_*.png).
//  Mesmo jeito de chamar do boneco antigo (herois/avatar-cut-paper.js), então as cenas não mudam:
//
//  avatar(x, y, s, o)   (x, y) = base do pescoço/queixo; s = escala (1 = cabeça de ~170 px, igual ao boneco antigo)
//  o: chave      texto único por avatar na cena
//     humor      'smile' | 'happy' | 'wow' | 'sad' | 'focus'   (vira expressão e escolhe as poses)
//     expressao  'feliz' | 'serio' | 'surpresa' | ''            (força a expressão; padrão vem do humor)
//     expTempo   segundos que a expressão fica a partir do início da cena (padrão 2,2; Infinity = a cena toda)
//     pose       número ou nome da pose ('explica', 'joinha', 'cruza', 'aponta', 'ombros', 'dedo', 'susto', 'ok')
//     poses      lista de poses para alternar (troca a cada `troca` s, padrão 1,8)
//     acena      true = poses de CTA (aponta, ok, joinha)
//     aponta     [x, y] = o alvo (logo, caderno...): usa a pose de apontar virada para ele. Sem isso, apontar sempre
//                vai para o meio da tela; avatar no meio não aponta para o lado. espelho: 1 | -1 força o lado
//     fala       true = a boca segue a voz (padrão); um id de linha = só fala nela; false = boca fechada
//     entra      false = sem a entradinha de papel no início da cena
//     borda      espessura da borda branca de recorte (padrão 14, em px da tela na escala 1)
//  Atalhos de lugar: avatarEm('canto' | 'centro' | 'cta' | 'esquerda', o)
//  Retorna o centro da cabeça [x, y] (para pôr balão de fala, seta etc.).
//  Sem AVZ/imagens (usuário sem avatarzinho) cai no avatar desenhado em código, se ele estiver no build (avatarDesenhado).
// =====================================================================
const AVZ_FALLBACK_K = 0.55;   // px da tela por px da imagem original na escala 1
const AVZ_ESCALA = (typeof AVZ !== 'undefined' && AVZ.tam) ? 0.55 * 1080 / AVZ.tam : AVZ_FALLBACK_K;
const AVZ_VOG = 'aáãâàeéêiíyoóôõuú';
const AVZ_POR_HUMOR = { smile: ['explica', 'dedo', 'ombros', 'aponta'], happy: ['joinha', 'explica', 'ok'], wow: ['susto', 'ombros'], sad: ['cruza', 'ombros'], focus: ['cruza', 'dedo'], acena: ['aponta', 'ok', 'joinha'] };
const AVZ_EXP_DO_HUMOR = { happy: 'feliz', wow: 'surpresa', sad: 'serio', focus: 'serio', smile: '' };
// piscadas: em tempos fixos do vídeo (deterministas), 0,13 s cada
const AVZ_PISCA = (() => { const r = []; let t = 1.3, n = 0; while (t < 600) { r.push(t); n++; t += [3.1, 4.3, 3.6, 2.4, 4.0][n % 5]; } return r; })();

function avzImg(n) { return typeof ASSETS !== 'undefined' && ASSETS[n] && ASSETS[n].complete ? ASSETS[n] : null; }
function avzPoseNum(p) {
  if (typeof AVZ === 'undefined') return null;
  if (p != null && AVZ.poses[String(p)]) return String(p);
  for (const [k, v] of Object.entries(AVZ.nomes || {})) if (v && v === p && AVZ.poses[k]) return k;
  return null;
}
// volume da voz (0-1) no tempo t, do VOICE_ENV que o build calcula do voice.wav
function avzVolume(t) {
  if (typeof VOICE_ENV === 'undefined') return 0.8;
  const i = Math.floor(t * VOICE_ENV.fps);
  return i < 0 || i >= VOICE_ENV.v.length ? 0 : VOICE_ENV.v[i];
}
// a boca no tempo TT: letra que está saindo (tempo da palavra repartido pelas letras) + volume (igual ao montar.py do modo avatarzinho)
function avzBoca(linha) {
  if (typeof VOICE === 'undefined' || !VOICE.lines) return 'R';
  const t = (Math.floor(TT * 12) + 0.5) / 12;   // cada boca segura pelo menos 2 quadros
  for (const L of VOICE.lines) {
    if (linha && linha !== true && L.id !== linha) continue;
    if (t < L.t0 - 0.02 || t > L.t1 + 0.02) continue;
    for (const w of L.words) {
      if (t < w.t0 || t > w.t1 + 0.02) continue;
      const ch = String(w.w).toLowerCase().replace(/[^a-zà-ÿ]/g, '');
      if (!ch) return 'R';
      const pesos = [...ch].map((c) => (AVZ_VOG.includes(c) ? 1.7 : 1)), soma = pesos.reduce((a, b) => a + b, 0);
      let acc = w.t0, j = 0;
      for (; j < ch.length; j++) { acc += (w.t1 - w.t0) * pesos[j] / soma; if (t <= acc) break; }
      j = Math.min(j, ch.length - 1);
      const e = avzVolume(t);
      if (e < 0.12) return 'R';
      const vog = (c, e) => (/[aáãâà]/.test(c) ? (e > 0.7 ? 'A' : 'C') : /[iíy]/.test(c) ? 'E' : /[eéê]/.test(c) ? (e > 0.55 ? 'E' : 'C') : /[uú]/.test(c) ? (e > 0.6 ? 'O' : 'U') : (e > 0.35 ? 'O' : 'U'));
      const c = ch[j];
      if ('mbp'.includes(c)) return 'M';
      if (AVZ_VOG.includes(c)) return vog(c, e);
      for (const k of [j + 1, j + 2]) {   // consoante: a boca já se prepara para a vogal seguinte
        if (k < ch.length && AVZ_VOG.includes(ch[k])) return vog(ch[k], e * 0.85);
        if (k < ch.length && 'mbp'.includes(ch[k])) break;
      }
      return e > 0.25 ? 'U' : 'R';
    }
    return 'R';
  }
  return 'R';
}
// a silhueta branca (borda de recorte) de cada pose, feita uma vez
const AVZ_STICKER = {};
function avzSticker(n, img, bordaPx) {
  const key = n + ':' + bordaPx;
  if (AVZ_STICKER[key]) return AVZ_STICKER[key];
  const pad = Math.ceil(bordaPx + 4), c = document.createElement('canvas');
  c.width = img.width + pad * 2; c.height = img.height + pad * 2;
  const g = c.getContext('2d');
  for (const r of [bordaPx, bordaPx * 0.66, bordaPx * 0.33]) for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.drawImage(img, pad + Math.cos(a) * r, pad + Math.sin(a) * r); }
  g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fffdf7'; g.fillRect(0, 0, c.width, c.height);
  return (AVZ_STICKER[key] = { c, pad });
}
function avatarzinhoPronto() { return typeof AVZ !== 'undefined' && typeof ASSETS !== 'undefined' && Object.keys(AVZ.poses).some((n) => avzImg(`avz_p${n}.png`)); }

function avatar(x, y, s, o = {}) {
  if (!avatarzinhoPronto()) {
    if (typeof avatarDesenhado === 'function') return avatarDesenhado(x, y, s, o);
    return [x, y - 116 * s];
  }
  const k = o.chave ?? 'av', seed = [...k].reduce((a, c) => a + c.charCodeAt(0), 0);
  const humor = o.humor ?? 'smile';
  // para que lado fica o alvo (o.aponta = [x, y] no mesmo sistema do x, y; padrão: o meio do conteúdo da tela)
  const [sx] = toScreen(x, y), alvo = o.aponta && o.aponta.length === 2 ? toScreen(o.aponta[0], o.aponta[1]) : [470, 820];
  const dir = Math.abs(alvo[0] - sx) < 70 ? 0 : Math.sign(alvo[0] - sx);   // 1 = alvo à direita, -1 = à esquerda, 0 = na frente
  const aponta = (p) => AVZ.poses[p] && AVZ.poses[p].aponta;
  // pose: fixa, lista, ou automática pelo humor; troca a cada ~1,8 s com um "amassadinho" de papel
  let lista = o.pose != null ? [o.pose] : o.poses || (o.aponta && o.aponta.length === 2 ? ['aponta'] : AVZ_POR_HUMOR[o.acena ? 'acena' : humor] || AVZ_POR_HUMOR.smile);
  lista = lista.map(avzPoseNum).filter(Boolean);
  // na troca automática, pose de apontar só entra se tiver para onde apontar (alvo de um lado)
  if (o.pose == null && !o.poses && dir === 0) lista = lista.filter((p) => !aponta(p));
  if (!lista.length) lista = Object.keys(AVZ.poses).filter((p) => !aponta(p) || dir !== 0);
  if (!lista.length) lista = Object.keys(AVZ.poses);
  const troca = o.troca ?? 1.8, dt = Math.max(0, TT - E0), slot = Math.floor(dt / troca);
  const n = lista[(slot + (o.pose != null || o.poses ? 0 : seed)) % lista.length], P = AVZ.poses[n];
  // espelha a figurinha inteira (corpo, boca e olhos juntos) quando a pose de apontar da cena aponta para o lado errado;
  // a cena toda usa o mesmo lado, para o rosto não ficar trocando de lado entre as poses
  const pa = lista.find(aponta), espelho = o.espelho ?? (pa && dir !== 0 && aponta(pa) !== dir ? -1 : 1);
  const ts = E0 + slot * troca, u = clamp((TT - ts) / 0.28), sq = slot > 0 ? (1 - u) * (1 - u) : 0;
  // entrada de papel (sobe e cresce com um pulinho) + respiração + balanço leve
  const ent = o.entra === false ? 1 : EZ.back(clamp(dt / 0.32));
  const kk = AVZ_ESCALA * s * (0.86 + 0.14 * ent), f = AVZ.f;
  const resp = Math.sin(TT * TAU * 0.6 + seed) * 0.008;
  const rot = Math.sin(TT * TAU * 0.33 + seed) * 0.014 + (1 - ent) * -0.08 + sq * 0.03;
  const yy = y + (1 - ent) * 70 * s;
  ctx.save();
  ctx.translate(x, yy + (AVZ.tam - AVZ.ombro) * kk);   // gira e respira a partir da base do corpo
  ctx.rotate(rot);
  ctx.scale(espelho * kk * (1 + sq * 0.05 - resp * 0.5), kk * (1 - sq * 0.06 + resp));
  ctx.translate(-AVZ.cx, -AVZ.tam);
  // tudo abaixo em px da imagem original (1080): cada pedaço vai em [x0, y0, w, h]
  const pe = (nome, b) => { const im = avzImg(nome); if (im) ctx.drawImage(im, b[0], b[1], b[2], b[3]); };
  const corpo = avzImg(`avz_p${n}.png`), cb = P.corpo;
  if (corpo) {
    const borda = (o.borda ?? 14) / (AVZ_ESCALA), st = avzSticker(n, corpo, Math.round(borda * f)), pad = st.pad / f;
    ctx.save();
    ctx.shadowColor = 'rgba(40,25,10,0.32)'; ctx.shadowBlur = 22 * s; ctx.shadowOffsetX = 7 * s; ctx.shadowOffsetY = 13 * s;
    ctx.drawImage(st.c, cb[0] - pad, cb[1] - pad, cb[2] + pad * 2, cb[3] + pad * 2);
    ctx.restore();
    ctx.drawImage(corpo, cb[0], cb[1], cb[2], cb[3]);
  }
  // boca pela voz
  const bo = o.fala === false ? 'R' : avzBoca(o.fala ?? true);
  if (bo !== 'R' && P.bocas[bo]) pe(`avz_p${n}_${bo}.png`, P.bocas[bo]);
  // expressão no começo da cena; fora dela, pisca de tempos em tempos
  const ex = o.expressao ?? AVZ_EXP_DO_HUMOR[humor] ?? '';
  const comExp = ex && P.expr[ex] && dt < (o.expTempo ?? 2.2);
  if (comExp) pe(`avz_p${n}_x${ex}.png`, P.expr[ex]);
  else if (P.expr.piscar && AVZ_PISCA.some((t) => TT >= t && TT < t + 0.13)) pe(`avz_p${n}_xpiscar.png`, P.expr.piscar);
  ctx.restore();
  // centro da cabeça na tela (aprox., sem a rotação)
  const hx = x, hy = yy + (AVZ.cabeca - AVZ.ombro) * kk;
  SPARK_AT = toScreen(hx, hy);   // o review usa como "âncora" do herói
  return [hx, hy];
}
// lugares prontos (conteúdo em x 60-940, rosto acima da legenda)
function avatarEm(lugar, o = {}) {
  const L = { canto: [740, 1250, 0.9], centro: [470, 1230, 1.15], cta: [470, 1180, 1.35], esquerda: [260, 1250, 0.9] }[lugar] || [470, 1230, 1.15];
  return avatar(L[0], L[1], o.s ?? L[2], o);
}
// legenda de reel: maior que o capStrip do animate (lê no celular) e encolhe sozinha para caber em x 60-880
function legenda(str, o = {}) {
  if (typeof LEGENDA_FALA !== 'undefined' && LEGENDA_FALA && !o.forcar) return;   // a legenda da fala ocupa este lugar
  if (typeof tag !== 'function') return;
  const f = () => {
    let size = o.size ?? 68; while (size > 44 && handW(str, size) + size * 0.9 > 800) size -= 2;
    tag(str, CX, o.y ?? (H - SAFE.bottom - 70), size, { rot: o.rot ?? 0.012, tape: false, frac: ev(E0 + (o.at ?? 0.3), 0.5), fill: o.fill });
  };
  if (DEFER) DEFER.push(f); else f();
}
