"""Guarda o logo da marca/empresa do usuário para usar nos reels (figurinha de papel).

  PY scripts/marca.py <imagem> [--nome logo]

Lê um PNG/JPG/WEBP (logo, print), tira o fundo branco/liso que encosta nas bordas (o branco de dentro do logo fica),
corta as sobras e grava ~/Documents/Mascote/marca/<nome>.png (padrão logo.png). SVG é só copiado.
Na cena: logo('arquivo:~/Documents/Mascote/marca/logo.png', x, y, 240)
"""
import argparse, os, shutil, sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

RAIZ = Path(os.environ.get('MASCOTE_PASTA') or os.path.expanduser('~/Documents/Mascote'))

ap = argparse.ArgumentParser()
ap.add_argument('imagem')
ap.add_argument('--nome', default='logo')
ap.add_argument('--tolerancia', type=int, default=28, help='quanto a cor pode variar do fundo (0-255)')
a = ap.parse_args()
src = Path(a.imagem).expanduser()
if not src.exists():
    sys.exit(f'Não achei {src}.')
D = RAIZ / 'marca'; D.mkdir(parents=True, exist_ok=True)
if src.suffix.lower() == '.svg':
    shutil.copy2(src, D / f'{a.nome}.svg'); print(f'ok: {D / (a.nome + ".svg")}'); sys.exit(0)

im = Image.open(src).convert('RGBA')
if max(im.size) > 1200:
    im.thumbnail((1200, 1200), Image.LANCZOS)
px = np.array(im)
h, w = px.shape[:2]
ja_tem_alpha = (px[:, :, 3] < 250).mean() > 0.02
if not ja_tem_alpha:
    # cor do fundo = a mais comum nas bordas; apaga só o que liga com a borda (flood fill), com borda suave
    borda = np.concatenate([px[0, :, :3], px[-1, :, :3], px[:, 0, :3], px[:, -1, :3]])
    vals, cont = np.unique(borda, axis=0, return_counts=True)
    fundo = vals[cont.argmax()].astype(int)
    dist = np.abs(px[:, :, :3].astype(int) - fundo).max(axis=2)
    perto = dist <= a.tolerancia
    fora = np.zeros((h, w), bool); q = deque()
    for y in range(h):
        for x in (0, w - 1):
            if perto[y, x] and not fora[y, x]: fora[y, x] = True; q.append((y, x))
    for x in range(w):
        for y in (0, h - 1):
            if perto[y, x] and not fora[y, x]: fora[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < h and 0 <= xx < w and perto[yy, xx] and not fora[yy, xx]:
                fora[yy, xx] = True; q.append((yy, xx))
    alpha = px[:, :, 3].astype(float)
    alpha[fora] = 0
    # transição suave na beirada (anti-serrilhado): pixels de fora quase do fundo ficam meio transparentes
    meio = (~fora) & (dist <= a.tolerancia * 2)
    alpha[meio] *= np.clip((dist[meio] - a.tolerancia) / max(1, a.tolerancia), 0.35, 1)
    px[:, :, 3] = alpha.astype(np.uint8)
    im = Image.fromarray(px)
bb = im.split()[-1].point(lambda v: 255 if v > 10 else 0).getbbox()
if bb:
    im = im.crop(bb)
out = D / f'{a.nome}.png'
im.save(out, optimize=True)
print(f'ok: {out} ({im.width}x{im.height}). Na cena: logo(\'arquivo:~/Documents/Mascote/marca/{a.nome}.png\', x, y, 240)')
