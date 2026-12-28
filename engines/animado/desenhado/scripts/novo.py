"""Cria a pasta de um reel desenhado a partir do molde.

  PY scripts/novo.py <nome-curto> [--estilo cut-paper]
  -> ~/Documents/Mascote/desenhados/NN-<nome-curto>/  (piece.json, src/, voice/script.json)

Estilos: cut-paper (papel), sketchbook (caderno), crosshatch (rabisco/nanquim), riso (impressão riso),
         pixel, isometric (linhas isométricas), math (quadro de matemática).
Herói: se existir o AVATARZINHO do usuário (<Mascote>/mascote/poses/, do modo avatarzinho), ele é o personagem em
qualquer estilo (roda scripts/avatarzinho.py: PNGs em assets/, herois/avatarzinho.js em src/avatar.js). Sem ele, o
papel recortado usa o boneco desenhado em código (herois/avatar-cut-paper.js) e os outros estilos desenham o seu.
Em outro estilo o src/scenes.js é redesenhado com o kit daquele estilo (MODO.md): o demo vai em src/demo-do-estilo.js.
"""
import argparse, json, os, re, shutil, subprocess, sys
from pathlib import Path

MODO = Path(__file__).resolve().parent.parent
RAIZ = Path(os.environ.get('MASCOTE_PASTA') or os.path.expanduser('~/Documents/Mascote'))
DES = RAIZ / 'desenhados'
ESTILOS = ['cut-paper', 'sketchbook', 'crosshatch', 'riso', 'pixel', 'isometric', 'math']

ap = argparse.ArgumentParser()
ap.add_argument('nome')
ap.add_argument('--estilo', default='cut-paper', choices=ESTILOS)
a = ap.parse_args()
ANIMATE = Path(subprocess.check_output(
    ['node', str(MODO.parents[2] / 'scripts' / 'recursos.mjs'), 'animate'], encoding='utf-8'
).strip())

DES.mkdir(parents=True, exist_ok=True)
slug = re.sub(r'[^a-z0-9]+', '-', a.nome.lower()).strip('-') or 'reel'
n = 1 + max([int(p.name[:2]) for p in DES.iterdir() if p.is_dir() and p.name[:2].isdigit()] or [0])
R = DES / f'{n:02d}-{slug}'
shutil.copytree(MODO / 'molde', R)
pj = json.loads((R / 'piece.json').read_text(encoding='utf-8'))
pj['name'] = R.name; pj['style'] = a.estilo
if a.estilo != 'cut-paper':
    (R / 'src' / 'avatar.js').unlink()
    pj['scenes'] = ['src/scenes.js']
    demo = ANIMATE / 'styles' / a.estilo / 'demo' / 'src' / 'scenes.js'
    shutil.copy(demo, R / 'src' / 'demo-do-estilo.js')
(R / 'piece.json').write_text(json.dumps(pj, ensure_ascii=False, indent=2), encoding='utf-8')
masc = os.environ.get('MASCOTE_DIR') or str(RAIZ / 'mascote')
if (Path(masc).expanduser() / 'poses').is_dir():
    r = subprocess.run([sys.executable, str(MODO / 'scripts' / 'avatarzinho.py'), str(R), '--mascote', masc])
    print('herói: avatarzinho do usuário' if r.returncode == 0 else 'aviso: o avatarzinho falhou; ficou o boneco desenhado (papel recortado)')
else:
    print('herói: boneco desenhado em código (sem avatarzinho em ' + masc + ')')
print(f'ok: {R}')
