"""Avatarzinho a partir de UMA grade de 8 poses + edições DA PRÓPRIA GRADE (testado 13/11 com o ChatGPT / gpt-image-2).

Por que assim: colar boca/olho de um desenho em OUTRO desenho sempre deixa emenda. Quando o ChatGPT edita a mesma
grade ("mude só a boca de todos"), os 8 bonecos ganham a boca nova no mesmo lugar (só ~4% da imagem muda). Aqui cada
edição é alinhada célula por célula com a grade base e só a região que mudou (boca, ou olhos) entra no boneco.

Uso:
  python avatarzinho/scripts/grade_gpt.py montar <grade_base> [--boca M=arq U=arq E=arq C=arq O=arq A=arq] [--exp piscar=arq feliz=arq ...]
  (ou: python avatarzinho/scripts/grade_gpt.py montar --pasta <pasta com base.png, boca_X.png, x_NOME.png>)
Saída: mascote/poses/p{i}.png, p{i}_{boca}.png, p{i}_x{expressao}.png  (o mesmo formato que o montar.py usa)
"""
import argparse, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'comum'))  # comum.py, vozlocal.py
import numpy as np
from PIL import Image
from scipy import ndimage
import mascote as M

BOCAS = ['M', 'U', 'E', 'C', 'O', 'A']
EXPS = ['piscar', 'piscadela', 'feliz', 'serio', 'surpresa']
NOMES = ['explica', 'joinha', 'cruza', 'aponta', 'ombros', 'peito', 'susto', 'ok']


def _bg(a):
    borda = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    return np.median(borda, axis=0)


def _celulas(a, n=8):
    """Caixas das 8 figuras (ordem: linha de cima da esquerda pra direita, depois a de baixo)."""
    m = np.abs(a.astype(int) - _bg(a)).sum(axis=2) > 45
    m = ndimage.binary_closing(m, iterations=4)
    lab, k = ndimage.label(m)
    sz = ndimage.sum(m, lab, range(1, k + 1))
    comps = sorted(range(1, k + 1), key=lambda j: -sz[j - 1])[:n]
    boxes = []
    for j in comps:
        ys, xs = np.where(lab == j)
        boxes.append([xs.min(), ys.min(), xs.max() + 1, ys.max() + 1])
    if len(boxes) < n:
        sys.exit(f'achei só {len(boxes)} figuras na grade (precisa de {n}): gere a grade de novo, sem bonecos encostando')
    h = a.shape[0]
    boxes.sort(key=lambda b: (int((b[1] + b[3]) / 2 > h / 2), b[0]))
    return boxes


