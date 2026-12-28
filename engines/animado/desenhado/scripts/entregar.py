"""Copia o vídeo pronto do reel para ~/Documents/Mascote/prontos/<nome>.mp4 e abre a pasta.

  PY scripts/entregar.py <pasta do reel>
"""
import os, shutil, subprocess, sys
from pathlib import Path

RAIZ = Path(os.environ.get('MASCOTE_PASTA') or os.path.expanduser('~/Documents/Mascote'))
R = Path(sys.argv[1]).expanduser().resolve()
src = R / 'renders' / 'final.mp4'
if not src.exists():
    sys.exit(f'Não achei {src}. Rode o export antes (MODO.md, passo 7).')
dst = RAIZ / 'prontos' / f'{R.name}.mp4'
dst.parent.mkdir(parents=True, exist_ok=True)
shutil.copy(src, dst)
print(f'pronto: {dst}')
if sys.platform == 'darwin':
    subprocess.run(['open', '-R', str(dst)])
elif os.name == 'nt':
    subprocess.run(['explorer', '/select,', str(dst)])
