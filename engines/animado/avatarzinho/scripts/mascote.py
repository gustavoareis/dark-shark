"""Cria o mascote inteiro: cabeça base -> gestos (cabeça idêntica) -> bocas -> poses prontas pro vídeo.

Passos (cada um é um comando; rode na ordem e OLHE as grades geradas entre eles):

  python avatarzinho/scripts/mascote.py base   --de mascote/entrada.png      (foto/logo/desenho do usuário)  ou
  python avatarzinho/scripts/mascote.py base   --descricao "capivara pixel art de moletom verde..."
      -> mascote/base.png (cabeça de frente, 1024, fundo liso exato) + mascote/base_opcoes.png

  python avatarzinho/scripts/mascote.py gestos --so 1 --corpo "wearing a plain dark green hoodie"
      -> gera SÓ o gesto 1. Olhar mascote/gestos/p1.png. Aprovado? Ele vira a referência de corpo/roupa:
  python avatarzinho/scripts/mascote.py gestos --so 2,3,4,5,6,7,8
      -> mascote/gestos/g*.png (corpo gerado), p*.png (cabeça original colada), grade_gestos.png
     Refazer um gesto ruim: --so 4 (gera de novo só ele).

  python avatarzinho/scripts/mascote.py bocas  [--so M,O]
      -> mascote/bocas/M,U,E,C,O.png + grade_bocas.png

  python avatarzinho/scripts/mascote.py montar
      -> mascote/poses/p{N}.png + p{N}_{C,E,O,U,M}.png (1080, fundo transparente) + grade_final.png

Regras que vieram de erro real (não mudar sem motivo):
- Nunca redesenhar o rosto: o corpo é completado "pra baixo" e a cabeça ORIGINAL é colada por cima (template matching).
- Mão sempre abaixo do queixo (senão a cabeça colada corta a mão).
- Boca de CONVERSA tem que APARECER (07/11: "mal abre a boca, mal tem expressão"): C/E mostram dentes, A é a aberta das
  palavras fortes. Grito (boca gigante com língua o tempo todo) continua proibido. Nada de caixa preta desenhada por código.
- Expressões (piscar, surpresa, feliz, sério) mexem SÓ em olhos/sobrancelhas e viram camada por cima das bocas.

  python avatarzinho/scripts/mascote.py expressoes [--so piscar,feliz]
      -> mascote/expressoes/*.png + grade_expressoes.png   (rodar antes do montar)
- Fundo normalizado pra cor exata, senão aparece retângulo em volta do boneco.
"""
import argparse, json, shutil, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'comum'))  # comum.py, vozlocal.py
from comum import MASCOTE, cfg, salvar_cfg, BG_PADRAO
from imagem import gerar

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

GEST = MASCOTE / 'gestos'
BOC = MASCOTE / 'bocas'
EXP = MASCOTE / 'expressoes'
POSES = MASCOTE / 'poses'
TOL = 40

ESTILO_PADRAO = ('16-bit pixel art, crisp hard pixel edges, limited palette, thick dark outline, '
                 'flat shading, no anti-aliasing blur')

# gesto: (nome curto, descrição pro modelo). Mão SEMPRE abaixo do queixo.
GESTOS = [
    ('explica', 'both hands open in front of the chest, palms slightly up, explaining something'),
    ('joinha', 'one hand giving a thumbs up at chest height, the other arm relaxed down'),
    ('cruza', 'arms crossed over the chest, confident'),
    ('aponta', 'one arm raised to the side pointing UP and outward with the index finger (pointing at something above), hand at shoulder height, below the chin line'),
    ('ombros', 'shrugging: both palms up at waist height, elbows bent, "who knows?"'),
    ('dedo', 'one hand raised beside the body at shoulder height with the index finger up, "attention, one important thing"'),
    ('susto', 'both hands open at shoulder height, palms facing forward, surprised'),
    ('ok', 'one hand making an OK sign at chest height, the other arm relaxed'),
]

BOCAS = {   # forma -> pedido. Jeito do Augusto (aprovado pela Reilla 13/11): boca de CONVERSA pequena, abre 1-3 pixels,
            # mesma largura, sem dente e sem língua; nada de boca escancarada (a do "A" parecia grito/dentuço). Ver avatarzinho/referencias/cartilha_lipsync.md
    'M': 'lips pressed firmly closed in a flat line (like saying "M" or "P"), mouth NOT open at all',
    'U': 'mouth very slightly parted, a thin dark gap only one or two pixels tall, same width as the original mouth',
    'E': 'mouth barely open (like saying "i" or "s" softly): the same smile line with a very thin gap one or two pixels tall, a hint of teeth at most, NOT wider and NOT taller than the original mouth',
    'C': 'mouth open a little (like saying "a" in normal conversation), small dark opening two or three pixels tall, same width and smile curve, no tongue',
    'O': 'mouth forming a small rounded "o" (like saying "o" or "u"), small and round, not wide',
}

# Motor do ChatGPT (IMAGEM_PROVEDOR=chatgpt): a fresta escura do Augusto, no traço do gpt-image, parece boca DESDENTADA
# (Reilla 13/11). Mesma boca pequena, mas com uma fileirinha fina de dentes de cima no lugar do buraco escuro.
BOCAS_MOTOR = {   # 13/11 v3: v1 (fresta preta) = desdentado; v2 (dente em toda boca) = "só vejo dente". Meio-termo:
                  # interior marrom-avermelhado escuro (não preto) e só uma pontinha de dente nas mais abertas (E, C).
    'M': 'lips pressed gently closed in a flat line (like saying "M" or "P"), mouth not open',
    'U': 'lips very slightly parted: a thin gap filled with dark reddish-brown (the inside of the mouth, NOT black), no teeth visible, same width as the original mouth',
    'E': 'small talking smile, slightly parted: a thin dark reddish-brown opening (NOT black) with just a tiny hint of upper teeth in the middle, mostly hidden by the upper lip, NOT wider than the original mouth',
    'C': 'mouth open a little while talking (like saying "a"): a small opening filled with dark reddish-brown (the inside of the mouth, NOT black), the upper teeth only as a thin strip partly hidden by the upper lip, no tongue, same width, small and friendly',
    'O': 'mouth forming a small rounded "o" (like saying "o" or "u"): small round opening filled with dark reddish-brown (NOT black), no teeth, not wide',
}