def _cabeca(cel, bg):
    """Caixa da cabeça dentro da célula: do topo até onde o corpo alarga (capuz/ombros)."""
    nb = np.abs(cel.astype(int) - bg).sum(axis=2) > 45
    larg = nb.sum(axis=1); ys = np.where(larg > 0)[0]; y0 = ys[0]; h = len(larg)
    topo = larg[y0:y0 + int(h * 0.3)]
    cab = np.percentile(topo[topo > 0], 70)
    y1 = next((y for y in range(y0 + int(h * 0.2), h) if larg[y] > cab * 1.45), y0 + int(h * 0.45))
    cols = np.where(nb[y0:y1].any(axis=0))[0]
    meio = int(np.median(np.where(nb[y0 + 5:y0 + 40].any(axis=0))[0]))
    w = int((y1 - y0) * 0.95)
    return max(0, meio - w // 2), y0, min(cel.shape[1], meio + w // 2), y1


def _alinhar(base, ed, box, excluir, busca=14):
    """Melhor deslocamento (dx, dy) de ed sobre base na caixa box, ignorando a zona 'excluir' (o que muda)."""
    x0, y0, x1, y1 = box
    B = base[y0:y1, x0:x1].astype(float).mean(axis=2)
    ok = np.ones(B.shape, bool); ex0, ey0, ex1, ey1 = excluir
    ok[max(0, ey0 - y0):max(0, ey1 - y0), max(0, ex0 - x0):max(0, ex1 - x0)] = False
    best = (1e18, 0, 0)
    E = ed.astype(float).mean(axis=2)
    for dy in range(-busca, busca + 1):
        for dx in range(-busca, busca + 1):
            ys0, xs0 = y0 + dy, x0 + dx
            if ys0 < 0 or xs0 < 0 or ys0 + B.shape[0] > E.shape[0] or xs0 + B.shape[1] > E.shape[1]: continue
            d = np.abs(E[ys0:ys0 + B.shape[0], xs0:xs0 + B.shape[1]] - B)[ok].mean()
            if d < best[0]: best = (d, dx, dy)
    return best[1], best[2], best[0]


def _remendo(base, ed, cab, zona_rel, bg):
    """Leva pra base só o que mudou dentro da zona (frações da caixa da cabeça). Devolve (imagem, máscara 0..1)."""
    x0, y0, x1, y1 = cab; H, W = y1 - y0, x1 - x0
    zx0, zy0, zx1, zy1 = (x0 + int(W * zona_rel[0]), y0 + int(H * zona_rel[1]), x0 + int(W * zona_rel[2]), y0 + int(H * zona_rel[3]))
    dx, dy, err = _alinhar(base, ed, (max(0, x0 - 4), max(0, y0 - 4), min(base.shape[1], x1 + 4), min(base.shape[0], y1 + int(H * 0.3))),
                           (zx0, zy0, zx1, zy1))
    E = np.zeros_like(base)
    sh = ed[max(0, dy):, max(0, dx):]
    E[max(0, -dy):max(0, -dy) + sh.shape[0], max(0, -dx):max(0, -dx) + sh.shape[1]] = sh[:base.shape[0] - max(0, -dy), :base.shape[1] - max(0, -dx)]
    d = np.abs(E.astype(int) - base.astype(int)).sum(axis=2) > 70
    z = np.zeros_like(d); z[zy0:zy1, zx0:zx1] = True
    d &= z
    d = ndimage.binary_opening(d, iterations=1)
    lab, n = ndimage.label(ndimage.binary_dilation(d, iterations=4))
    if n:
        sz = ndimage.sum(d, lab, range(1, n + 1)); d &= np.isin(lab, [k + 1 for k, v in enumerate(sz) if v > sz.max() * 0.12])
    m = ndimage.binary_fill_holes(ndimage.binary_closing(ndimage.binary_dilation(d, iterations=5), iterations=6)) & z
    mf = np.clip(ndimage.gaussian_filter(m.astype(float), 1.5) * 1.3, 0, 1) * ndimage.binary_dilation(m, iterations=2)
    out = (base * (1 - mf[..., None]) + E * mf[..., None]).astype(np.uint8)
    return out, mf, err


def _pra_2048(cel, bg):
    """Célula -> quadro 2048x2048: topo do cabelo em y=88, corte do corpo na borda de baixo, centro do cabelo no meio."""
    nb = np.abs(cel.astype(int) - bg).sum(axis=2) > 45
    topo = int(np.where(nb.any(axis=1))[0][0])
    cx = int(np.median(np.where(nb[topo + 5:topo + 40].any(axis=0))[0]))
    k = (2048 - 88) / (cel.shape[0] - topo)
    return topo, cx, k


def _aplica(arr, topo, cx, k, cor, modo):
    im = Image.fromarray(arr[topo:]).resize((max(1, int(arr.shape[1] * k)), 2048 - 88), modo)
    T = Image.new(im.mode, (2048, 2048), cor if im.mode == 'RGB' else 0)
    T.paste(im, (int(round(1024 - cx * k)), 88)); return T


def montar(base_arq, bocas, exps):
    c = M.cfg()
    a = np.array(Image.open(base_arq).convert('RGB'))
    bg = _bg(a); cor = tuple(int(v) for v in bg)
    c['fundo'] = list(cor); c['pixel'] = True
    boxes = _celulas(a)
    eds = {}
    for nome, arq in list(bocas.items()) + [('x' + n, f) for n, f in exps.items()]:
        e = Image.open(arq).convert('RGB')
        if e.size != (a.shape[1], a.shape[0]): e = e.resize((a.shape[1], a.shape[0]), Image.LANCZOS)
        eds[nome] = np.array(e)
    M.POSES.mkdir(parents=True, exist_ok=True)
    for f in M.POSES.glob('*.png'): f.unlink()
    k1080 = 1080 / 2048
    relat = []
    for i, (x0, y0, x1, y1) in enumerate(boxes, 1):
        mg = 12
        X0, Y0, X1, Y1 = max(0, x0 - mg), max(0, y0 - mg), min(a.shape[1], x1 + mg), min(a.shape[0], y1 + 2)
        cel = a[Y0:Y1, X0:X1]
        cab = _cabeca(cel, bg)
        topo, cx, k = _pra_2048(cel, bg)
        def salva(arr, nome, rgba_mask=None):
            T = _aplica(arr, topo, cx, k, cor, Image.NEAREST)
            if rgba_mask is not None:
                Mk = _aplica((rgba_mask * 255).astype(np.uint8), topo, cx, k, cor, Image.NEAREST)
                T = T.convert('RGBA'); T.putalpha(Mk)
                T.resize((1080, 1080), Image.NEAREST).save(M.POSES / f'p{i}{nome}.png'); return
            arr2 = M.fundo_exato(np.array(T), cor)
            Image.fromarray(M.alpha_borda(np.array(Image.fromarray(arr2).resize((1080, 1080), Image.NEAREST)), cor)).save(M.POSES / f'p{i}{nome}.png')
        salva(cel, '')
        for V in BOCAS:
            if V in eds:
                ec = eds[V][Y0:Y1, X0:X1]
                out, mf, err = _remendo(cel, ec, cab, (0.18, 0.60, 0.82, 1.08), bg)
                salva(out, '_' + V); relat.append(f'p{i} boca {V}: erro alinh {err:.1f} área {int(mf.sum())}')
            else:
                salva(cel, '_' + V)
        for X in EXPS:
            if 'x' + X in eds:
                ec = eds['x' + X][Y0:Y1, X0:X1]
                zona = (0.10, 0.18, 0.90, 1.08) if X == 'surpresa' else (0.10, 0.18, 0.90, 0.62)
                out, mf, err = _remendo(cel, ec, cab, zona, bg)
                salva(out, f'_x{X}', rgba_mask=mf); relat.append(f'p{i} {X}: erro alinh {err:.1f} área {int(mf.sum())}')
    c['poses_prontas'] = list(range(1, len(boxes) + 1))
    c['poses'] = {str(i): NOMES[i - 1] for i in range(1, len(boxes) + 1)}
    c['geo'] = {}; c.pop('expr_edit', None)
    M.salvar_cfg(c)
    M.grade([M.POSES / f'p{i}.png' for i in range(1, len(boxes) + 1)], M.MASCOTE / 'grade_final.png',
            [f'p{i} {NOMES[i - 1]}' for i in range(1, len(boxes) + 1)])
    # conferência: rosto da pose 1 com cada boca e expressão
    tiles, leg = [], []
    for suf in [''] + ['_' + V for V in BOCAS] + [f'_x{X}' for X in EXPS]:
        f = M.POSES / f'p1{suf}.png'
        if not f.exists(): continue
        im = Image.open(f).convert('RGBA')
        if suf.startswith('_x'):
            fundo = Image.open(M.POSES / 'p1.png').convert('RGBA'); fundo.alpha_composite(im); im = fundo
        tiles.append(im.crop((290, 30, 790, 530))); leg.append(suf.strip('_') or 'base')
    M.grade_imgs(tiles, M.MASCOTE / 'grade_rostos.png', leg, lado=300)
    print('\n'.join(relat))
    print('PRONTO:', M.MASCOTE / 'grade_final.png', M.MASCOTE / 'grade_rostos.png')


GRADE_EDIT = ("Edit this exact grid image (the 8 poses). Keep EVERYTHING identical, pixel for pixel: same 8 figures, same poses, "
              "same hands, same positions, same sizes, same colors, same outlines, same background. Change ONLY ")
PEDIDOS = [
    ('boca_C', "the mouth of every figure: open mid-speech like saying 'A', dark inside, upper teeth visible, a bit of tongue, friendly, not a scream."),
    ('boca_O', "the mouth of every figure: open in a clearly round 'O' shape, dark inside."),
    ('boca_E', "the mouth of every figure: open in a wide talking smile like saying 'E', upper and lower teeth clearly visible."),
    ('boca_A', "the mouth of every figure: wide open in an excited, expressive 'AH!', dark inside, upper teeth and tongue visible, big but friendly, not a scream."),
    ('boca_U', "the mouth of every figure: slightly open in a relaxed talking position, small but clearly visible dark opening, a hint of upper teeth."),
    ('boca_M', "the mouth of every figure: lips pressed firmly closed like saying 'M', lips clearly drawn."),
    ('x_piscar', "the eyes of every figure: both eyes CLOSED in a natural blink (curved lines), eyebrows relaxed. The mouth stays exactly as it is."),
    ('x_feliz', "the eyes of every figure: happy smiling eyes, cheeks slightly raised, eyes slightly squinted with joy. The mouth stays exactly as it is."),
    ('x_surpresa', "the face of every figure: a friendly, pleasant surprise: both eyebrows raised and the mouth open in a round 'oh!' shape, dark inside. The eyes keep the same size (NOT wide open)."),
    ('x_piscadela', "the eyes of every figure: a playful WINK, only the left eye of each figure closed (curved line), the other eye stays open exactly as it is. The mouth stays exactly as it is."),
    ('x_serio', "the eyebrows and eyes of every figure: focused and confident, eyebrows slightly lowered toward the center, eyes slightly narrowed, calm. The mouth stays exactly as it is."),
]
ESSENCIAIS = 7   # C, O, E, A + piscar, feliz, surpresa: o mínimo que já fala e pisca bem


def prompts(cabelo, roupa='plain black hoodie'):
    p1 = ("Generate ONE square image. Two images are attached: the FIRST is a photo of the person; the SECOND is ONLY a template for "
          "style and proportions (copy its 16-bit pixel art technique: big visible square pixels, thick dark outline, flat shading, "
          "limited palette; the BIG head and compact rounded body proportions and the framing), NOT its fox face, animal or colors. "
          "Draw the person of the photo as a pixel art mascot in ONE half-body pose: both hands open in front of the chest, explaining. "
          f"Keep the face recognizable: same face shape, {cabelo}, skin tone. Facing the camera, mouth gently closed. Head near the "
          "top, body cut by the bottom edge of the image, centered with empty background on both sides, hands never touching the "
          f"border. Clothes: {roupa}. Plain flat background exactly #F3EDDF, no text.")
    p2 = ("Now generate ONE wide image (16:9, landscape): a character sheet of this exact same character, 8 half-body poses in a grid "
          "of 4 columns and 2 rows, all the same size, evenly spaced with plenty of empty space between them, nothing touching the "
          "neighbors. In every pose the head must be IDENTICAL to the first image (same face, hair, beard, same size), facing the "
          "camera, mouth gently closed. Same body proportions, same clothes, same pixel art style (big visible square pixels) as the "
          "first image. Each figure: head at the top of its cell, body cut at the bottom edge of its cell. Poses in order (left to "
          "right, top row first): 1 both hands open in front of the chest explaining; 2 thumbs up at chest height; 3 arms crossed, "
          "confident; 4 one hand raised beside the head with the index finger pointing up; 5 shrugging with both palms up; 6 one "
          "hand on the chest; 7 both hands open at shoulder height, palms forward, surprised; 8 OK sign with one hand at chest "
          "height. Plain flat background exactly #F3EDDF everywhere, no grid lines, no borders, no numbers, no text.")
    return [('pose1', p1), ('grade', p2)] + [(n, GRADE_EDIT + t) for n, t in PEDIDOS]


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); sp = ap.add_subparsers(dest='cmd', required=True)
    pr = sp.add_parser('prompts'); pr.add_argument('--cabelo', default='same hair as the photo'); pr.add_argument('--roupa', default='plain black hoodie')
    m = sp.add_parser('montar'); m.add_argument('base', nargs='?'); m.add_argument('--pasta')
    m.add_argument('--boca', nargs='*', default=[]); m.add_argument('--exp', nargs='*', default=[])
    x = ap.parse_args()
    if x.cmd == 'prompts':
        txt = ('COLE NO CHATGPT, NUMA CONVERSA SÓ, UM DE CADA VEZ. Prompt 1: anexe a FOTO e depois a estilo-pixel.png. '
               'A partir do prompt 3 o ChatGPT EDITA a grade (prompt 2): baixe cada imagem. Os 7 primeiros depois da grade já bastam '
               '(fala, pisca, sorri); os outros deixam mais caprichado.\n\n')
        txt += '\n\n'.join(f'===== PROMPT {k} ({n}) =====\n{t}' for k, (n, t) in enumerate(prompts(x.cabelo, x.roupa), 1)) + '\n'
        M.MASCOTE.mkdir(parents=True, exist_ok=True); (M.MASCOTE / 'PROMPTS-CHATGPT.txt').write_text(txt, encoding='utf-8')
        print(txt); sys.exit(0)
    if x.pasta and not (Path(x.pasta) / 'base.png').exists():
        # pasta com as imagens do jeito que o usuário baixou: quadrada = pose 1 (só referência, ignora);
        # largas em ordem de download = grade, depois as edições na ordem dos prompts
        arqs = [f for f in Path(x.pasta).iterdir() if f.suffix.lower() in ('.png', '.jpg', '.jpeg', '.webp')]
        largas = sorted([f for f in arqs if Image.open(f).width > Image.open(f).height * 1.3], key=lambda f: f.stat().st_mtime)
        if not largas: sys.exit('não achei a grade (imagem larga) na pasta')
        base = largas[0]; bocas, exps = {}, {}
        for f, (n, _) in zip(largas[1:], PEDIDOS):
            (bocas if n.startswith('boca_') else exps)[n.split('_', 1)[1]] = f
            print(f'{f.name} -> {n}')
        montar(base, bocas, exps); sys.exit(0)
    if x.pasta:
        P = Path(x.pasta)
        base = P / 'base.png'
        bocas = {V: P / f'boca_{V}.png' for V in BOCAS if (P / f'boca_{V}.png').exists()}
        exps = {X: P / f'x_{X}.png' for X in EXPS if (P / f'x_{X}.png').exists()}
    else:
        base = x.base
        bocas = dict(s.split('=', 1) for s in x.boca); exps = dict(s.split('=', 1) for s in x.exp)
    montar(base, bocas, exps)
