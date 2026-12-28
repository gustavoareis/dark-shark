"""Leva o AVATARZINHO (o personagem de IA do modo avatarzinho) para dentro de um reel desenhado.

  PY scripts/avatarzinho.py <pasta do reel> [--mascote PASTA] [--poses 1,2,4] [--altura 864]

Lê   <mascote>/poses/p{i}.png (boca fechada), p{i}_{A,C,E,M,O,U}.png (bocas) e p{i}_x{feliz,serio,surpresa,piscar}.png
     (padrão da pasta: $MASCOTE_DIR, senão <MASCOTE_PASTA ou ~/Documents/Mascote>/mascote)
Grava <reel>/assets/avz_*.png  (corpo recortado + só o pedacinho da boca/olhos de cada variação: fica leve)
      <reel>/src/avatarzinho-dados.js  (const AVZ: onde cada pedaço entra, nomes das poses)
      <reel>/src/avatar.js  (cópia de herois/avatarzinho.js, se ainda não for ela)
e põe os dois no "scenes" do piece.json. O build embute os PNGs no index.html (render e storyboard enxergam).
Rode de novo se o mascote mudar. Sem o mascote: sai com erro e não mexe em nada.
"""
import argparse, json, os, shutil, sys
from pathlib import Path

import numpy as np
from PIL import Image

MODO = Path(__file__).resolve().parent.parent
RAIZ = Path(os.environ.get('MASCOTE_PASTA') or os.path.expanduser('~/Documents/Mascote'))
BOCAS = ['A', 'C', 'E', 'M', 'O', 'U']
EXPRS = ['feliz', 'serio', 'surpresa', 'piscar']
PASSO = 5   # caixas em múltiplos de 5 px: com a escala 0,8 os pedaços caem em pixel inteiro


def pasta_mascote(arg=None):
    for p in [arg, os.environ.get('MASCOTE_DIR'), RAIZ / 'mascote']:
        if p and (Path(p).expanduser() / 'poses').is_dir():
            return Path(p).expanduser().resolve()
    return None