EXPRESSOES = {  # olhos/sobrancelhas; a boca NÃO muda. Ficam numa camada por cima das bocas.
    'piscar': 'both eyes CLOSED in a natural blink (eyelids shut, curved lines), eyebrows relaxed',
    'surpresa': 'pleasantly surprised: both eyebrows raised, eyes keep the SAME size and shape (NOT wide open, no extra white around the pupils)',
    'piscadela': 'a playful WINK: ONLY the left eye closed (curved line), the right eye stays open exactly as it is, eyebrows relaxed',
    'feliz': 'happy smiling eyes (cheeks raised, eyes slightly squinted with joy), eyebrows relaxed and lifted',
    'serio': 'serious, focused, slightly skeptical look: eyebrows lowered and angled toward the center, eyes slightly narrowed',
}


# ---------------------------------------------------------------- utilidades
def bg_cor(a):
    borda = np.concatenate([a[:12].reshape(-1, 3), a[-12:].reshape(-1, 3), a[:, :12].reshape(-1, 3), a[:, -12:].reshape(-1, 3)])
    return np.median(borda, axis=0)


def fundo_exato(a, cor, tol=TOL):
    """Pixels perto da cor de fundo ligados à borda viram a cor exata (o resto do desenho não muda)."""
    near = np.abs(a.astype(int) - bg_cor(a)).sum(axis=2) < tol
    lab, _ = ndimage.label(near)
    ed = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    fundo = np.isin(lab, ed[ed > 0])
    a = a.copy(); a[fundo] = cor
    return a


def alpha_borda(a, cor):
    """Transparência só no fundo ligado à borda (o brilho do olho, da mesma cor, continua opaco)."""
    near = np.abs(a.astype(int) - np.array(cor)).sum(axis=2) < TOL
    lab, n = ndimage.label(near)
    ed = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    fundo = np.isin(lab, ed[ed > 0])
    if n:
        sz = ndimage.sum(near, lab, range(1, n + 1))
        fundo |= np.isin(lab, [k + 1 for k, v in enumerate(sz) if v > 3000 * (a.shape[0] / 1080) ** 2])
    return np.dstack([a.astype(np.uint8), np.where(fundo, 0, 255).astype(np.uint8)])


