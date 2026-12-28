"""Entrada compatível com projetos criados antes da separação dos motores."""
from pathlib import Path
import runpy
import sys

pasta = Path(__file__).resolve().parents[3] / 'engines' / 'animado' / 'comum'
sys.path.insert(0, str(pasta))
globals().update(runpy.run_path(str(pasta / Path(__file__).name), run_name=__name__))
