"""Prepara o computador para o modo DESENHADO (sem senha de administrador, sem instalar nada global).

Rode com o Python do sistema:   python3 scripts/preparar.py      (Mac)
                                py scripts\\preparar.py           (Windows)

O que faz:
1. Node.js, FFmpeg e o Python da skill (~/.video-skills/venv com o Whisper local): se faltar algum, roda o preparar.py
   geral da skill (SKILL/comum/preparar.py), que baixa cópias portáteis e instala o faster-whisper.
3. Playwright 1.56.1 (fixo) em ~/.video-skills/desenhado/node_modules + o Chromium de render (~150 MB na 1ª vez).
4. Teste rápido: abre o Chromium e mede se as fontes de mão têm á ã ç é ô.
No fim imprime OK/FALTA de cada item e o comando do Python para os próximos passos.
"""
import json, os, shutil, subprocess, sys
from pathlib import Path

MODO = Path(__file__).resolve().parent.parent
DADOS = Path(os.path.expanduser('~/.video-skills'))
FERR = DADOS / 'ferramentas'
NM = DADOS / 'desenhado'
WIN = os.name == 'nt'
PLAYWRIGHT = '1.56.1'
os.environ['PATH'] = os.pathsep.join([str(FERR / 'bin'), str(FERR / 'node' / ('' if WIN else 'bin'))]) + os.pathsep + os.environ.get('PATH', '')


def versao(cmd):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=60).stdout.strip().splitlines()[0]
    except Exception:
        return ''


def node_ok():
    n = shutil.which('node')
    if not n:
        return False
    try:
        return int(versao([n, '-v']).lstrip('v').split('.')[0]) >= 18
    except ValueError:
        return False


def main():
    res = {}
    # 1. node + ffmpeg
    py = DADOS / 'venv' / ('Scripts/python.exe' if WIN else 'bin/python')
    tem_py = py.exists() and subprocess.run([str(py), '-c', 'import requests, PIL, numpy, faster_whisper'], capture_output=True).returncode == 0
    if not (node_ok() and shutil.which('ffmpeg') and tem_py):
        geral = MODO.parent / 'comum' / 'preparar.py'
        print('Node, FFmpeg ou o Python da skill faltando: rodando o preparar geral da skill...', flush=True)
        subprocess.run([sys.executable, str(geral)])
    res['Node >= 18'] = node_ok()
    res['FFmpeg'] = bool(shutil.which('ffmpeg'))
    res['Python + Whisper local'] = py.exists() and subprocess.run([str(py), '-c', 'import requests, PIL, numpy, faster_whisper'], capture_output=True).returncode == 0

    # 3. playwright + chromium
    if res['Node >= 18']:
        NM.mkdir(parents=True, exist_ok=True)
        pj = NM / 'package.json'
        if not pj.exists():
            pj.write_text(json.dumps({'name': 'modo-desenhado-ferramentas', 'private': True}, indent=2))
        npm = shutil.which('npm') or shutil.which('npm.cmd')
        have = NM / 'node_modules' / 'playwright' / 'package.json'
        if not have.exists() or json.loads(have.read_text()).get('version') != PLAYWRIGHT:
            subprocess.run([npm, 'install', '--no-audit', '--no-fund', f'playwright@{PLAYWRIGHT}'], cwd=NM, shell=WIN)
        cli = NM / 'node_modules' / 'playwright' / 'cli.js'
        if cli.exists():
            try: rc = subprocess.run([shutil.which('node'), str(cli), 'install', 'chromium'], cwd=NM, timeout=900).returncode
            except subprocess.TimeoutExpired: rc = 1
            if rc:
                print('aviso: não baixou o Chromium do Playwright (rede bloqueando o CDN?). As ferramentas usam o Chrome ou o Edge do computador.')
    # 4. teste: chromium abre e as fontes têm acento
    teste = MODO / 'scripts' / 'teste_fontes.cjs'
    ok_cr = False
    if res['Node >= 18'] and teste.exists():
        r = subprocess.run([shutil.which('node'), str(teste)], capture_output=True, text=True, env=dict(os.environ, NODE_PATH=str(NM / 'node_modules')))
        print(r.stdout.strip() or r.stderr.strip()[-400:])
        ok_cr = r.returncode == 0
    res['Chromium + fontes com acento'] = ok_cr

    print()
    for k, v in res.items():
        print(('OK    ' if v else 'FALTA ') + k)
    print(f'\nPython do projeto (PY): {py}')
    print(f'Pasta do modo (MODO): {MODO}')


if __name__ == '__main__':
    main()