def caixa(x0, y0, x1, y1, W, H, folga=0):
    x0 = max(0, (x0 - folga) // PASSO * PASSO); y0 = max(0, (y0 - folga) // PASSO * PASSO)
    x1 = min(W, -(-(x1 + folga) // PASSO) * PASSO); y1 = min(H, -(-(y1 + folga) // PASSO) * PASSO)
    return [int(x0), int(y0), int(x1), int(y1)]


def salvar(im, box, f, destino):
    c = im.crop(box)
    w, h = max(1, round(c.width * f)), max(1, round(c.height * f))
    if f != 1:
        c = c.resize((w, h), Image.LANCZOS)
    c.save(destino, optimize=True)
    return [box[0], box[1], box[2] - box[0], box[3] - box[1]]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('reel')
    ap.add_argument('--mascote')
    ap.add_argument('--poses', help='só estas poses (ex.: 1,2,4,7). Padrão: todas as prontas')
    ap.add_argument('--altura', type=int, default=864, help='altura do quadro da pose no reel (px; 1080 = original)')
    a = ap.parse_args()
    R = Path(a.reel).expanduser().resolve()
    if not (R / 'piece.json').exists():
        sys.exit(f'Não achei {R / "piece.json"}.')
    M = pasta_mascote(a.mascote)
    if not M:
        sys.exit('Sem avatarzinho: não achei <mascote>/poses/ (crie com o modo avatarzinho: scripts/mascote.py).')
    P = M / 'poses'
    cfg = {}
    if (M / 'mascote.json').exists():
        try: cfg = json.loads((M / 'mascote.json').read_text(encoding='utf-8'))
        except Exception: cfg = {}
    nums = sorted({int(p.stem[1:]) for p in P.glob('p*.png') if p.stem[1:].isdigit()})
    if a.poses:
        quer = [int(x) for x in a.poses.split(',') if x.strip()]
        nums = [n for n in nums if n in quer]
    if not nums:
        sys.exit(f'Nenhuma pose p<N>.png em {P}.')

    A = R / 'assets'; A.mkdir(exist_ok=True)
    for velho in A.glob('avz_*.png'):
        velho.unlink()
    poses, tam, total = {}, None, 0
    olhos, boca_baixo = [], []
    for n in nums:
        base = Image.open(P / f'p{n}.png').convert('RGBA')
        W, H = base.size
        if tam is None:
            tam = W; f = min(1.0, a.altura / H)
        ba = np.array(base).astype(np.int16)
        bb = Image.fromarray((ba[:, :, 3] > 8).astype(np.uint8) * 255).getbbox()
        if not bb:
            print(f'  pose {n}: imagem vazia, pulei'); continue
        d = {'corpo': salvar(base, caixa(*bb, W, H), f, A / f'avz_p{n}.png'), 'bocas': {}, 'expr': {}}
        # pose de apontar: para que lado da imagem o braço aponta (1 = direita, -1 = esquerda). mascote.json
        # "aponta_lado": {"4": "direita"} manda; senão, poses com nome "aponta" são medidas pelo braço mais esticado
        lados = cfg.get('aponta_lado') or {}
        nome = str((cfg.get('poses') or {}).get(str(n), ''))
        if str(n) in lados:
            d['aponta'] = 1 if str(lados[str(n)]).lower().startswith(('d', 'r')) else -1
        elif 'aponta' in nome.lower():
            d['aponta'] = 1 if (bb[2] - W / 2) >= (W / 2 - bb[0]) else -1
        for X in BOCAS:
            src = P / f'p{n}_{X}.png'
            if not src.exists():
                continue
            im = Image.open(src).convert('RGBA')
            dif = np.abs(np.array(im).astype(np.int16) - ba).max(axis=2) > 8
            ys, xs = np.where(dif)
            if not len(xs):
                continue
            bx = caixa(xs.min(), ys.min(), xs.max() + 1, ys.max() + 1, W, H, folga=6)
            d['bocas'][X] = salvar(im, bx, f, A / f'avz_p{n}_{X}.png')
            boca_baixo.append(ys.max())
        if 'A' not in d['bocas'] and 'C' in d['bocas']:
            d['bocas']['A'] = d['bocas']['C']; shutil.copy2(A / f'avz_p{n}_C.png', A / f'avz_p{n}_A.png')
        for X in EXPRS:
            src = P / f'p{n}_x{X}.png'
            if not src.exists():
                continue
            im = Image.open(src).convert('RGBA')
            eb = Image.fromarray((np.array(im)[:, :, 3] > 8).astype(np.uint8) * 255).getbbox()
            if not eb:
                continue
            d['expr'][X] = salvar(im, caixa(*eb, W, H), f, A / f'avz_p{n}_x{X}.png')
            if X == 'serio':
                olhos.append((eb[1] + eb[3]) / 2)
        poses[n] = d
    for p in A.glob('avz_*.png'):
        total += p.stat().st_size
    # onde ficam a cabeça e o "ombro" (a âncora x, y do avatar): olhos pela expressão "sério", queixo pela boca
    cab_y = float(np.median(olhos)) if olhos else tam * 0.23
    queixo = float(np.median(boca_baixo)) if boca_baixo else tam * 0.43
    nomes = {int(k): v for k, v in (cfg.get('poses') or {}).items() if str(k).isdigit()}
    dados = {'nome': cfg.get('nome', ''), 'f': round(f, 5), 'tam': tam, 'cx': tam / 2, 'cabeca': round(cab_y, 1),
             'ombro': round(queixo, 1), 'nomes': {str(n): nomes.get(n, '') for n in poses}, 'poses': {str(n): v for n, v in poses.items()}}
    S = R / 'src'; S.mkdir(exist_ok=True)
    (S / 'avatarzinho-dados.js').write_text(
        '// gerado por scripts/avatarzinho.py: o avatarzinho do usuário (pedaços em assets/avz_*.png). Não edite à mão.\n'
        f'const AVZ = {json.dumps(dados, ensure_ascii=False)};\n', encoding='utf-8')
    heroi = MODO / 'herois' / 'avatarzinho.js'
    av = S / 'avatar.js'
    if av.exists() and 'avatarzinho' not in av.read_text(encoding='utf-8')[:300]:
        shutil.copy2(av, S / 'avatar-boneco.js.txt')   # o boneco antigo fica guardado (fora do build)
    shutil.copy2(heroi, av)   # sempre a versão atual do herói
    pj = json.loads((R / 'piece.json').read_text(encoding='utf-8'))
    sc = [s for s in pj.get('scenes', ['src/scenes.js']) if s not in ('src/avatarzinho-dados.js', 'src/avatar.js')]
    pj['scenes'] = ['src/avatarzinho-dados.js', 'src/avatar.js'] + sc
    (R / 'piece.json').write_text(json.dumps(pj, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'ok: avatarzinho de {M} -> {len(poses)} poses ({", ".join(f"{n} {nomes.get(n, "")}".strip() for n in poses)}), '
          f'{len(list(A.glob("avz_*.png")))} arquivos, {total / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
