"""Confere e renderiza o reel.

  python avatarzinho/scripts/render.py previa reels/01-teste      -> fotos de vários instantes (antes de gastar tempo no render)
                                                         em reels/01-teste/conferir/previa/  (abrir e OLHAR)
  python avatarzinho/scripts/render.py final reels/01-teste       -> render 1080x1920 30 fps + encode h264/AAC pra prontos/01-teste.mp4
                                                         + folha de contato e recortes da boca em reels/01-teste/conferir/
"""
import json, subprocess, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'comum'))  # comum.py, vozlocal.py
from comum import PRONTOS, exe, npx, pasta_reel, rodar


def previa(R):
    t = json.loads((R / 'work' / 'tempos.json').read_text())
    ts = sorted({round(x + 0.45, 2) for x in t['cenas']} | {0.0, round(t['duracao'] - 0.5, 2)})
    out = R / 'conferir' / 'previa'; out.mkdir(parents=True, exist_ok=True)
    npx('snapshot', str(R), '--at', ','.join(str(x) for x in ts), '-o', str(out))
    print('Abra as imagens em', out, 'e confira: título inteiro e legível, cartão não encosta no boneco, nada cortado.')


def final(R):
    rend = R / 'renders'; rend.mkdir(exist_ok=True)
    npx('render', str(R), '--quality', 'delivery', '--fps', '30', '-o', str(rend / 'render.mp4'))
    PRONTOS.mkdir(exist_ok=True)
    dst = PRONTOS / f'{R.name}.mp4'
    ff = exe('ffmpeg')
    rodar([ff, '-y', '-loglevel', 'error', '-i', rend / 'render.mp4', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium',
           '-pix_fmt', 'yuv420p', '-r', '30', '-af', 'loudnorm=I=-14:TP=-1:LRA=11',   # volume final de celular (só o nível, como o finish.mjs dos kits)
           '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', dst])
    conferir(R, dst)
    print('PRONTO:', dst)


def so_conferir(R):
    conferir(R, PRONTOS / f'{R.name}.mp4')


def conferir(R, mp4):
    cf = R / 'conferir'; cf.mkdir(exist_ok=True)
    pr = subprocess.run([exe('ffprobe'), '-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate',
                         '-show_entries', 'format=duration', '-of', 'json', str(mp4)], capture_output=True, text=True)
    j = json.loads(pr.stdout)
    v = [s for s in j['streams'] if s['codec_type'] == 'video'][0]
    au = [s for s in j['streams'] if s['codec_type'] == 'audio']
    dur = float(j['format']['duration'])
    print(f'arquivo: {v["width"]}x{v["height"]} {v["r_frame_rate"]} fps {v["codec_name"]}, áudio: {au[0]["codec_name"] if au else "SEM ÁUDIO"}, {dur:.1f} s')
    ff = exe('ffmpeg')
    # folha de contato 2 fps
    linhas = max(1, -(-int(dur * 2) // 8))
    rodar([ff, '-y', '-loglevel', 'error', '-i', mp4, '-vf', f'fps=2,scale=270:-1,tile=8x{linhas}:padding=4', '-frames:v', '1', cf / 'contato_2fps.jpg'])
    # boca a 10 fps em 3 trechos (o rosto fica na metade de baixo do quadro)
    for k, t in enumerate((dur * 0.2, dur * 0.5, dur * 0.8)):
        rodar([ff, '-y', '-loglevel', 'error', '-ss', f'{t:.2f}', '-i', mp4, '-vf',
               'fps=10,crop=760:520:160:1040,scale=380:-1,tile=5x2:padding=4', '-frames:v', '1', cf / f'boca_{k + 1}.jpg'])
    print('Abra e OLHE:', cf / 'contato_2fps.jpg', 'e', cf / 'boca_1.jpg', '..3')


if __name__ == '__main__':
    modo, reel = sys.argv[1], pasta_reel(sys.argv[2])
    {'previa': previa, 'final': final, 'conferir': so_conferir}[modo](reel)
