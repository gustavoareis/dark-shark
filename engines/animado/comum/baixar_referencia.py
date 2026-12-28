"""Baixa o reel de referência a partir do link "downloadedVideo" da Apify (imagem + som juntos).

uso: PY SKILL/comum/baixar_referencia.py "<downloadedVideo>" [nome]
  -> ~/Documents/Mascote/referencias/<nome>.mp4   (depois: transcrever.py nesse arquivo)

Como conseguir o link (conector da Apify no Claude ou no ChatGPT):
  rode o robô apify/instagram-reel-scraper com {"username": ["<link do reel>"], "includeDownloadedVideo": true}
  e use o campo downloadedVideo (link api.apify.com). NUNCA o videoUrl: esse vem só com a imagem, sem som.
Sem Apify: peça para a pessoa arrastar o arquivo do vídeo na conversa.
"""
import os, shutil, subprocess, sys, urllib.request
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from comum import RAIZ, exe

if len(sys.argv) < 2:
    sys.exit(__doc__)
url = sys.argv[1]
nome = (sys.argv[2] if len(sys.argv) > 2 else 'referencia').replace(' ', '-')
pasta = RAIZ / 'referencias'; pasta.mkdir(parents=True, exist_ok=True)
saida = pasta / f'{nome}.mp4'
NAV = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'

ok = False
if shutil.which('curl'):          # curl primeiro: o Python às vezes não tem os certificados
    ok = subprocess.run(['curl', '-fsSL', '-A', NAV, '-o', str(saida), url]).returncode == 0
if not ok:
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': NAV}), timeout=90) as r, open(saida, 'wb') as f:
            shutil.copyfileobj(r, f)
        ok = True
    except Exception as e:
        print('falhou:', e)
if not ok or not saida.exists() or saida.stat().st_size < 50_000:
    sys.exit('ERRO: não consegui baixar. O link pode ter expirado (rode a Apify de novo) ou a rede bloqueou. '
             'Peça o arquivo do vídeo para a pessoa.')
info = subprocess.run([exe('ffprobe'), '-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', str(saida)],
                      capture_output=True, text=True).stdout
if 'audio' not in info:
    saida.unlink()
    sys.exit('ERRO: o vídeo veio SEM SOM. Use o link "downloadedVideo" da Apify '
             '(apify/instagram-reel-scraper com includeDownloadedVideo), nunca o "videoUrl".')
print(f'baixado: {saida}')
