"""Narração do modo DESENHADO no Voice Studio deste PC (skill voz), uma fala por linha.

  PY scripts/voz.py <pasta do reel> [--voz <id>] [--estilo "..."] [--velocidade 1.0] [--refazer]

Lê   <reel>/voice/script.json  (formato do animate, com 2 campos a mais opcionais):
       { "lead": 0.6, "tail": 1.2, "lang": "pt", "voice_id": "...",
         "lines": [ { "id": "gancho", "text": "Como aparece na legenda.", "fala": "Como a voz deve ler (opcional).", "after": 0.35 }, ... ] }
       "fala" = grafia fonética só pra voz (ex.: "Clód Code"); a tela continua usando "text".
Gera  <reel>/voice/<id>.wav            (uma fala por linha, como o animate espera)
      <reel>/voice/<id>.timing.json    (o tempo de cada palavra, tirado do áudio pelo Whisper local, grafia da "fala")
e roda  node animate/tools/voice.mjs <reel>  ->  voice/voice.wav + voice.json (o VOICE que o build injeta).

Linha que não mudou (mesmo texto, voz, estilo e velocidade) não é gerada de novo.
A voz sai, em ordem: --voz, "voice_id" do script.json, voice_id do mascote.json (avatarzinho), a do canal.md.
Código de saída 4 = Voice Studio fechado: abra o app e rode de novo (continua de onde parou).
"""
import argparse, functools, hashlib, json, os, shutil, subprocess, sys
from pathlib import Path

print = functools.partial(print, flush=True)
AQUI = Path(__file__).resolve().parent
MODO = AQUI.parent
DADOS = Path(os.path.expanduser('~/.video-skills'))
RAIZ = Path(os.environ.get('MASCOTE_PASTA') or os.path.expanduser('~/Documents/Mascote'))
sys.path.insert(0, str(MODO.parent / 'comum'))
import vozlocal  # noqa: E402
WIN = os.name == 'nt'

# cópias portáteis do preparar.py (node, ffmpeg) entram na frente do PATH
_F = DADOS / 'ferramentas'
os.environ['PATH'] = os.pathsep.join([str(_F / 'bin'), str(_F / 'node' / ('' if WIN else 'bin'))]) + os.pathsep + os.environ.get('PATH', '')


ANIMATE = Path(subprocess.check_output(
    ['node', str(MODO.parents[2] / 'scripts' / 'recursos.mjs'), 'animate'], encoding='utf-8'
).strip())

def voz_mascote():
    f = RAIZ / 'mascote' / 'mascote.json'
    if f.exists():
        try:
            return json.loads(f.read_text(encoding='utf-8')).get('voice_id', '')
        except Exception:
            return ''
    return ''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('reel')
    ap.add_argument('--voz')
    ap.add_argument('--estilo', help='instrução de estilo pro Voice Studio (padrão: "Estilo da voz" do canal.md)')
    ap.add_argument('--velocidade', type=float, default=None, help='velocidade do próprio Voice Studio (ex.: 1.05)')
    ap.add_argument('--refazer', action='store_true', help='gera todas as linhas de novo')
    ap.add_argument('--so-audio', action='store_true', help='não roda o voice.mjs no fim')
    a = ap.parse_args()

    R = Path(a.reel).expanduser().resolve()
    V = R / 'voice'
    sj = V / 'script.json'
    if not sj.exists():
        sys.exit(f'Não achei {sj}. Escreva o roteiro aprovado nele primeiro (desenhado/MODO.md, passo 5).')
    S = json.loads(sj.read_text(encoding='utf-8'))
    vid = vozlocal.voz_padrao(a.voz or S.get('voice_id') or voz_mascote())
    vel = a.velocidade if a.velocidade is not None else S.get('velocidade')
    estilo = a.estilo if a.estilo is not None else S.get('estilo_voz')
    if vid: S['voice_id'] = vid
    if vel: S['velocidade'] = vel

    linhas = S['lines']
    fazer = []
    for i, L in enumerate(linhas):
        L.setdefault('id', f'l{i + 1}')
        fala = vozlocal.limpar_fala(L.get('fala') or L['text'])
        h = hashlib.sha1(json.dumps([fala, vid, vel, estilo], ensure_ascii=False).encode()).hexdigest()[:12]
        wav, tj = V / f"{L['id']}.wav", V / f"{L['id']}.timing.json"
        velho = json.loads(tj.read_text(encoding='utf-8')).get('hash') if tj.exists() else None
        if a.refazer or not wav.exists() or velho != h:
            fazer.append((L, fala, h))
    print(f'{len(linhas)} linhas, {len(fazer)} pra gerar no Voice Studio (voz {vid or "padrão do app"}'
          f'{f", velocidade {vel}" if vel else ""})')

    for L, fala, h in fazer:
        wav = V / f"{L['id']}.wav"
        vozlocal.falar(fala, wav, voz=vid, estilo=estilo, velocidade=vel)
        ws = vozlocal.palavras(wav, fala)
        (V / f"{L['id']}.timing.json").write_text(json.dumps(
            {'hash': h, 'fala': fala, 'words': [{'w': w['w'], 't0': w['s'], 't1': w['e']} for w in ws]},
            ensure_ascii=False, indent=1), encoding='utf-8')
        print(f"  {L['id']:<10} {ws[-1]['e'] if ws else 0:5.2f}s  {fala}")

    for L in linhas:
        L['file'] = f"{L['id']}.wav"
    sj.write_text(json.dumps(S, ensure_ascii=False, indent=1), encoding='utf-8')

    if a.so_audio:
        return
    node = shutil.which('node')
    if not node:
        sys.exit('Não achei o Node. Rode: PY scripts/preparar.py')
    r = subprocess.run([node, str(ANIMATE / 'tools' / 'voice.mjs'), str(R)], env=dict(os.environ, PYTHON=sys.executable))
    if r.returncode != 0:
        sys.exit('voice.mjs falhou (veja a mensagem acima).')
    vj = json.loads((R / 'voice.json').read_text(encoding='utf-8'))
    d = vj['duration']
    print(f'ok: {d:.1f} s no total. Agora rode o build (MODO.md, passo 5).')
    if d > 62:
        print('AVISO: passou de 60 s. Short bom fica entre 20 e 45 s: corte o roteiro (ou exporte em 16:9 como vídeo longo).')


if __name__ == '__main__':
    main()
