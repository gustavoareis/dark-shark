"""Junta imagem + vozes + ambiente e deixa o volume em -14 LUFS (ganho medido + limitador, pico <= -1.5 dBTP).

  python finalize.py <pasta-do-video> [reels]
  -> <pasta>/out/<nome>_<variante>.mp4 e copia em ~/Documents/Mascote/prontos/<nome>.mp4 (reels)

As vozes entram no instante "inicio_audio" de cada fala do tempo.json. O ambiente abaixa sozinho embaixo da fala (sidechain).
Adaptado de lowpoly-reel (c) 2026 Stochos, licenca MIT.
"""
import json, shutil, subprocess, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from comum3d import pasta_video, ler, exe, PRONTOS

TARGET = 'I=-14:TP=-1.5:LRA=11'


def main(pasta, variante='reels'):
    P = pasta_video(pasta)
    T = ler(P / 'tempo.json')
    if T.get('estimado'):
        sys.exit('tempo.json esta ESTIMADO (sem voz). Gere as vozes antes: vozes3d.py <pasta>')
    DUR = float(T['duracao']); NOME = P.name
    AMB = P / 'frames' / 'ambiencia.wav'; MIX = P / 'frames' / 'mix.wav'; VID = P / 'frames' / f'{variante}_video.mp4'
    OUT = P / 'out'; OUT.mkdir(exist_ok=True)
    ff = exe('ffmpeg')

    def run(*args):
        subprocess.run([ff, '-y', '-loglevel', 'error', *map(str, args)], check=True)

    vozes = [(P / f['arquivo'], max(0.0, f['inicio_audio'])) for f in T['falas'] if f.get('arquivo')]
    inputs = ['-i', AMB]; chains = []
    for i, (arq, ini) in enumerate(vozes, 1):
        inputs += ['-i', arq]; ms = int(ini * 1000)
        chains.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=80,adelay={ms}|{ms}[v{i}]')
    vl = ''.join(f'[v{i}]' for i in range(1, len(vozes) + 1))
    fc = ';'.join(chains) + (
        f';{vl}amix=inputs={len(vozes)}:normalize=0,apad=whole_dur={DUR},asplit=2[vox][key]'
        ';[0:a]volume=-7dB[amb];[amb][key]sidechaincompress=threshold=0.03:ratio=4:attack=20:release=350[duck]'
        ';[duck][vox]amix=inputs=2:normalize=0:duration=first[out]')
    run(*inputs, '-filter_complex', fc, '-map', '[out]', '-ar', '48000', MIX)

    # volume: ganho ate -14 LUFS + limitador de pico em -1.5 dBTP (o loudnorm sozinho nao chega em -14
    # quando a fala tem picos; medimos, corrigimos e medimos de novo)
    def medir(arq):
        r = subprocess.run([ff, '-hide_banner', '-nostats', '-i', str(arq), '-af', f'loudnorm={TARGET}:print_format=json', '-f', 'null', '-'],
                           capture_output=True, text=True)
        return json.loads(r.stderr[r.stderr.rindex('{'):r.stderr.rindex('}') + 1])
    NORM = P / 'frames' / 'mix_norm.wav'
    ganho = -14.0 - float(medir(MIX)['input_i'])
    for _ in range(3):
        run('-i', MIX, '-af', f'volume={ganho:.2f}dB,alimiter=limit={10 ** (-3.0 / 20):.4f}:attack=3:release=60:level=disabled', '-ar', '48000', NORM)
        i = float(medir(NORM)['input_i'])
        if abs(i + 14.0) < 0.3:
            break
        ganho += -14.0 - i
    out = OUT / f'{NOME}_{variante}.mp4'
    run('-i', VID, '-i', NORM, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p',
        '-profile:v', 'high', '-r', '30', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', out)
    PRONTOS.mkdir(parents=True, exist_ok=True)
    final = PRONTOS / (f'{NOME}.mp4' if variante == 'reels' else f'{NOME}_{variante}.mp4')
    shutil.copy2(out, final)
    # confere o volume final
    r = subprocess.run([ff, '-hide_banner', '-nostats', '-i', str(final), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True)
    import re
    i = re.findall(r'I:\s+(-?[\d.]+) LUFS', r.stderr); pk = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', r.stderr)
    print(f'ok {final}  volume {i[-1] if i else "?"} LUFS, pico {pk[-1] if pk else "?"} dBTP')
    return final


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'reels')