def grade(arqs, out, legendas=None, lado=360, cols=4):
    arqs = list(arqs)
    rows = (len(arqs) + cols - 1) // cols
    G = Image.new('RGB', (cols * lado, rows * lado), (200, 40, 40))
    d = ImageDraw.Draw(G)
    for k, f in enumerate(arqs):
        im = Image.open(f).convert('RGBA'); im.thumbnail((lado, lado))
        G.paste(im, ((k % cols) * lado, (k // cols) * lado), im)
        d.text(((k % cols) * lado + 8, (k // cols) * lado + 6), (legendas or [Path(x).stem for x in arqs])[k], fill='white')
    G.save(out); print('grade:', out)


def resample():
    return Image.NEAREST if cfg().get('pixel', True) else Image.LANCZOS


# ---------------------------------------------------------------- 1. base
def cmd_base(a):
    c = cfg()
    cor = tuple(c.get('fundo') or BG_PADRAO)
    hexcor = '#%02X%02X%02X' % cor
    estilo = a.estilo or c.get('estilo') or ESTILO_PADRAO
    pedido = (f'Character head portrait for an animated mascot: ONLY the head (and at most a tiny bit of neck), '
              f'facing the camera straight on, centered, occupying about 60% of the image width, top of the head near the top. '
              f'Friendly closed-mouth smile, simple small mouth clearly visible, both eyes visible. '
              f'Style: {estilo}. Plain flat solid background color exactly {hexcor}, no shadow, no gradient, no text, no border, no body, no shoulders.')
    refs = []
    if a.de:
        refs = [Path(a.de).resolve()]
        pedido = 'Turn the character/person/logo in the reference image into a mascot. ' + pedido + ' Keep the identity, colors and key features of the reference.'
    if a.descricao:
        pedido += f' The mascot: {a.descricao}.'
    MASCOTE.mkdir(exist_ok=True)
    opcoes = []
    for k in range(a.n):
        o = MASCOTE / f'base_opcao{k + 1}.png'
        gerar(pedido, o, refs, '1K'); opcoes.append(o)
    grade(opcoes, MASCOTE / 'base_opcoes.png', cols=len(opcoes))
    c.update({'estilo': estilo, 'fundo': list(cor), 'pixel': 'pixel' in estilo.lower()})  # cartoon: redimensiona liso
    if a.descricao: c['descricao'] = a.descricao
    salvar_cfg(c)
    print('Escolha uma opção e rode: python avatarzinho/scripts/mascote.py usar-base mascote/base_opcaoN.png')


def cmd_usar_base(a):
    """Normaliza a cabeça escolhida: quadrado 1024, fundo exato, cabeça centrada com margem."""
    c = cfg(); cor = tuple(c['fundo'])
    a_ = np.array(Image.open(a.arquivo).convert('RGB'))
    a_ = fundo_exato(a_, cor)
    m = np.abs(a_.astype(int) - np.array(cor)).sum(axis=2) > TOL
    ys, xs = np.where(m)
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    crop = Image.fromarray(a_[y0:y1 + 1, x0:x1 + 1])
    s = min(820 / crop.width, 900 / crop.height)
    crop = crop.resize((int(crop.width * s), int(crop.height * s)), resample())
    base = Image.new('RGB', (1024, 1024), cor)
    base.paste(crop, ((1024 - crop.width) // 2, 1024 - 40 - crop.height))
    base.save(MASCOTE / 'base.png')
    print('ok mascote/base.png (cabeça', crop.size, ')')


# ---------------------------------------------------------------- 2. gestos
def cabeca():
    """Cabeça = tudo que não é fundo na base.png, recortado."""
    c = cfg(); cor = np.array(c['fundo'])
    b = Image.open(MASCOTE / 'base.png').convert('RGB')
    m = np.abs(np.array(b).astype(int) - cor).sum(axis=2) > TOL
    if c.get('pixel', True):
        m = ndimage.binary_fill_holes(m)
    else:
        # desenho liso: só fecha os buracos do miolo do rosto (branco dos olhos/dentes); os buracos entre as mechas
        # do cabelo e perto do pescoço são fundo de verdade e ficam de fora (senão viram contorno branco no vídeo)
        cheio = ndimage.binary_fill_holes(m); ys, xs = np.where(cheio)
        y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
        lab, n = ndimage.label(cheio & ~m)
        for k, (cy, cx) in enumerate(ndimage.center_of_mass(cheio & ~m, lab, range(1, n + 1)), 1):
            fy, fx = (cy - y0) / max(1, y1 - y0), (cx - x0) / max(1, x1 - x0)
            if 0.25 < fy < 0.80 and 0.22 < fx < 0.78:
                m |= lab == k
    if not c.get('pixel', True):
        # fundo claro (sombra bege, anti-aliasing) ligado ao lado de fora da cabeça sai da máscara;
        # o branco dos olhos fica, porque é cercado de contorno escuro
        arr0 = np.array(b).astype(int)
        claro = (arr0.mean(axis=2) > 165) & ((arr0.max(axis=2) - arr0.min(axis=2)) < 60)
        lab, n = ndimage.label(claro | ~m)
        fora = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
        m &= ~np.isin(lab, list(fora))
        m = ndimage.binary_opening(m, iterations=1)
    if not c.get('pixel', True):
        # halo claro na borda (desenho com anti-aliasing): sai da máscara, senão vira contorno branco em cima do corpo
        arr = np.array(b).astype(int)
        borda = m & ~ndimage.binary_erosion(m, iterations=8)
        m &= ~(borda & (arr.mean(axis=2) > 175))
        m = ndimage.binary_opening(m, iterations=1)
    # 13/11: tira a beirada de baixo (contorno onde o pescoço da cabeça termina): sem isso fica uma linha preta
    # cortando o pescoço do corpo. Corta os últimos ~2,2% da altura em cada coluna, seguindo o formato do V.
    ys, xs = np.where(m)
    corte = max(6, int((ys.max() - ys.min()) * 0.032))
    baixo = np.zeros_like(m)
    for x in np.unique(xs):
        col = np.where(m[:, x])[0]
        if len(col) > corte * 3: baixo[col[-corte:], x] = True
    m = m & ~baixo
    ys, xs = np.where(m)
    box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    return b.crop(box), Image.fromarray((m[box[1]:box[3], box[0]:box[2]] * 255).astype(np.uint8)), box


def tela_gesto():
    """Base no topo de uma tela 2048 (o modelo completa o corpo pra baixo)."""
    c = cfg(); cor = tuple(c['fundo'])
    T = Image.new('RGB', (2048, 2048), cor)
    T.paste(Image.open(MASCOTE / 'base.png').convert('RGB'), (512, 0))
    GEST.mkdir(parents=True, exist_ok=True)
    T.save(GEST / 'tela.png')
    return GEST / 'tela.png'


def _tira_linha_pescoco(o, X, Y, w, h):
    """13/11: linha fina escura atravessando o pescoço (contorno da cabeça que o gerador copiou como 'colar'):
    pixel escuro com pele logo acima E logo abaixo vira pele."""
    o = o.copy(); a = o.astype(int)
    lum = a.mean(axis=2)
    pele = (a[..., 0] > 150) & (a[..., 0] > a[..., 2] + 30) & (lum > 120)
    y0, y1 = Y + int(h * 0.80), min(o.shape[0] - 8, Y + int(h * 1.25))
    x0, x1 = max(0, X + int(w * 0.2)), min(o.shape[1], X + int(w * 0.8))
    for d in (6, 10, 14):
        esc = ~pele & (lum < 200)
        cima = np.zeros_like(pele); cima[d:] = pele[:-d]
        baixo = np.zeros_like(pele); baixo[:-d] = pele[d:]
        alvo = esc & cima & baixo
        alvo[:y0] = False; alvo[y1:] = False; alvo[:, :x0] = False; alvo[:, x1:] = False
        if alvo.any():
            cor = np.median(a[pele & ~alvo][::7], axis=0) if pele.any() else np.array([230, 170, 140])
            perto = np.zeros_like(alvo)
            ys, xs = np.where(alvo)
            for yy, xx in zip(ys, xs):
                viz = a[max(0, yy - d - 2):yy - d + 3, xx]
                o[yy, xx] = viz.mean(axis=0) if len(viz) else cor
            a = o.astype(int); lum = a.mean(axis=2)
    return o


def colar(i):
    """Acha escala/posição da cabeça no gesto gerado e cola a cabeça original por cima."""
    head, mask, _ = cabeca()
    g = Image.open(GEST / f'g{i}.png').convert('RGB')
    if g.size != (2048, 2048):
        g = g.resize((2048, 2048), Image.LANCZOS)
    a = np.array(g).astype(float).mean(axis=2)
    f = 8; small = a[::f, ::f]
    best = None
    for s in np.arange(0.70, 1.50, 0.02):
        w, h = int(head.width * s), int(head.height * s)
        t = np.array(head.resize((max(1, w // f), max(1, h // f)), Image.BILINEAR)).astype(float).mean(axis=2)
        mk = np.array(mask.resize((max(1, w // f), max(1, h // f)))) > 128
        th, tw = t.shape; H, W = small.shape
        for y in range(0, H // 2 - th + 1):
            for x in range(0, W - tw + 1):
                d = ((small[y:y + th, x:x + tw] - t) ** 2)[mk].mean()
                if best is None or d < best[0]:
                    best = (d, s, x * f, y * f)
    d0, s, X, Y = best
    for s2 in np.arange(s - 0.012, s + 0.013, 0.004):
        w, h = int(head.width * s2), int(head.height * s2)
        t = np.array(head.resize((w, h), Image.NEAREST)).astype(float).mean(axis=2)[::2, ::2]
        mk = np.array(mask.resize((w, h), Image.NEAREST))[::2, ::2] > 128
        for dy in range(-12, 13, 2):
            for dx in range(-12, 13, 2):
                y, x = Y + dy, X + dx
                if y < 0 or x < 0: continue
                reg = a[y:y + h:2, x:x + w:2]
                if reg.shape != t.shape: continue
                d = ((reg - t) ** 2)[mk].mean()
                if d < best[0]: best = (d, s2, x, y)
    d, s, X, Y = best
    w, h = int(head.width * s), int(head.height * s)
    out = g.copy(); out.paste(head.resize((w, h), resample()), (X, Y), mask.resize((w, h), Image.NEAREST))
    # buraquinhos de fundo entre a cabeça colada e o corpo (pontas do cabelo, gola) voltam a ser o desenho do gesto;
    # senão o vídeo desenha contorno branco em volta deles
    o = np.array(out); orig = np.array(g); cor_ = np.array(cfg()['fundo'])
    if not cfg().get('pixel', True):
        # borda da cabeça colada (anti-aliasing claro) por cima da roupa escura vira risco branco: ali fica o mais escuro
        mm = np.zeros(o.shape[:2], bool); mr = np.array(mask.resize((w, h), Image.NEAREST)) > 128
        yy, xx = slice(Y, min(o.shape[0], Y + h)), slice(X, min(o.shape[1], X + w))
        mm[yy, xx] = mr[:yy.stop - yy.start, :xx.stop - xx.start]
        faixa = mm & ~ndimage.binary_erosion(mm, iterations=6)
        embaixo = np.abs(orig.astype(int) - cor_).sum(axis=2) > TOL
        troca = faixa & embaixo & (orig.mean(axis=2) < o.mean(axis=2))
        o[troca] = orig[troca]
        # restos claros e sem cor (cinza/bege) colados na roupa escura, da metade da cabeça pra baixo: viram a cor da roupa
        lum = o.mean(axis=2); sat = o.max(axis=2).astype(int) - o.min(axis=2)
        exato = np.abs(o.astype(int) - cor_).sum(axis=2) <= 6
        claro = (lum > 120) & (sat < 50) & ~exato
        escuro = lum < 70
        perto = ndimage.binary_dilation(escuro, iterations=10)
        alvo = claro & perto; alvo[:Y + int(h * 0.55)] = False
        lab, n = ndimage.label(alvo)
        if n:
            # manchas que encostam no fundo de fora ficam (são a borda do boneco); as outras viram a cor da roupa
            toca = np.unique(lab[ndimage.binary_dilation(exato, iterations=3) & alvo])
            r = alvo & ~np.isin(lab, toca[toca > 0])
            if r.any() and escuro.any():
                o[r] = np.median(o[escuro & perto][::50], axis=0).astype(np.uint8)
    # 13/11: nada DENTRO da cabeça colada é "buraco" (o branco do olho bege, perto da cor do fundo, virava o olho
    # redesenhado do gesto = olho com pixels soltos). Só vale fora da cabeça (entre cabelo, gola e ombro).
    cab = np.zeros(o.shape[:2], bool); mr_ = np.array(mask.resize((w, h), Image.NEAREST)) > 128
    yy_, xx_ = slice(Y, min(o.shape[0], Y + h)), slice(X, min(o.shape[1], X + w))
    cab[yy_, xx_] = mr_[:yy_.stop - yy_.start, :xx_.stop - xx_.start]
    cab = ndimage.binary_erosion(cab, iterations=4)
    fig = np.abs(o.astype(int) - cor_).sum(axis=2) > TOL
    buraco = ndimage.binary_fill_holes(ndimage.binary_closing(fig, iterations=6)) & ~fig & ~cab
    buraco[:Y + int(h * 0.5)] = False
    o[buraco] = orig[buraco]
    # vão de fundo preso entre cabelo e ombro (o próprio gesto gerado tem): pinta com a cor da roupa ali perto
    fig = np.abs(o.astype(int) - cor_).sum(axis=2) > TOL
    preso = ndimage.binary_fill_holes(ndimage.binary_closing(fig, iterations=10)) & ~fig & ~cab
    preso[:Y + int(h * 0.5)] = False
    if preso.any():
        viz = ndimage.binary_dilation(preso, iterations=12) & fig & (o.mean(axis=2) < 90)
        if viz.any():
            o[preso] = np.median(o[viz], axis=0).astype(np.uint8)
    o = _tira_linha_pescoco(o, X, Y, w, h)
    out = Image.fromarray(fundo_exato(o, tuple(cfg()['fundo'])))
    out.save(GEST / f'p{i}.png')
    # aviso de corpo cortado nas laterais (descartar)
    m = np.abs(np.array(out).astype(int) - np.array(cfg()['fundo'])).sum(axis=2) > TOL
    lado = int(m[:, :6].sum() + m[:, -6:].sum())
    erro = round(float(d) ** 0.5, 1)
    aviso = []
    if erro > 25: aviso.append('cabeça não bateu bem (erro alto) -> gerar de novo')
    if lado > 200: aviso.append('corpo encosta na lateral (cortado) -> gerar de novo')
    print(f'gesto {i}: erro {erro} escala {round(s, 3)} pos {X},{Y}', ' | '.join(aviso))
    return {'s': round(float(s), 4), 'X': int(X), 'Y': int(Y), 'erro': erro}


def cmd_gestos(a):
    c = cfg(); tela = tela_gesto()
    hexcor = '#%02X%02X%02X' % tuple(c['fundo'])
    so = [int(x) for x in a.so.split(',')] if a.so else range(1, len(GESTOS) + 1)
    geo = c.setdefault('geo', {})
    if a.corpo:
        c['corpo'] = a.corpo; salvar_cfg(c)
    corpo = c.get('corpo') or 'simple outfit that matches the head'
    for i in so:
        nome, desc = GESTOS[i - 1]
        if not a.so_colar:
            # a partir do 2º gesto, o gesto 1 aprovado vira referência de corpo/roupa (senão cada gesto vem com roupa diferente)
            ref_corpo = GEST / f'p{a.ref_corpo}.png'
            usa_ref = i != a.ref_corpo and ref_corpo.exists()
            p = (f'The first image shows the head of a mascot at the top of an empty canvas. Complete the image DOWNWARD: draw the '
                 f'upper body (chest, arms, hands) of this same character below the head, as a half-body shot: the torso '
                 f'continues all the way down and is cut by the BOTTOM edge of the image (no legs, no floating body). '
                 f'Body and clothes: {corpo}. '
                 + ('The body, clothes, proportions and colors must be EXACTLY the same as in the second image (same character), only the arms and hands change. ' if usa_ref else '')
                 + f'Pose: {desc}. Hands must stay BELOW the chin and must not cover the face. '
                 f'Do NOT change the head at all: same size, same position, same face, same colors. '
                 f'The body must fit fully inside the left and right edges. Same art style: {c.get("estilo", ESTILO_PADRAO)}. '
                 f'Keep the plain flat background exactly {hexcor}. No text, no frame.')
            gerar(p, GEST / f'g{i}.png', [tela] + ([ref_corpo] if usa_ref else []), '2K')
        geo[str(i)] = colar(i)
        c.setdefault('poses', {})[str(i)] = nome
        salvar_cfg(c)
    todos = sorted(GEST.glob('p[0-9]*.png'), key=lambda f: int(f.stem[1:]))
    grade(todos, MASCOTE / 'grade_gestos.png', [f'{f.stem} {c["poses"].get(f.stem[1:], "")}' for f in todos])


# ---------------------------------------------------------------- 3. bocas
def _paralelo(tarefas):
    """Gera várias imagens ao mesmo tempo (cada uma leva ~30-60 s)."""
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max_workers=2) as ex:
        pendentes = 0
        for f in [ex.submit(gerar, *t) for t in tarefas]:
            try: f.result()
            except SystemExit as e:
                if e.code == 3: pendentes += 1
                else: print('falhou:', e)
    if pendentes:   # modo motor do ChatGPT: gere as imagens listadas acima (GERAR IMAGEM) e rode o mesmo comando de novo
        sys.exit(3)


def _pedido(parte, hexcor):
    return (f'Edit this image. Change ONLY {parte}. Everything else must stay exactly identical: '
            f'same character, same head shape, same hair, same beard, same outline, same colors, same position, same size, '
            f'same art style, same flat background {hexcor}. Do not redraw the face, do not zoom, do not move anything. '
            f'Draw it in the character\'s own style, no box or rectangle around it.')


def _bocas():
    from comum import env
    return BOCAS_MOTOR if env().get('IMAGEM_PROVEDOR', '').lower() in ('chatgpt', 'motor') else BOCAS


def cmd_bocas(a):
    c = cfg(); BOC.mkdir(parents=True, exist_ok=True)
    hexcor = '#%02X%02X%02X' % tuple(c['fundo'])
    so = a.so.split(',') if a.so else list(BOCAS)
    _paralelo([(_pedido(f'the mouth: {_bocas()[V]}', hexcor), BOC / f'{V}.png', [MASCOTE / 'base.png'], '1K') for V in so])
    grade([MASCOTE / 'base.png'] + [BOC / f'{V}.png' for V in BOCAS if (BOC / f'{V}.png').exists()],
          MASCOTE / 'grade_bocas_inteiras.png', ['base'] + [V for V in BOCAS if (BOC / f'{V}.png').exists()], cols=7)
    recortes_boca()


def cmd_expressoes(a):
    """Olhos e sobrancelhas: piscar, surpresa, feliz, sério. A boca fica a de repouso."""
    c = cfg(); EXP.mkdir(parents=True, exist_ok=True)
    hexcor = '#%02X%02X%02X' % tuple(c['fundo'])
    so = a.so.split(',') if a.so else list(EXPRESSOES)
    _paralelo([(_pedido(f'the eyes and eyebrows: {EXPRESSOES[X]}. The mouth must stay exactly as it is', hexcor),
                EXP / f'{X}.png', [MASCOTE / 'base.png'], '1K') for X in so])
    recortes_olhos()


def recortes_olhos():
    """Igual às bocas, mas na faixa dos olhos: guarda só o que mudou entre a base e cada expressão."""
    base = np.array(Image.open(MASCOTE / 'base.png').convert('RGB')).astype(int)
    _, _, hb = cabeca()
    hx0, hy0, hx1, hy1 = hb
    H_ = hy1 - hy0
    ry0, ry1 = hy0 + int(H_ * 0.12), hy0 + int(H_ * 0.58)       # testa até embaixo dos olhos
    rx0, rx1 = hx0 + int((hx1 - hx0) * 0.08), hx1 - int((hx1 - hx0) * 0.08)
    ref = base[hy0 + int(H_ * 0.6):hy1, hx0:hx1]                 # alinha pelo queixo/barba (não muda)
    info = {}
    for X in EXPRESSOES:
        f = EXP / f'{X}.png'
        if not f.exists(): continue
        v = np.array(Image.open(f).convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(int)
        best = None
        for dy in range(-20, 21, 2):
            for dx in range(-20, 21, 2):
                y0 = hy0 + int(H_ * 0.6) + dy
                if y0 < 0 or hy1 + dy > 1024 or hx0 + dx < 0 or hx1 + dx > 1024: continue
                reg = v[y0:hy1 + dy, hx0 + dx:hx1 + dx]
                if reg.shape != ref.shape: continue
                d = np.abs(reg - ref).mean()
                if best is None or d < best[0]: best = (d, dx, dy)
        d, dx, dy = best
        v2 = np.roll(np.roll(v, -dy, axis=0), -dx, axis=1)
        diff = np.abs(v2 - base).sum(axis=2) > 60
        zona = np.zeros_like(diff); zona[ry0:ry1, rx0:rx1] = True
        diff = ndimage.binary_opening(diff & zona, structure=np.ones((3, 3)))
        if diff.sum() < 50:
            print(f'expressão {X}: quase nada mudou (gerar de novo: --so {X})'); continue
        # máscara macia: região que mudou, engordada e com borda suave (sem recorte serrilhado)
        m = ndimage.binary_closing(ndimage.binary_dilation(diff, iterations=10), iterations=6)
        m = ndimage.binary_fill_holes(m)
        mf = ndimage.gaussian_filter(m.astype(float), 3) * zona
        np.save(EXP / f'{X}_mask.npy', mf.astype(np.float32))
        Image.fromarray(v2.astype(np.uint8)).save(EXP / f'{X}_alinhada.png')
        info[X] = {'desloc': [dx, dy], 'erro_alinhamento': round(float(d), 1), 'pixels': int(diff.sum())}
        print(f'expressão {X}: alinhamento {info[X]["desloc"]} erro {info[X]["erro_alinhamento"]} pixels {info[X]["pixels"]}'
              + (' <- erro alto: o modelo mexeu no rosto todo, gerar de novo' if d > 18 else ''))
    if info:
        tiles = [Image.open(MASCOTE / 'base.png').convert('RGB')] + [aplicar_olhos(Image.open(MASCOTE / 'base.png').convert('RGB'), X, 1.0, 0, 0, (0, 0)) for X in info]
        grade_imgs(tiles, MASCOTE / 'grade_expressoes.png', ['base'] + list(info))
        print('grade:', MASCOTE / 'grade_expressoes.png')


def grade_imgs(ims, out, legendas, lado=360):
    W = Image.new('RGB', (lado * len(ims), lado + 30), 'white'); dr = ImageDraw.Draw(W)
    for k, im in enumerate(ims):
        t = im.copy(); t.thumbnail((lado, lado)); W.paste(t, (k * lado, 30)); dr.text((k * lado + 6, 6), legendas[k], fill='black')
    W.save(out)


def aplicar_olhos(P, X, S, OX, OY, origem, rgba=False):
    """Cola os olhos/sobrancelhas da expressão X em P (mesma conta do aplicar_boca). rgba=True devolve só a camada."""
    m = np.load(EXP / f'{X}_mask.npy')
    v = np.array(Image.open(EXP / f'{X}_alinhada.png').convert('RGB'))
    ys, xs = np.where(m > 0.02)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    patch = Image.fromarray(v[y0:y1, x0:x1].astype(np.uint8))
    mk = Image.fromarray((np.clip(m[y0:y1, x0:x1], 0, 1) * 255).astype(np.uint8))
    w, h = max(1, round((x1 - x0) * S)), max(1, round((y1 - y0) * S))
    px, py = int(OX + (x0 - origem[0]) * S), int(OY + (y0 - origem[1]) * S)
    # 13/11: com pose solta, a pele da pose (desenho do Gemini) tem outro tom que a folha de expressões: sem isso
    # aparece uma faixa mais clara nos olhos. Acerta o tom da PELE do recorte pelo tom da pele da pose embaixo.
    pr_ = np.array(patch.resize((w, h), Image.LANCZOS)).astype(float)
    mr = np.array(mk.resize((w, h), Image.LANCZOS)).astype(float) / 255
    base = np.array(P.convert('RGB'))[max(0, py):py + h, max(0, px):px + w].astype(float)
    if base.shape[:2] == pr_.shape[:2]:
        lum_p = pr_.mean(axis=2); lum_b = base.mean(axis=2)
        pele = (mr > 0.5) & (lum_p > 110) & (lum_b > 110)          # só pele (sem olho, sobrancelha, cabelo)
        if pele.sum() > 50:
            k = np.median(base[pele], axis=0) / np.maximum(1, np.median(pr_[pele], axis=0))
            pr_ = np.clip(pr_ * k, 0, 255)
    patch = Image.fromarray(pr_.astype(np.uint8)); w, h = patch.size
    if rgba:
        o = Image.new('RGBA', P.size, (0, 0, 0, 0))
        pr = patch.resize((w, h), Image.LANCZOS).convert('RGBA'); pr.putalpha(mk.resize((w, h), Image.LANCZOS))
        o.alpha_composite(pr, (px, py)); return o
    o = P.copy(); o.paste(patch.resize((w, h), Image.LANCZOS), (px, py), mk.resize((w, h), Image.LANCZOS))
    return o


def recortes_boca():
    """Acha onde está a boca (o que muda entre base e cada forma) e salva o recorte de cada uma."""
    c = cfg(); cor = np.array(c['fundo'])
    base = np.array(Image.open(MASCOTE / 'base.png').convert('RGB')).astype(int)
    _, _, hb = cabeca()
    hx0, hy0, hx1, hy1 = hb
    # região onde a boca pode estar: metade de baixo da cabeça, faixa central
    ry0, ry1 = hy0 + int((hy1 - hy0) * 0.40), hy1
    rx0, rx1 = hx0 + int((hx1 - hx0) * 0.15), hx1 - int((hx1 - hx0) * 0.15)
    info = {}; difs = {}
    for V in BOCAS:
        f = BOC / f'{V}.png'
        if not f.exists(): continue
        v = np.array(Image.open(f).convert('RGB').resize((1024, 1024), resample())).astype(int)
        # alinhar pela parte de cima da cabeça (o modelo às vezes desloca uns pixels)
        best = None
        ref = base[hy0:ry0, hx0:hx1]
        for dy in range(-16, 17, 2):
            for dx in range(-16, 17, 2):
                if hy0 + dy < 0 or hx0 + dx < 0 or hx1 + dx > 1024: continue
                reg = v[hy0 + dy:ry0 + dy, hx0 + dx:hx1 + dx]
                if reg.shape != ref.shape: continue
                d = np.abs(reg - ref).mean()
                if best is None or d < best[0]: best = (d, dx, dy)
        d, dx, dy = best
        v2 = np.roll(np.roll(v, -dy, axis=0), -dx, axis=1)
        diff = np.abs(v2 - base).sum(axis=2) > 60
        zona = np.zeros_like(diff); zona[ry0:ry1, rx0:rx1] = True
        diff = ndimage.binary_opening(diff & zona, structure=np.ones((3, 3)))
        lab, n = ndimage.label(ndimage.binary_dilation(diff, iterations=4))
        if n == 0:
            print(f'boca {V}: nada mudou (gerar de novo)'); continue
        sz = ndimage.sum(diff, lab, range(1, n + 1))
        cx = (hx0 + hx1) / 2
        # fica com os pedaços grandes perto do centro (boca nova + sumiço da boca antiga); ignora sujeira longe
        keep = []
        for k in range(n):
            ys, xs = np.where(lab == k + 1)
            if sz[k] >= 20 and abs(xs.mean() - cx) < (hx1 - hx0) * 0.3:
                keep.append(k + 1)
        diff &= np.isin(lab, keep)
        difs[V] = diff
        Image.fromarray(v2.astype(np.uint8)).save(BOC / f'{V}_alinhada.png')
        info[V] = {'desloc': [dx, dy], 'erro_alinhamento': round(float(d), 1), 'pixels': int(diff.sum())}
    if not difs:
        return
    # caixa única da boca = tudo que muda em qualquer forma (+ a boca de repouso), com margem
    uni = np.zeros_like(next(iter(difs.values())))
    for dm in difs.values(): uni |= dm
    ys, xs = np.where(uni)
    BX = [int(xs.min()) - 6, int(ys.min()) - 6, int(xs.max()) + 7, int(ys.max()) + 7]
    caixa = np.zeros_like(uni); caixa[BX[1]:BX[3], BX[0]:BX[2]] = True
    for V, dm in difs.items():
        m = ndimage.binary_dilation(dm, iterations=4) & caixa
        np.save(BOC / f'{V}_mask.npy', m)
        info[V]['box'] = BX
        aviso = ' <- mudou área grande demais (o modelo mexeu em mais coisa): gerar de novo' if dm.sum() > (BX[2] - BX[0]) * (BX[3] - BX[1]) * 0.8 else ''
        print(f'boca {V}: alinhamento {info[V]["desloc"]} erro {info[V]["erro_alinhamento"]} pixels {info[V]["pixels"]}{aviso}')
    print('caixa da boca', BX, f'({BX[2] - BX[0]}x{BX[3] - BX[1]} px)')
    if BX[2] - BX[0] > (hx1 - hx0) * 0.6 or BX[3] - BX[1] > (hy1 - hy0) * 0.35:
        print('AVISO: caixa da boca grande demais -> alguma forma mexeu fora da boca; ver grade_bocas_inteiras.png e gerar de novo a ruim (--so X)')
    # grade de conferência: zoom na boca de cada forma
    if info:
        x0 = min(b['box'][0] for b in info.values()) - 30; y0 = min(b['box'][1] for b in info.values()) - 30
        x1 = max(b['box'][2] for b in info.values()) + 30; y1 = max(b['box'][3] for b in info.values()) + 30
        tiles = []
        for V in [None] + list(info):
            im = Image.open(MASCOTE / 'base.png').convert('RGB') if V is None else aplicar_boca(Image.open(MASCOTE / 'base.png').convert('RGB'), V, 1.0, 0, 0, (0, 0))
            tiles.append(im.crop((x0, y0, x1, y1)).resize(((x1 - x0) * 2, (y1 - y0) * 2), Image.NEAREST))
        W = Image.new('RGB', (sum(t.width for t in tiles), tiles[0].height + 30), 'white')
        dr = ImageDraw.Draw(W); xx = 0
        for V, t in zip(['base'] + list(info), tiles):
            W.paste(t, (xx, 30)); dr.text((xx + 6, 6), V, fill='black'); xx += t.width
        W.save(MASCOTE / 'grade_bocas.png'); print('grade:', MASCOTE / 'grade_bocas.png')


def aplicar_boca(P, V, S, OX, OY, origem):
    """Cola a boca V na imagem P (2048 do gesto ou a própria base), com a cabeça em escala S na posição OX,OY.
    origem = canto (x,y) da cabeça recortada dentro da base."""
    m = np.load(BOC / f'{V}_mask.npy')
    v = np.array(Image.open(BOC / f'{V}_alinhada.png').convert('RGB'))
    ys, xs = np.where(m)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    patch = Image.fromarray(v[y0:y1, x0:x1].astype(np.uint8))
    mk = Image.fromarray((m[y0:y1, x0:x1] * 255).astype(np.uint8))
    w, h = max(1, round((x1 - x0) * S)), max(1, round((y1 - y0) * S))
    px, py = int(OX + (x0 - origem[0]) * S), int(OY + (y0 - origem[1]) * S)
    o = P.copy(); o.paste(patch.resize((w, h), resample()), (px, py), mk.resize((w, h), resample()))
    return o


# ---------------------------------------------------------------- 4. poses finais
def cmd_montar(a):
    c = cfg(); cor = tuple(c['fundo'])
    _, _, hb = cabeca()
    POSES.mkdir(parents=True, exist_ok=True)
    for f in POSES.glob('*.png'): f.unlink()
    bocas = [V for V in BOCAS if (BOC / f'{V}_mask.npy').exists()]
    falta = [V for V in BOCAS if V not in bocas]
    if falta:
        print('AVISO: faltam bocas', falta, '-> essas formas usam a boca de repouso')
    usadas = []
    for i, g in sorted(c.get('geo', {}).items(), key=lambda x: int(x[0])):
        if i in (c.get('descartadas') or []): continue
        P = Image.open(GEST / f'p{i}.png').convert('RGB')
        variantes = {'': P}
        for V in BOCAS:
            variantes['_' + V] = aplicar_boca(P, V, g['s'], g['X'], g['Y'], (hb[0], hb[1])) if V in bocas else P
        for suf, im in variantes.items():
            im = im.resize((1080, 1080), Image.LANCZOS)
            arr = fundo_exato(np.array(im), cor)
            Image.fromarray(alpha_borda(arr, cor)).save(POSES / f'p{i}{suf}.png')
        if c.get('expr_edit'):
            # 13/11: expressão = quadro editado da pose 1 (só a área que mudou). Na pose 1 encaixa perfeito (mesma imagem).
            # Nas outras poses só o PISCAR (0,13 s, ninguém vê emenda); feliz/sério/surpresa trocam pra pose 1 (montar.py).
            g1 = c['geo']['1']
            for X in c['expr_edit']:
                if i != '1' and X != 'piscar': continue
                Q = Image.open(EXP / f'{X}_quadro.png').convert('RGB')
                mk = Image.fromarray((np.load(EXP / f'{X}_quadro_mask.npy') * 255).astype(np.uint8))
                if i != '1':
                    k = g['s'] / g1['s']; dx = round(g['X'] - g1['X'] * k); dy = round(g['Y'] - g1['Y'] * k)
                    def mover(im, modo, fundo):
                        im = im.resize((round(2048 * k), round(2048 * k)), modo)
                        T = Image.new(im.mode, (2048, 2048), fundo); T.paste(im, (dx, dy)); return T
                    Q = mover(Q, resample(), cor); mk = mover(mk, Image.NEAREST, 0)
                Q = Q.convert('RGBA'); Q.putalpha(mk)
                Q.resize((1080, 1080), Image.NEAREST).save(POSES / f'p{i}_x{X}.png')
            usadas.append(i)
            continue
        exps = [X for X in EXPRESSOES if (EXP / f'{X}_mask.npy').exists()]
        for X in exps:
            camada = aplicar_olhos(P, X, g['s'], g['X'], g['Y'], (hb[0], hb[1]), rgba=True).resize((1080, 1080), Image.LANCZOS)
            camada.save(POSES / f'p{i}_x{X}.png')
        usadas.append(i)
    c['poses_prontas'] = [int(i) for i in usadas]; salvar_cfg(c)
    grade([POSES / f'p{i}.png' for i in usadas], MASCOTE / 'grade_final.png',
          [f'p{i} {c["poses"].get(i, "")}' for i in usadas])
    # zoom das bocas aplicadas no 1º gesto
    if usadas:
        i = usadas[0]
        tiles = [Image.open(POSES / f'p{i}{s}.png') for s in ['', '_M', '_U', '_E', '_C', '_O', '_A'] if (POSES / f'p{i}{s}.png').exists()]
        g = c['geo'][i]; bx = [b['box'] for b in c.get('bocas', {}).values()] or [[400, 600, 600, 700]]
        k = 1080 / 2048
        X0 = int((g['X'] + (min(b[0] for b in bx) - hb[0] - 40) * g['s']) * k)
        Y0 = int((g['Y'] + (min(b[1] for b in bx) - hb[1] - 40) * g['s']) * k)
        X1 = int((g['X'] + (max(b[2] for b in bx) - hb[0] + 40) * g['s']) * k)
        Y1 = int((g['Y'] + (max(b[3] for b in bx) - hb[1] + 40) * g['s']) * k)
        W = Image.new('RGB', ((X1 - X0) * 3 * len(tiles), (Y1 - Y0) * 3), cor)
        for n, t in enumerate(tiles):
            cr = t.crop((X0, Y0, X1, Y1)).resize(((X1 - X0) * 3, (Y1 - Y0) * 3), Image.NEAREST)
            W.paste(cr, (n * (X1 - X0) * 3, 0), cr)
        W.save(MASCOTE / 'grade_bocas_aplicadas.png'); print('grade:', MASCOTE / 'grade_bocas_aplicadas.png')
    print('ok', len(usadas), 'poses em mascote/poses/')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest='cmd', required=True)
    b = sp.add_parser('base'); b.add_argument('--de'); b.add_argument('--descricao'); b.add_argument('--estilo'); b.add_argument('--n', type=int, default=2)
    u = sp.add_parser('usar-base'); u.add_argument('arquivo')
    g = sp.add_parser('gestos'); g.add_argument('--so'); g.add_argument('--so-colar', action='store_true')
    g.add_argument('--corpo', help='roupa/corpo em inglês, ex.: "wearing a plain dark green hoodie"'); g.add_argument('--ref-corpo', type=int, default=1)
    bo = sp.add_parser('bocas'); bo.add_argument('--so'); bo.add_argument('--so-recortar', action='store_true')
    ex = sp.add_parser('expressoes'); ex.add_argument('--so'); ex.add_argument('--so-recortar', action='store_true')
    sp.add_parser('montar')
    x = ap.parse_args()
    if x.cmd == 'base': cmd_base(x)
    elif x.cmd == 'usar-base': cmd_usar_base(x)
    elif x.cmd == 'gestos': cmd_gestos(x)
    elif x.cmd == 'bocas':
        if x.so_recortar: recortes_boca()
        else: cmd_bocas(x)
    elif x.cmd == 'expressoes':
        if x.so_recortar: recortes_olhos()
        else: cmd_expressoes(x)
    elif x.cmd == 'montar': cmd_montar(x)
