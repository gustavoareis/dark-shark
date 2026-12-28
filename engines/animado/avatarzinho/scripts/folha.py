"""Avatarzinho DE GRAÇA: o usuário gera 4 imagens no Gemini grátis (gemini.google.com) e a skill monta o resto.
Sem chave do Google, sem cartão. (Quem tem ChatGPT pago pode gerar as 4 imagens lá com os mesmos prompts.)

  PY SKILL/avatarzinho/scripts/folha.py prompts --estilo pixel --roupa "plain black hoodie" [--descricao "..."]
      -> mascote/PROMPTS-GEMINI.txt com os 4 prompts prontos (sem --descricao = a pessoa anexa uma FOTO no prompt 1)
         estilos: pixel (padrão, o da capivara), cartoon, 3d
  PY SKILL/avatarzinho/scripts/folha.py montar <img1> <img2> <img3> <img4>   (as 4 imagens do Gemini: cabeça, 8 poses, 6 bocas, 4 expressões; qualquer ordem)
      -> base.png + 8 poses + 6 bocas + 4 expressões + mascote/poses/ prontas pro vídeo + grades pra conferir

Partes soltas (se precisar refazer só uma):
  PY SKILL/avatarzinho/scripts/folha.py poses  <folha_poses>     -> mascote/gestos/g1..g8.png + cabeça original colada
  PY SKILL/avatarzinho/scripts/folha.py rostos <folha_rostos>    -> mascote/bocas/*.png + mascote/expressoes/*.png

Folha de poses: 8 figuras (4x2), esquerda->direita, linha de cima primeiro.
Folha de bocas (3x2): M, U, E, C, O, A. Folha de expressões (2x2): piscar, surpresa, feliz, serio.
(O jeito antigo, 3 imagens com 10 cabeças numa folha 5x2, ainda funciona.)
12/11 tarde: 4 imagens (6 e 4 cabeças por folha) = rostos maiores e mais detalhe; aprovado pela Reilla em pixel art.
Testado 11-12/11/2026 na conta grátis do Gemini: cartoon por descrição e pixel art por foto (frame 2 do Filipe).
Regras que vieram de erro real: cabelo "JET BLACK" escrito no prompt (a luz da foto puxava pra castanho);
cabeça com margem (~55% da largura), senão o recorte encosta na borda; pose 3 = braços cruzados de novo (com moletom e a montagem nova não dá listra).
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'comum'))  # comum.py, vozlocal.py
import numpy as np
from PIL import Image
from scipy import ndimage
import mascote as M
from comum import MASCOTE, cfg, salvar_cfg

ORDEM_ROSTOS = ['M', 'U', 'E', 'C', 'O', 'A', 'piscar', 'surpresa', 'feliz', 'serio']


def figuras(arq, n):
    """Separa as figuras da folha pelos 'bonecos' (componentes ligados), na ordem de leitura."""
    c = cfg(); cor = np.array(c['fundo'])
    a = np.array(Image.open(arq).convert('RGB'))
    a = M.fundo_exato(a, tuple(int(x) for x in cor))
    m = np.abs(a.astype(int) - cor).sum(axis=2) > M.TOL
    m = ndimage.binary_closing(m, iterations=3)
    lab, k = ndimage.label(m)
    sz = ndimage.sum(m, lab, range(1, k + 1))
    big = sorted(range(1, k + 1), key=lambda i: -sz[i - 1])[:n]
    if n in (4, 6, 8, 10) and (len(big) < n or sz[big[-1] - 1] < sz[big[0] - 1] * 0.35):
        return _por_grade(a, m, cor, n, arq)   # figuras encostadas: corta pela grade (2 linhas)
    boxes = [ndimage.find_objects((lab == i).astype(int))[0] for i in big]
    # ordem de leitura: agrupa por linha (centro y) e depois x
    H = a.shape[0]
    boxes.sort(key=lambda b: (int(((b[0].start + b[0].stop) / 2) // (H / (2 if n in (4, 6, 8, 10) else 3))), b[1].start))
    out = []
    for b in boxes:
        sub = a[b[0], b[1]].copy()
        mk = (lab[b[0], b[1]] > 0) & np.isin(lab[b[0], b[1]], big)
        sub[~ndimage.binary_dilation(mk, iterations=2)] = cor
        out.append(Image.fromarray(sub))
    print(f'{len(out)} figuras achadas em {Path(arq).name}:', [im.size for im in out])
    return out


def _por_grade(a, m, cor, n, arq):
    """Folha com figuras encostando umas nas outras: divide em 2 linhas x n/2 colunas e pega o desenho de cada célula."""
    H, W = m.shape; cols = n // 2
    ys, xs = np.where(m); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    out = []
    for r in range(2):
        for cc in range(cols):
            cy0 = y0 + (y1 - y0) * r // 2; cy1 = y0 + (y1 - y0) * (r + 1) // 2
            cx0 = x0 + (x1 - x0) * cc // cols; cx1 = x0 + (x1 - x0) * (cc + 1) // cols
            mk = m[cy0:cy1, cx0:cx1]
            lab, k = ndimage.label(mk)
            if k:
                sz = ndimage.sum(mk, lab, range(1, k + 1)); keep = [i + 1 for i, v in enumerate(sz) if v > sz.max() * 0.02]
                mk = np.isin(lab, keep)
            yy, xx = np.where(mk)
            sub = a[cy0:cy1, cx0:cx1].copy(); sub[~ndimage.binary_dilation(mk, iterations=2)] = cor
            out.append(Image.fromarray(sub[yy.min():yy.max() + 1, xx.min():xx.max() + 1]))
    print(f'{len(out)} figuras (cortadas pela grade) em {Path(arq).name}:', [im.size for im in out])
    return out


def _so_figura(fig, cor):
    """Tira pedaços soltos que vieram da pose vizinha (mão/braço da outra figura entrando no recorte, pose 6 em 12/11)."""
    a = np.array(fig.convert('RGB')); cor_ = np.array(cor)
    nb = np.abs(a.astype(int) - cor_).sum(axis=2) > M.TOL
    lab, k = ndimage.label(ndimage.binary_dilation(nb, iterations=2))
    if k <= 1:
        return fig
    tam = ndimage.sum(nb, lab, range(1, k + 1)); maior = int(np.argmax(tam)) + 1
    for j in range(1, k + 1):
        if j == maior: continue
        ys, xs = np.where(lab == j)
        encosta = xs.min() <= 2 or xs.max() >= a.shape[1] - 3
        if encosta or tam[j - 1] < tam[maior - 1] * 0.01:
            a[(lab == j) & nb] = cor_
    return Image.fromarray(a.astype(np.uint8))


def _altura_cabeca(fig, cor):
    """Altura da cabeça na figura: do topo até a linha em que o corpo alarga (ombros). Palpite de 45% se não achar."""
    a = np.array(fig.convert('RGB')); nb = np.abs(a.astype(int) - np.array(cor)).sum(axis=2) > M.TOL
    larg = nb.sum(axis=1); h = len(larg)
    ys = np.where(larg > 0)[0]
    if not len(ys): return h * 0.45
    y0 = ys[0]; cab = larg[y0:y0 + int(h * 0.4)].max()
    ymax = y0 + int(np.argmax(larg[y0:y0 + int(h * 0.4)]))
    for y in range(ymax, h):
        if larg[y] > cab * 1.3:
            return max(h * 0.25, y - y0)
    return h * 0.45


def _alargar(figs, cor):
    """Erro real 12/11: o Gemini às vezes desenha a folha de poses cabeçuda (ombro ~1,15x a largura da cabeça) e
    pedir correção não muda nada. A folha boa tem ombro ~1,6x. Devolve quanto aumentar o corpo (1 a 1,4)."""
    cor_ = np.array(cor); rs = []
    for fig in figs:
        a = np.array(fig); nb = np.abs(a.astype(int) - cor_).sum(axis=2) > M.TOL; h = a.shape[0]
        cab = max(nb[r].sum() for r in range(int(h * 0.05), int(h * 0.25)))
        omb = float(np.median([nb[r].sum() for r in range(int(h * 0.85), int(h * 0.95))]))
        if cab: rs.append(omb / cab)
    r = float(np.median(rs)) if rs else 1.6
    return float(min(1.4, max(1.0, 1.6 / r)))


def _aumentar_corpo(i, g, k, cor):
    """Aumenta o gesto k vezes com o pescoço parado no lugar; a cabeça original é colada depois no tamanho de sempre."""
    head, _, _ = M.cabeca()
    w, h = int(head.width * g['s']), int(head.height * g['s'])
    ax, ay = g['X'] + w / 2, g['Y'] + h * 0.92
    im = Image.open(M.GEST / f'g{i}.png').convert('RGB')
    big = im.resize((int(2048 * k), int(2048 * k)), M.resample())
    T = Image.new('RGB', (2048, 2048), tuple(cor))
    T.paste(big, (int(round(ax - ax * k)), int(round(ay - ay * k))))
    T.save(M.GEST / f'g{i}.png')


def limpar_e_colar(i, g, cor):
    """A cabeça da folha é outro desenho: apaga ela (até perto do queixo) antes de colar a cabeça original,
    senão sobra contorno duplicado em volta do cabelo e das orelhas."""
    head, mask, _ = M.cabeca()
    w, h = int(head.width * g['s']), int(head.height * g['s'])
    im = np.array(Image.open(M.GEST / f'g{i}.png').convert('RGB'))
    k = g.get('k', 1.0); folga = 70 + int(w * (k - 1) / 2)   # corpo aumentado: a cabeça da folha ficou maior que a colada
    x0, x1 = max(0, g['X'] - folga), min(2048, g['X'] + w + folga)
    im[:g['Y'] + int(h * 0.80), x0:x1] = cor
    # e um contorno largo em volta da cabeça colada (some o queixo/mandíbula da folha que fica de fora)
    mk = np.zeros((2048, 2048), bool)
    mr = np.array(mask.resize((w, h), Image.NEAREST)) > 128
    yy, xx = slice(g['Y'], min(2048, g['Y'] + h)), slice(g['X'], min(2048, g['X'] + w))
    mk[yy, xx] = mr[:yy.stop - yy.start, :xx.stop - xx.start]
    mk = ndimage.binary_dilation(mk, iterations=60 + int(h * (k - 1) / 2))
    mk[g['Y'] + int(h * 0.97):] = False           # não come o suéter/gola embaixo do pescoço
    im[mk] = cor
    out = Image.fromarray(im)
    out.paste(head.resize((w, h), M.resample()), (g['X'], g['Y']), mask.resize((w, h), Image.NEAREST))
    # capuz/gola: o que a borracha apagou embaixo da cabeça e a cabeça colada não cobriu volta da pose original
    # (sem isso fica um buraco de fundo entre o capuz e o corpo)
    o = np.array(out); orig = np.array(Image.open(M.GEST / f'g{i}.png').convert('RGB'))
    cor_ = np.array(cor); y0 = g['Y'] + int(h * 0.55)
    vazio = np.abs(o.astype(int) - cor_).sum(axis=2) <= M.TOL
    tem = np.abs(orig.astype(int) - cor_).sum(axis=2) > M.TOL
    volta = vazio & tem; volta[:y0] = False
    o[volta] = orig[volta]
    out = Image.fromarray(M.fundo_exato(o, cor))
    out.save(M.GEST / f'p{i}.png')


def _so_tronco(ref, cor):
    """Linha que vai ser repetida até a borda de baixo: fica só o tronco (o pedaço mais largo).
    Pedaços soltos e claros (ponta de cotovelo/mão borrada pelo JPEG) virariam barras cinzas no corpo (pose 1, teste 12/11)."""
    r = ref[0].astype(int).copy()
    nb = np.abs(r - cor).sum(axis=1) > M.TOL
    r[~nb] = cor                     # quase-fundo (até no limite da tolerância) vira o fundo exato
    lab, k = ndimage.label(nb)
    if k > 1:
        tam = ndimage.sum(nb, lab, range(1, k + 1))
        maior = int(np.argmax(tam)) + 1
        for j in range(1, k + 1):
            if j == maior:
                continue
            med = np.median(r[lab == j], axis=0)
            fino = tam[j - 1] < 0.02 * len(r)                      # risco de 1 a 2 px: nunca é braço
            if fino or (med.mean() > 110 and med.max() - med.min() < 45):   # claro e sem cor = borrão, não é braço nem roupa
                r[lab == j] = cor
    # halo claro do JPEG na beirada de cada pedaço (mais claro que o fundo): esticado, vira um risco de 1 px
    nb = np.abs(r - cor).sum(axis=1) > M.TOL
    lab, k = ndimage.label(nb)
    claro = (r >= np.array(cor) - 6).all(axis=1) | (np.abs(r - cor).sum(axis=1) < 3 * M.TOL)
    for j in range(1, k + 1):
        xs = np.where(lab == j)[0]
        for lado in (xs, xs[::-1]):
            for x in lado[:4]:
                if not claro[x]:
                    break
                r[x] = cor
    return r[None].astype(ref.dtype)


def cmd_poses(arq):
    c = cfg(); cor = tuple(c['fundo'])
    head, _, hb = M.cabeca()                     # cabeça na base.png (1024)
    Hb = hb[3] - hb[1]
    M.GEST.mkdir(parents=True, exist_ok=True)
    geo = c.setdefault('geo', {})
    figs = figuras(arq, 8)
    k = 1.0   # esticar o corpo no computador deixou partes brancas e moletom torto (12/11): a proporção vem da referência da raposa
    if k > 1.01:
        print(f'corpo estreito na folha (cabeçudo): corpo aumentado {k:.2f}x, cabeça no mesmo tamanho')
    for i, fig in enumerate(figs, 1):
        fig = _so_figura(fig, cor)
        # 12/11: escala pela altura REAL da cabeça na folha (topo do cabelo até o queixo/ombro), não por um palpite.
        # Aumentar a figura inteira cortava mão na borda; esticar a última linha virava "tubo" nos braços.
        s = Hb / _altura_cabeca(fig, cor)
        s = max(s, min(s * 1.12, (2048 - hb[1]) / fig.height))   # no máximo 12% a mais pra chegar na borda de baixo
        fig = fig.resize((int(fig.width * s), int(fig.height * s)), Image.LANCZOS)
        a = np.array(fig)
        # estica o corpo até a borda de baixo: repete a última linha da figura (o suéter é cortado reto)
        top = hb[1]                               # topo da cabeça na mesma altura da base
        falta = 2048 - top - a.shape[0]
        if falta > 0:
            # linha de referência: um pouco acima do corte (a última linha da folha vem clara/borrada)
            cor_ = np.array(cor); nb = np.abs(a.astype(int) - cor_).sum(axis=2) > M.TOL
            larg = nb.sum(axis=1); ult = int(np.where(larg > larg.max() * 0.3)[0].max())
            ref = _so_tronco(a[max(0, ult - int(8 * s)):max(1, ult - int(8 * s)) + 1], cor_)
            a = np.vstack([a[:ult - int(8 * s)], np.repeat(ref, falta + int(8 * s) + (a.shape[0] - ult), axis=0)])
        T = Image.new('RGB', (2048, 2048), cor)
        T.paste(Image.fromarray(a[:2048 - top]), (1024 - a.shape[1] // 2, top))
        T.save(M.GEST / f'g{i}.png')
        geo[str(i)] = g = _achar_cabeca(np.array(T), head, cor)
        if k > 1.01:
            _aumentar_corpo(i, g, k, cor); g['k'] = round(k, 3)
        limpar_e_colar(i, g, cor)
        c.setdefault('poses', {})[str(i)] = M.GESTOS[i - 1][0]
        salvar_cfg(c)
    todos = sorted(M.GEST.glob('p[0-9]*.png'), key=lambda f: int(f.stem[1:]))
    M.grade(todos, MASCOTE / 'grade_gestos.png', [f'{f.stem} {c["poses"].get(f.stem[1:], "")}' for f in todos])


def _cabeca_por_centro(a, cor):
    """Caixa da cabeça numa pose solta: em cada linha, o trecho de figura que passa pela coluna do meio da cabeça
    (mãos levantadas ficam separadas pelo fundo e não contam). Desce até o corpo alargar (capuz/ombros)."""
    nb = np.abs(a.astype(int) - np.array(cor)).sum(axis=2) > M.TOL
    ys = np.where(nb.any(axis=1))[0]; y0 = int(ys[0])
    cx = int(np.median(np.where(nb[y0 + 5:y0 + 40].any(axis=0))[0]))
    run = []
    for y in range(y0, nb.shape[0]):
        lin = nb[y]
        if not lin[cx]:
            run.append((cx, cx)); continue
        l = cx
        while l > 0 and lin[l - 1]: l -= 1
        r = cx
        while r < len(lin) - 1 and lin[r + 1]: r += 1
        run.append((l, r))
    larg = np.array([r - l for l, r in run])
    n = len(larg); cab = larg[:max(5, int(n * 0.35))].max()
    y1 = next((k for k in range(int(np.argmax(larg[:int(n * 0.35)])), n) if larg[k] > cab * 1.35), int(n * 0.5))
    xs = [v for k in range(y1) for v in run[k]]
    return min(xs), y0, max(xs), y0 + y1


def _achar_cabeca(a, head, cor):
    """Escala/posição da cabeça aprovada sobre a cabeça desenhada na pose: compara os OLHOS e a BARBA (partes escuras do
    rosto), que é o que precisa bater pra boca e piscada caírem no lugar. Busca larga de escala."""
    hm = np.array(head.convert('L')).astype(float)
    g = a.astype(float).mean(axis=2)
    x0, y0, x1, y1 = _cabeca_por_centro(a, cor)
    best = None
    for s in np.arange(0.6, 2.2, 0.02):
        w, h = int(head.width * s), int(head.height * s)
        if w > 2048 or h > 2048: continue
        t = np.array(Image.fromarray(hm.astype(np.uint8)).resize((max(1, w // 8), max(1, h // 8)), Image.BILINEAR)).astype(float)
        for Y in range(max(0, y0 - 120), min(2048 - h, y0 + 120) + 1, 16):
            for X in range(max(0, (x0 + x1) // 2 - w // 2 - 160), min(2048 - w, (x0 + x1) // 2 - w // 2 + 160) + 1, 16):
                reg = g[Y:Y + h:8, X:X + w:8][:t.shape[0], :t.shape[1]]
                if reg.shape != t.shape: continue
                d = ((reg - t) ** 2).mean()
                if best is None or d < best[0]: best = (d, s, X, Y)
    d, s, X, Y = best
    w, h = int(head.width * s), int(head.height * s)
    t = np.array(Image.fromarray(hm.astype(np.uint8)).resize((w // 2, h // 2), Image.BILINEAR)).astype(float)
    for s2 in np.arange(s - 0.03, s + 0.031, 0.01):     # ajuste fino
        w2, h2 = int(head.width * s2), int(head.height * s2)
        t2 = np.array(Image.fromarray(hm.astype(np.uint8)).resize((w2 // 2, h2 // 2), Image.BILINEAR)).astype(float)
        for dy in range(-16, 17, 2):
            for dx in range(-16, 17, 2):
                X2, Y2 = X + dx, Y + dy
                if X2 < 0 or Y2 < 0 or X2 + w2 > 2048 or Y2 + h2 > 2048: continue
                reg = g[Y2:Y2 + h2:2, X2:X2 + w2:2][:t2.shape[0], :t2.shape[1]]
                if reg.shape != t2.shape: continue
                d2 = ((reg - t2) ** 2).mean()
                if d2 < d: d, s, X, Y = d2, s2, X2, Y2
    print(f'pose: cabeça escala {s:.2f} pos {X},{Y} erro {d ** 0.5:.1f}')
    return {'s': round(float(s), 4), 'X': int(X), 'Y': int(Y), 'erro': round(float(d) ** 0.5, 1)}


def cmd_poses_soltas(arqs):
    """12/11: UMA pose por imagem (igual à skill por API): a imagem do Gemini é usada como veio, só reposicionada pra
    cabeça cair no mesmo lugar e tamanho da cabeça aprovada (sem recortar de folha, sem esticar o corpo).
    Ordem dos arquivos = ordem das poses em M.GESTOS. Com menos de 8, as outras repetem."""
    c = cfg(); cor = tuple(c['fundo'])
    head, _, hb = M.cabeca()
    M.GEST.mkdir(parents=True, exist_ok=True)
    geo = c.setdefault('geo', {})
    for i in range(1, 9):
        arq = arqs[(i - 1) % len(arqs)]
        a = M.fundo_exato(np.array(Image.open(arq).convert('RGB')), cor)
        nb = np.abs(a.astype(int) - np.array(cor)).sum(axis=2) > M.TOL
        topo = int(np.where(nb.any(axis=1))[0][0])
        cx = int(np.median(np.where(nb[topo + 5:topo + 60].any(axis=0))[0]))   # meio do cabelo = meio da cabeça
        k = (2048 - 88) / (a.shape[0] - topo)          # topo do cabelo em y=88 e o corte do corpo na borda de baixo
        im = Image.fromarray(a[topo:]).resize((int(a.shape[1] * k), 2048 - 88), M.resample())
        T = Image.new('RGB', (2048, 2048), cor)
        T.paste(im, (int(round(1024 - cx * k)), 88))
        T.save(M.GEST / f'g{i}.png')
        T.save(M.GEST / f'p{i}.png')                 # a pose fica como o Gemini desenhou (cabeça e corpo)
        geo[str(i)] = _achar_cabeca(np.array(T), head, cor)   # só pra boca/olhos caírem no lugar e no tamanho certos
        c.setdefault('poses', {})[str(i)] = POSES_SOLTAS[(i - 1) % len(POSES_SOLTAS)][0] if len(arqs) == len(POSES_SOLTAS) else M.GESTOS[i - 1][0]
        salvar_cfg(c)
    todos = sorted(M.GEST.glob('p[0-9]*.png'), key=lambda f: int(f.stem[1:]))
    M.grade(todos, MASCOTE / 'grade_gestos.png', [f'{f.stem} {c["poses"].get(f.stem[1:], "")}' for f in todos])


def _posicionar_solta(arq, cor):
    """Mesma conta do cmd_poses_soltas: topo do cabelo em y=88, corte do corpo na borda de baixo, centro do cabelo no meio."""
    a = M.fundo_exato(np.array(Image.open(arq).convert('RGB').resize((1024, 1024))), cor)
    nb = np.abs(a.astype(int) - np.array(cor)).sum(axis=2) > M.TOL
    topo = int(np.where(nb.any(axis=1))[0][0])
    cx = int(np.median(np.where(nb[topo + 5:topo + 60].any(axis=0))[0]))
    k = (2048 - 88) / (a.shape[0] - topo)
    im = Image.fromarray(a[topo:]).resize((int(a.shape[1] * k), 2048 - 88), M.resample())
    T = Image.new('RGB', (2048, 2048), cor); T.paste(im, (int(round(1024 - cx * k)), 88))
    return np.array(T)


def cmd_expr_edit(p1, edits):
    """13/11: expressões = edições da PRÓPRIA pose 1 pelo Gemini. Guarda o quadro inteiro e a máscara do que mudou
    (olhos/sobrancelhas; na surpresa também a boca). Nada é colado de outro desenho."""
    c = cfg(); cor = tuple(c['fundo'])
    head, _, _ = M.cabeca()
    base = _posicionar_solta(p1, cor)
    g1 = c['geo']['1']; H = int(head.height * g1['s'])
    M.EXP.mkdir(parents=True, exist_ok=True)
    for f in M.EXP.glob('*'): f.unlink() if f.is_file() else None
    tiles = []
    for nome, arq in edits.items():
        ed = _posicionar_solta(arq, cor)
        d = np.abs(ed.astype(int) - base.astype(int)).sum(axis=2) > 60
        m = np.zeros_like(d)
        y0 = g1['Y'] + int(H * 0.18); y1 = g1['Y'] + int(H * (0.95 if nome == 'surpresa' else 0.55))
        x0, x1 = g1['X'] - 20, g1['X'] + int(head.width * g1['s']) + 20
        m[y0:y1, x0:x1] = d[y0:y1, x0:x1]
        m = ndimage.binary_dilation(ndimage.binary_closing(m, iterations=8), iterations=6)
        m = ndimage.binary_fill_holes(m)
        Image.fromarray(ed).save(M.EXP / f'{nome}_quadro.png')
        np.save(M.EXP / f'{nome}_quadro_mask.npy', m)
        tiles.append(M.EXP / f'{nome}_quadro.png')
        print(f'expressão {nome}: área mudada {int(m.sum())} px')
    c['expr_edit'] = list(edits); salvar_cfg(c)
    if tiles:
        M.grade([*tiles], MASCOTE / 'grade_expressoes.png', list(edits))


ORDEM_BOCAS = ['M', 'U', 'E', 'C', 'O', 'A']
ORDEM_OLHOS = ['piscar', 'surpresa', 'feliz', 'serio']


def cmd_rostos(arq, arq_olhos=None, so_bocas=False):
    """arq = folha de 10 cabeças (antiga) ou folha de 6 bocas; arq_olhos = folha de 4 expressões (nova, opcional)."""
    c = cfg(); cor = tuple(c['fundo'])
    _, _, hb = M.cabeca()
    w0, h0 = hb[2] - hb[0], hb[3] - hb[1]
    M.BOC.mkdir(parents=True, exist_ok=True); M.EXP.mkdir(parents=True, exist_ok=True)
    if so_bocas:
        pares = list(zip(ORDEM_BOCAS, figuras(arq, 6)))
    elif arq_olhos:
        pares = list(zip(ORDEM_BOCAS, figuras(arq, 6))) + list(zip(ORDEM_OLHOS, figuras(arq_olhos, 4)))
    else:
        pares = list(zip(ORDEM_ROSTOS, figuras(arq, len(ORDEM_ROSTOS))))
    base_arr = np.array(Image.open(MASCOTE / 'base.png').convert('RGB')).astype(float)
    for nome, fig in pares:
        if arq_olhos and nome in ORDEM_OLHOS:
            # a folha de expressões vem com a cabeça em outra proporção: acha escala e posição que encaixam o
            # nariz/barba/cabelo (que não mudam) na cabeça aprovada, senão sai olho duplicado
            ref = base_arr[hb[1]:hb[3], hb[0]:hb[2]]
            zona = np.zeros(ref.shape[:2], bool); zona[int(h0 * .55):int(h0 * .95)] = True
            melhor = None
            for sc in np.arange(0.88, 1.13, 0.02):
                ww, hh = int(w0 * sc), int(h0 * sc)
                f = np.array(fig.resize((ww, hh), Image.LANCZOS)).astype(float)
                for dy in range(-40, 41, 4):
                    for dx in range(-30, 31, 6):
                        T_ = np.full((h0, w0, 3), cor, float)
                        y0_, x0_ = (h0 - hh) // 2 + dy, (w0 - ww) // 2 + dx
                        ys0, xs0 = max(0, y0_), max(0, x0_); ys1, xs1 = min(h0, y0_ + hh), min(w0, x0_ + ww)
                        T_[ys0:ys1, xs0:xs1] = f[ys0 - y0_:ys1 - y0_, xs0 - x0_:xs1 - x0_]
                        d = np.abs(T_[::3, ::3] - ref[::3, ::3]).sum(axis=2)[zona[::3, ::3]].mean()
                        if melhor is None or d < melhor[0]: melhor = (d, T_.astype(np.uint8))
            fig = Image.fromarray(melhor[1])
        # cabeça da folha no tamanho e no lugar exato da cabeça base -> vira uma "edição" da base
        fig = fig.resize((w0, h0), Image.LANCZOS)
        T = Image.new('RGB', (1024, 1024), cor); T.paste(fig, (hb[0], hb[1]))
        T.save((M.BOC if nome in M.BOCAS else M.EXP) / f'{nome}.png')
    recortes_folha(separadas=bool(arq_olhos) or so_bocas)


def recortes_folha(separadas=False):
    """As cabeças da folha são desenhos novos (não edições da base), então comparar com a base acusa o rosto todo.
    Aqui a região que muda é achada comparando as cabeças DA FOLHA entre si (são quase idênticas), e só essa região
    é levada pra cabeça base, com borda suave."""
    _, _, hb = M.cabeca()
    hx0, hy0, hx1, hy1 = hb; H_ = hy1 - hy0
    im = {n: np.array(Image.open((M.BOC if n in M.BOCAS else M.EXP) / f'{n}.png').convert('RGB')).astype(float)
          for n in ORDEM_ROSTOS if ((M.BOC if n in M.BOCAS else M.EXP) / f'{n}.png').exists()}
    bocas = [n for n in ORDEM_ROSTOS if n in M.BOCAS and n in im]; olhos = [n for n in ORDEM_ROSTOS if n not in M.BOCAS and n in im]
    def regiao(nomes, ref, y0f, y1f):
        st = np.stack([np.abs(im[n] - im[ref]).sum(axis=2) for n in nomes]).max(axis=0) > 70
        zona = np.zeros_like(st); zona[hy0 + int(H_ * y0f):hy0 + int(H_ * y1f), hx0 + int((hx1 - hx0) * .12):hx1 - int((hx1 - hx0) * .12)] = True
        st = ndimage.binary_opening(st & zona, structure=np.ones((3, 3)))
        lab, n = ndimage.label(ndimage.binary_dilation(st, iterations=6))
        if n:   # fica só com o maior pedaço (a boca / a faixa dos olhos)
            sz = ndimage.sum(st, lab, range(1, n + 1)); keep = [k + 1 for k, v in enumerate(sz) if v > sz.max() * 0.15]
            st &= np.isin(lab, keep)
        m = ndimage.binary_fill_holes(ndimage.binary_closing(ndimage.binary_dilation(st, iterations=14), iterations=8))
        return m
    base_c = np.array(Image.open(MASCOTE / 'base.png').convert('RGB')).astype(int)
    dentro = ndimage.binary_erosion(ndimage.binary_fill_holes(np.abs(base_c - np.array(cfg()['fundo'])).sum(axis=2) > M.TOL), iterations=18)
    def no_rosto(m, v):
        # nunca leva fundo da folha pra cabeça (vira mancha clara em cima da roupa)
        return m & dentro[..., None].squeeze() & (np.abs(v - np.array(cfg()['fundo'])).sum(axis=2) > M.TOL)
    mb = regiao(bocas, 'M', 0.70, 0.93) & dentro
    ys, xs = np.where(mb); BX = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]
    print('boca: caixa', BX, f'{BX[2]-BX[0]}x{BX[3]-BX[1]} px')
    base_a = np.array(Image.open(MASCOTE / 'base.png').convert('RGB')).astype(float)
    def acerta_cor(v, m):
        # a pele da folha sai num tom um pouco diferente: compara num anel em volta da região e corrige
        anel = ndimage.binary_dilation(m, iterations=10) & ~m
        pele = anel & (np.abs(base_a - v).sum(axis=2) < 90)
        if pele.sum() > 50:
            v = np.clip(v + (base_a[pele].mean(axis=0) - v[pele].mean(axis=0)), 0, 255)
        return v
    mbf = ndimage.gaussian_filter(mb.astype(float), 6) * mb.astype(float) ** 0   # borda suave
    mbf = np.clip(ndimage.gaussian_filter(mb.astype(float), 6) * 1.6, 0, 1) * (ndimage.binary_dilation(mb, iterations=8))
    for V in bocas:
        Image.fromarray(acerta_cor(im[V], mb).astype(np.uint8)).save(M.BOC / f'{V}_alinhada.png')
        np.save(M.BOC / f'{V}_mask.npy', mbf.astype(np.float32))
    if not olhos:   # 13/11: expressões vêm de edições da pose 1 (cmd_expr_edit), não de folha
        base = Image.open(MASCOTE / 'base.png').convert('RGB')
        tiles = [base] + [M.aplicar_boca(base, V, 1.0, 0, 0, (0, 0)) for V in bocas]
        M.grade_imgs([t.crop((hx0, hy0 + int(H_ * .3), hx1, hy1)) for t in tiles], MASCOTE / 'grade_rostos.png', ['base'] + bocas, lado=300)
        print('grade:', MASCOTE / 'grade_rostos.png'); return
    if separadas and cfg().get('pixel', True):
        # folha alinhada pela barba: troca a faixa inteira dos olhos+sobrancelhas (só o que mudou deixava olho duplicado)
        mo = np.zeros(base_c.shape[:2], bool)
        mo[hy0 + int(H_ * 0.30):hy0 + int(H_ * 0.56), hx0 + int((hx1 - hx0) * .14):hx1 - int((hx1 - hx0) * .14)] = True
    elif separadas:   # desenho liso: só olhos e sobrancelhas: abaixo disso a folha nova desenha nariz/bigode um pouco diferente (fantasma)
        mo = (regiao(olhos[1:], olhos[0], 0.33, 0.56) | regiao(olhos[:1] + olhos[2:], olhos[1], 0.33, 0.56))
        lim = np.zeros_like(mo); lim[hy0 + int(H_ * 0.30):hy0 + int(H_ * 0.58)] = True; mo &= lim
    else:
        mo = regiao(olhos, 'M', 0.35, 0.68)
    mo &= dentro   # olhos abertos da folha (cabeça M) x piscar/surpresa/feliz
    mf = ndimage.gaussian_filter(mo.astype(float), 4)
    ys, xs = np.where(mo); print('olhos: caixa', [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())])
    for X in olhos:
        Image.fromarray(acerta_cor(im[X], mo).astype(np.uint8)).save(M.EXP / f'{X}_alinhada.png')
        np.save(M.EXP / f'{X}_mask.npy', mf.astype(np.float32))
    base = Image.open(MASCOTE / 'base.png').convert('RGB')
    tiles = [base] + [M.aplicar_boca(base, V, 1.0, 0, 0, (0, 0)) for V in bocas] + [M.aplicar_olhos(base, X, 1.0, 0, 0, (0, 0)) for X in olhos]
    M.grade_imgs([t.crop((hx0, hy0 + int(H_ * .3), hx1, hy1)) for t in tiles], MASCOTE / 'grade_rostos.png', ['base'] + bocas + olhos, lado=300)
    print('grade:', MASCOTE / 'grade_rostos.png')



EXPR_EDIT = [   # 13/11: expressão = edição da própria pose 1 (nada colado de outro desenho)
    ('piscar', 'both eyes CLOSED in a natural blink, eyebrows relaxed, mouth gently closed'),
    ('feliz', 'happy smiling eyes, cheeks slightly raised, eyes slightly squinted with joy but still a bit open, mouth gently closed'),
    ('serio', 'focused and confident: eyebrows slightly lowered toward the center, eyes slightly narrowed, calm, mouth gently closed'),
    ('surpresa', "a friendly, pleasant surprise: both eyebrows raised, mouth open in a round 'oh!' shape (dark inside, a bit of upper teeth visible), eyes keep the SAME size and shape as now (NOT wide open, no extra white around the pupils)"),
]
POSES_SOLTAS = [
    ('explica', 'both hands open in front of the chest, explaining'),
    ('joinha', 'thumbs up at chest height'),
    ('aponta', 'one hand raised beside the head with the index finger pointing up'),
    ('susto', 'both hands open at shoulder height, palms forward, surprised'),
]
ESTILOS = {
    'pixel': '16-bit pixel art, crisp hard pixel edges, limited palette, thick dark outline, flat shading, no anti-aliasing blur',
    'cartoon': 'clean modern cartoon illustration, bold dark outlines, flat cel shading',
    '3d': '3D animated movie character, smooth stylized render, soft studio lighting on the character only',
}
FUNDO = '#F3EDDF'
ESTILO_REF = Path(__file__).resolve().parent.parent / 'referencias' / 'estilo-pixel.png'


def prompts(estilo='pixel', roupa='plain black hoodie', descricao=None, cabelo=None):
    E = ESTILOS.get(estilo, estilo)
    cab = (f' IMPORTANT, the hair must be exactly: {cabelo}. Ignore the lighting of the photo. Do NOT make the hair longer, '
           'looser or bigger than described.') if cabelo else ''
    if descricao:
        p1 = (f'Generate an image. Character head portrait for an animated mascot: {descricao}.{cab} ')
    else:
        ref = (' Two images are attached: the FIRST is a photo of the person; the SECOND is ONLY a style reference: copy its pixel art '
               'technique (pixel size, outline thickness, flat shading, limited palette), NOT its fox face, animal or colors.'
               ) if estilo == 'pixel' and ESTILO_REF.exists() else ''
        p1 = ('Generate an image.' + ref + ' Turn the person in the attached photo into a character head portrait for an animated mascot, '
              f'keeping their face shape, hairline, hairstyle, hair length, skin tone, eyebrows and beard shape faithful to the photo, so anyone who knows the person recognizes them at once. Do NOT add glasses, hats or accessories that are not in the photo.{cab} ')
    p1 += ('ONLY the head (and at most a tiny bit of neck), facing the camera straight on, centered, the head occupying only about 55% '
           'of the image width with plenty of empty background around it, top of the hair a little below the top edge, nothing touching '
           'the edges. Relaxed friendly expression with the mouth gently closed, lips clearly drawn, both eyes open and visible, eyebrows '
           f'clearly visible. Style: {E}. Plain flat solid background color exactly {FUNDO}, no shadow on the background, no gradient, '
           'no text, no border, no body, no shoulders. Square image.')
    ref2 = (' The attached fox sheet is ONLY a template: copy EXACTLY its proportions and framing: the same BIG head relative to '
            'the body, the same compact rounded body, the same hoodie volume and shoulder width, the same crop at the same height, '
            'the same distance between figures; copy its layout and pixel art style; do NOT copy the fox face, colors or animal.'
            ) if estilo == 'pixel' and ESTILO_REF.exists() else ''
    p2 = ('Now generate ONE wide image (16:9) of this exact same character: a character sheet with 8 half-body poses in a grid of '
          '4 columns and 2 rows, all the same size, evenly spaced, nothing touching the neighbors. In every pose the head must be IDENTICAL '
          'to the head above (same face, hair, beard, size, facing the camera, mouth gently closed). Each figure: head at the top of its '
          'cell, torso cut by the bottom edge of its cell, the whole body inside its own cell, hands never touching the cell border. Hands always '
          f'below the chin, never covering the face. Clothes in all poses: {roupa}, with visible fabric folds and shading. Poses in order '
          '(left to right, top row first): 1 both hands open in front of the chest explaining; 2 thumbs up at chest height; 3 arms crossed '
          'over the chest, confident; 4 one arm raised to the side pointing up with the index finger at shoulder height; 5 shrugging with '
          'both palms up at waist height; 6 one hand beside the body at shoulder height with the index finger up; 7 both hands open at '
          'shoulder height, palms forward, surprised; 8 OK sign with one hand at chest height. '
          f'Same style: {E}.' + ref2 + f' Plain flat background exactly {FUNDO} everywhere, no grid lines, no borders, no numbers, no text.')
    p3 = ('Now generate ONE wide image (16:9): a mouth sheet of this exact same character\'s HEAD, 6 heads in a grid of 3 columns and '
          '2 rows, all the same size, evenly spaced, each head centered in its cell, facing the camera straight on, nothing touching the '
          'neighbors. Every head must be IDENTICAL to the first head image (same face, hair, beard, colors, size and position inside its '
          'cell). ONLY the mouth changes; the eyes stay normal and open. Order (left to right, top row first): 1 lips pressed firmly closed, '
          'like saying "M"; 2 mouth slightly open in a relaxed talking position, small dark opening, a hint of upper teeth, like "U"; '
          '3 wide talking smile like saying "E", upper and lower teeth visible; 4 mouth clearly open mid-speech like saying "A" in '
          'conversation, dark interior, upper teeth visible, a bit of tongue, not a scream; 5 mouth in a clearly round "O" shape; '
          '6 mouth wide open in an excited "AH!", dark interior, teeth and tongue visible, big but friendly. Draw every mouth in the '
          f"character's own style. Same style: {E}. Plain flat background exactly {FUNDO}, no grid lines, no borders, no numbers, "
          'no text, no body.')
    p4 = ('Now generate ONE square image: an expression sheet of this exact same character\'s HEAD, 4 heads in a grid of 2 columns and '
          '2 rows, all the same size, evenly spaced, each head centered in its cell, facing the camera straight on, nothing touching the '
          'neighbors. Every head must be IDENTICAL to the first head image (same face, hair, beard, colors, size and position inside its '
          'cell). ONLY the eyes and eyebrows change, a little, in a friendly and appealing way; the mouth stays gently closed. The irises '
          'stay LARGE like in the first head (never tiny pupils, never too much white around the iris), no extra wrinkles. Order (left to '
          'right, top row first): 1 both eyes CLOSED in a natural blink, eyebrows relaxed; 2 pleasantly surprised: eyes just a little wider '
          'with the same big irises, both eyebrows raised; 3 happy: smiling eyes, cheeks raised, eyes slightly squinted with joy but still '
          'a bit open; 4 focused and confident: eyebrows slightly lowered toward the center, eyes slightly narrowed, calm, not angry. '
          f'Same style: {E}. Plain flat background exactly {FUNDO}, no grid lines, no borders, no numbers, no text, no body.')
    if estilo == 'pixel':
        # 12/11: UMA pose por imagem (folha de 8 poses pequenas virava defeito na montagem). Total: 7 imagens.
        tpl = (' The attached fox sheet is ONLY a template: copy EXACTLY its proportions (the same BIG head relative to the body, '
               'the same compact rounded body, the same hoodie volume and shoulder width); do NOT copy the fox face, colors or animal.'
               ) if ESTILO_REF.exists() else ''
        poses = []
        for k, (nome, desc) in enumerate(POSES_SOLTAS):
            poses.append(
                f'Now generate ONE square image of this exact same character in ONE half-body pose: {desc}. The head must be '
                'IDENTICAL to the first head image (same face, hair, beard), facing the camera, mouth gently closed. Head near the '
                'top of the image, the body cut by the bottom edge of the image, the figure centered with empty background on both '
                f'sides, hands never touching the image border. Clothes: {roupa}, with visible fabric folds and shading. Hands with '
                'the same skin color as the face, no gloves.'
                + (tpl if k == 0 else ' Keep EXACTLY the same body proportions, head size, framing and position as the previous pose image.')
                + f' Same style: {E}. Plain flat background exactly {FUNDO}, no text, no border.')
        exps = []
        for nome, desc in EXPR_EDIT:
            exps.append('Edit the ATTACHED pose image (the first pose: both hands open in front of the chest). Keep EVERYTHING exactly '
                        'identical, pixel for pixel: same character, same pose, same hands, same position, same size, same framing, '
                        f'same colors, same background. Change ONLY the face: {desc}. Same style: {E}.')
        return (p1, *poses, p3, *exps)
    return p1, p2, p3, p4


def cmd_prompts(args):
    import argparse
    ap = argparse.ArgumentParser(prog='folha.py prompts')
    ap.add_argument('--estilo', default='pixel'); ap.add_argument('--roupa', default='plain black hoodie')
    ap.add_argument('--descricao'); ap.add_argument('--cabelo', help='ex.: "JET BLACK (pure black, not brown)"')
    a = ap.parse_args(args)
    p = prompts(a.estilo, a.roupa, a.descricao, a.cabelo)
    c = cfg(); c['estilo'] = ESTILOS.get(a.estilo, a.estilo); c['pixel'] = a.estilo == 'pixel'; salvar_cfg(c)
    txt = ('COLE NO GEMINI (gemini.google.com), NUMA CONVERSA SÓ, UM DE CADA VEZ.\n'
           + ('' if a.descricao else 'No prompt 1, ANEXE A FOTO (de frente, rosto bem iluminado) antes de enviar.\n')
           + f'Depois de cada imagem: botão de baixar (seta no canto da imagem). No fim, arraste as {len(p)} imagens aqui.\n\n'
           + '\n\n'.join(f'===== PROMPT {i} =====\n{x}' for i, x in enumerate(p, 1)) + '\n')
    MASCOTE.mkdir(parents=True, exist_ok=True)
    if a.estilo == 'pixel' and not a.descricao and ESTILO_REF.exists():
        import shutil
        shutil.copy(ESTILO_REF, MASCOTE / 'estilo-pixel.png')
        txt = txt.replace('antes de enviar.\n', 'e DEPOIS a imagem de referência estilo-pixel.png (nessa ordem: foto primeiro) antes de enviar. No PROMPT 2 (primeira pose) anexe de novo a estilo-pixel.png.\n', 1)
    if a.estilo == 'pixel':
        n0 = 2 + len(POSES_SOLTAS) + 1
        txt = txt.replace('Depois de cada imagem:', f'Nos PROMPTS {n0} a {n0 + len(EXPR_EDIT) - 1} (expressões) anexe a imagem da PRIMEIRA POSE (mãos abertas) que você baixou.\nDepois de cada imagem:', 1)
    (MASCOTE / 'PROMPTS-GEMINI.txt').write_text(txt, encoding='utf-8')
    print(txt); print('salvo:', MASCOTE / 'PROMPTS-GEMINI.txt')
    if (MASCOTE / 'estilo-pixel.png').exists() and a.estilo == 'pixel' and not a.descricao:
        print('IMAGEM DE ESTILO para o usuário baixar e anexar no prompt 1:', MASCOTE / 'estilo-pixel.png')


def _contar(arq):
    c = cfg(); cor = np.array(c['fundo'])
    a = np.array(Image.open(arq).convert('RGB'))
    a = M.fundo_exato(a, tuple(int(x) for x in cor))
    m = ndimage.binary_closing(np.abs(a.astype(int) - cor).sum(axis=2) > M.TOL, iterations=3)
    lab, k = ndimage.label(m)
    sz = ndimage.sum(m, lab, range(1, k + 1)) if k else []
    return int(sum(1 for v in sz if v > m.size * 0.004))


def _no_chao(arq):
    """Fração da última faixa da imagem ocupada pelo personagem: poses (tronco cortado na borda) ~alto, cabeças ~0."""
    c = cfg(); cor = np.array(c['fundo'])
    a = np.array(Image.open(arq).convert('RGB')).astype(int)
    h = a.shape[0]
    return float((np.abs(a[int(h * 0.97):] - cor).sum(axis=2) > 60).mean())


def _classificar(arqs, n):
    """cabeça / 4 expressões / 6 bocas / 8 poses. Erro real 12/11: cabeças da folha de bocas se encostam e a contagem
    deu 3, trocando bocas com expressões. Por isso separa primeiro pelo FORMATO (prompts pedem cabeça e expressões
    quadradas, bocas e poses 16:9) e só depois usa a contagem dentro de cada par."""
    r = {a: Image.open(a).width / Image.open(a).height for a in arqs}
    quad = sorted(arqs, key=lambda a: r[a])[:2]; larg = [a for a in arqs if a not in quad]
    if max(r[a] for a in quad) < 1.2 and min(r[a] for a in larg) > 1.4:
        cab, olh = sorted(quad, key=lambda a: n[a])
        boc, pos = sorted(larg, key=lambda a: (n[a], _no_chao(a)))
        return cab, olh, boc, pos
    alvo = {}
    for a in sorted(arqs, key=lambda a: n[a]):
        k = min((1, 4, 6, 8), key=lambda v: abs(v - n[a]) + (100 if v in alvo else 0)); alvo[k] = a
    return alvo[1], alvo[4], alvo[6], alvo[8]


def cmd_montar_tudo(arqs):
    if len(arqs) == 2 + len(POSES_SOLTAS) + len(EXPR_EDIT):   # 13/11: cabeça, 4 poses, bocas, 4 expressões (edição da pose 1)
        r = {a: Image.open(a).width / Image.open(a).height for a in arqs}
        boc = max(arqs, key=lambda a: r[a])
        quad = sorted([a for a in arqs if a != boc], key=lambda a: Path(a).stat().st_mtime)
        cab = min(quad, key=_no_chao)
        resto = [a for a in quad if a != cab]
        def dif(a, b):
            A = np.array(Image.open(a).convert('L').resize((256, 256))).astype(float)
            B = np.array(Image.open(b).convert('L').resize((256, 256))).astype(float)
            return float(np.abs(A - B).mean())
        # as 4 expressões são quase iguais à pose 1: a pose 1 é a que tem mais "gêmeas" perto dela
        c0 = min(resto, key=lambda a: sorted(dif(a, b) for b in resto if b != a)[len(EXPR_EDIT) - 1])
        grupo = sorted([c0] + sorted([a for a in resto if a != c0], key=lambda a: dif(a, c0))[:len(EXPR_EDIT)],
                       key=lambda a: Path(a).stat().st_mtime)
        p1, exps = grupo[0], grupo[1:]          # a pose 1 foi baixada antes das edições; edições na ordem dos prompts
        pos = [p1] + [a for a in resto if a != p1 and a not in exps]
        MASCOTE.mkdir(parents=True, exist_ok=True)
        print(f'cabeça: {Path(cab).name} | poses: {", ".join(Path(a).name for a in pos)} | bocas: {Path(boc).name} | '
              f'expressões: {", ".join(f"{n}={Path(a).name}" for (n, _), a in zip(EXPR_EDIT, exps))}')
        import subprocess
        rr = subprocess.run([sys.executable, str(Path(__file__).with_name('mascote.py')), 'usar-base', str(Path(cab).resolve())])
        if rr.returncode: sys.exit('usar-base falhou')
        cmd_poses_soltas([str(Path(a).resolve()) for a in pos])
        cmd_rostos(str(Path(boc).resolve()), None, so_bocas=True)
        cmd_expr_edit(str(Path(p1).resolve()), {n: str(Path(a).resolve()) for (n, _), a in zip(EXPR_EDIT, exps)})
        rr = subprocess.run([sys.executable, str(Path(__file__).with_name('mascote.py')), 'montar'])
        if rr.returncode: sys.exit('montar falhou')
        print('\nPRONTO. Abra e OLHE: mascote/grade_final.png (poses), mascote/grade_expressoes.png (expressões).')
        return
    if len(arqs) == 7:   # 12/11: cabeça, 4 poses (uma por imagem), 6 bocas, 4 expressões, em qualquer ordem
        r = {a: Image.open(a).width / Image.open(a).height for a in arqs}
        boc = max(arqs, key=lambda a: r[a])                       # a única 16:9
        quad = [a for a in arqs if a != boc]
        n = {a: _contar(a) for a in quad}
        olh = max(quad, key=lambda a: n[a])                       # 4 cabeças
        resto = [a for a in quad if a != olh]
        cab = min(resto, key=_no_chao)                            # só a cabeça não encosta na borda de baixo
        pos = sorted([a for a in resto if a != cab], key=lambda a: Path(a).stat().st_mtime)   # ordem em que baixou
        MASCOTE.mkdir(parents=True, exist_ok=True)
        print(f'cabeça: {Path(cab).name} | poses: {", ".join(Path(a).name for a in pos)} | bocas: {Path(boc).name} | expressões: {Path(olh).name}')
        import subprocess
        rr = subprocess.run([sys.executable, str(Path(__file__).with_name('mascote.py')), 'usar-base', str(Path(cab).resolve())])
        if rr.returncode: sys.exit('usar-base falhou')
        cmd_poses_soltas([str(Path(a).resolve()) for a in pos])
        cmd_rostos(str(Path(boc).resolve()), str(Path(olh).resolve()))
        rr = subprocess.run([sys.executable, str(Path(__file__).with_name('mascote.py')), 'montar'])
        if rr.returncode: sys.exit('montar falhou')
        print('\nPRONTO. Abra e OLHE: mascote/grade_final.png (poses), mascote/grade_rostos.png (bocas e expressões).')
        return
    if len(arqs) == 4:   # jeito novo: cabeça, 8 poses, 6 bocas, 4 expressões (qualquer ordem)
        n = {a: _contar(a) for a in arqs}
        cab, olh, boc, pos = _classificar(arqs, n)
        MASCOTE.mkdir(parents=True, exist_ok=True)
        print(f'cabeça: {Path(cab).name} | poses: {Path(pos).name} ({n[pos]}) | bocas: {Path(boc).name} ({n[boc]}) | expressões: {Path(olh).name} ({n[olh]})')
        import subprocess
        r = subprocess.run([sys.executable, str(Path(__file__).with_name('mascote.py')), 'usar-base', str(Path(cab).resolve())])
        if r.returncode: sys.exit('usar-base falhou')
        cmd_poses(str(Path(pos).resolve()))
        cmd_rostos(str(Path(boc).resolve()), str(Path(olh).resolve()))
        r = subprocess.run([sys.executable, str(Path(__file__).with_name('mascote.py')), 'montar'])
        if r.returncode: sys.exit('montar falhou')
        print('\nPRONTO. Abra e OLHE: mascote/grade_final.png (poses), mascote/grade_rostos.png (bocas e expressões).')
        return
    if len(arqs) != 3:
        sys.exit('Passe as imagens: folha.py montar <cabeça> <poses> <bocas> <expressões>  (ou as 3 do jeito antigo)')
    ims = {a: Image.open(a) for a in arqs}
    cab = min(arqs, key=lambda a: abs(ims[a].width / ims[a].height - 1))
    largas = [a for a in arqs if a != cab]
    n = {a: _contar(a) for a in largas}
    rost = max(largas, key=lambda a: n[a]); pos = min(largas, key=lambda a: n[a])
    if rost == pos:
        rost, pos = largas
    MASCOTE.mkdir(parents=True, exist_ok=True)       # usuário que não rodou "prompts" ainda não tem a pasta
    print(f'cabeça: {Path(cab).name} | rostos: {Path(rost).name} ({n[rost]} figuras) | poses: {Path(pos).name} ({n[pos]} figuras)')
    import subprocess
    r = subprocess.run([sys.executable, str(Path(__file__).with_name('mascote.py')), 'usar-base', str(Path(cab).resolve())])
    if r.returncode: sys.exit('usar-base falhou')
    cmd_poses(str(Path(pos).resolve()))
    cmd_rostos(str(Path(rost).resolve()))
    r = subprocess.run([sys.executable, str(Path(__file__).with_name('mascote.py')), 'montar'])
    if r.returncode: sys.exit('montar falhou')
    print('\nPRONTO. Abra e OLHE: mascote/grade_final.png (poses), mascote/grade_rostos.png (bocas e expressões).')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(0)
    c, resto = sys.argv[1], sys.argv[2:]
    if c == 'prompts': cmd_prompts(resto)
    elif c == 'montar': cmd_montar_tudo(resto)
    elif c == 'poses': cmd_poses(resto[0])
    elif c == 'rostos': cmd_rostos(resto[0])
    else: print(__doc__)
