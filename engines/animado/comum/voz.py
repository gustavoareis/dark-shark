"""Voz do mascote (Voice Studio deste PC) e narração com o tempo de cada letra (pro lip sync).

  PY comum/voz.py listar             -> vozes e perfis do Voice Studio (o usuário escolhe uma)
  PY comum/voz.py usar <id>          -> grava a voz em mascote/mascote.json ("voice_id")
  PY comum/voz.py falar reels/01-teste [--velocidade 1.1] [--estilo "..."]
      -> lê reels/01-teste/roteiro.txt, gera a narração no Voice Studio e grava:
         reels/01-teste/assets/voz.mp3, work/voz.wav, work/voz.raw (PCM 24 kHz), work/words.json, work/align.json

O tempo de cada palavra vem do próprio áudio (Whisper local, comum/vozlocal.py), com a grafia do roteiro; o de cada
letra é espalhado dentro da palavra. A boca do montar.py usa a letra pro formato e o VOLUME real pra abrir e fechar.
Voz nova (clonar ou criar por descrição): é no próprio app Voice Studio; depois liste aqui e use o id.
A voz nunca é alterada depois de gerada: ritmo se ajusta com a velocidade do próprio Voice Studio ("velocidade" no
mascote.json ou --velocidade) e com o roteiro.
"""
import argparse, json, subprocess, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from comum import cfg, salvar_cfg, exe, pasta_reel, rodar
import vozlocal


def listar(a):
    subprocess.run([exe('node'), str(vozlocal.voz_mjs()), 'vozes'])
    print('\nMostre a lista, a pessoa escolhe e rode: voz.py usar <id>')


def usar(a):
    c = cfg(); c['voice_id'] = a.voice_id.strip(); salvar_cfg(c)
    print('ok, voz do mascote:', c['voice_id'])


def falar(a):
    c = cfg()
    R = pasta_reel(a.reel)
    W = R / 'work'; W.mkdir(parents=True, exist_ok=True); (R / 'assets').mkdir(exist_ok=True)
    texto = (R / 'roteiro.txt').read_text(encoding='utf-8').strip()
    vel = a.velocidade or c.get('velocidade')
    wav = W / 'voz.wav'
    vozlocal.falar(texto, wav, voz=c.get('voice_id') or None, estilo=a.estilo, velocidade=vel)
    ff = exe('ffmpeg')
    rodar([ff, '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', '24000', '-f', 's16le', W / 'voz.raw'])
    rodar([ff, '-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '192k', R / 'assets' / 'voz.mp3'])
    print('tempo de cada palavra (Whisper local)...', flush=True)
    ws = vozlocal.palavras(wav, texto)
    if not ws:
        sys.exit('O Whisper não ouviu nenhuma palavra no áudio. Confira work/voz.wav.')
    (W / 'words.json').write_text(json.dumps(ws, ensure_ascii=False, indent=0), encoding='utf-8')
    (W / 'align.json').write_text(json.dumps(vozlocal.letras(ws), ensure_ascii=False), encoding='utf-8')
    dur = ws[-1]['e']
    print(f'ok: {len(ws)} palavras, {dur:.1f} s falados -> {R / "assets" / "voz.mp3"}')
    if dur > 50:
        print('AVISO: passou de 50 s. Reel bom fica entre 20 e 45 s: corte o roteiro.')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest='cmd', required=True)
    sp.add_parser('listar')
    x = sp.add_parser('usar'); x.add_argument('voice_id')
    x = sp.add_parser('falar'); x.add_argument('reel'); x.add_argument('--velocidade'); x.add_argument('--estilo')
    a = ap.parse_args()
    {'listar': listar, 'usar': usar, 'falar': falar}[a.cmd](a)
