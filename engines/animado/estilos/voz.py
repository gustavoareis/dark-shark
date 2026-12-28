"""Narração dos "Estilos de cinema" no Voice Studio deste PC (substitui core/tts/tts.py + asr_check.py da Lemo-Opuscar).

  PY SKILL/estilos/voz.py <projeto>/lines.json <projeto>/voices [--voz <id>] [--estilo "..."] [--velocidade 1.05] [--refazer]

lines.json = [{"id": "l01", "text": "texto falado (grafia fonética: Clód, Chat gepetê)", "legenda": "como aparece na tela (Claude, ChatGPT)"}, ...]
Grava, no mesmo formato da Lemo:
  voices/<id>.wav   (24 kHz mono, silêncio do começo e do fim cortado)
  voices/dur.json   {id: segundos}
  voices/words.json {id: [[palavra, início, fim], ...]}  (tempos dentro do próprio .wav, grafia falada; Whisper local)
  voices/legenda.json igual ao words.json, mas com as palavras do campo "legenda" (grafia da tela) quando vem
Voz: --voz, senão o voice_id do mascote.json, senão a do canal.md ("- Voz (Voice Studio): <id>").
Serve pros dois formatos (short 9:16 e vídeo longo 16:9): uma fala por plano. Fala que já existe e não mudou não é refeita.
Código de saída 4 = Voice Studio fechado: abra o app e rode de novo (continua de onde parou).
"""
import argparse, hashlib, json, os, subprocess, sys, wave
from pathlib import Path
AQUI = os.getcwd()  # comum.py muda a pasta atual ao ser importado
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'comum'))
from comum import cfg, exe  # noqa: E402
import vozlocal  # noqa: E402

SR = 24000


def alinhar(ws, tela):
    """Palavras da tela com os tempos da fala: iguais ficam com o próprio tempo; trechos trocados
    (Clód -> Claude, Chat gepetê -> ChatGPT) dividem o tempo do trecho falado."""
    import difflib, unicodedata
    n = lambda w: ''.join(c for c in unicodedata.normalize('NFD', w.lower()) if c.isalnum())
    sm = difflib.SequenceMatcher(a=[n(w[0]) for w in ws], b=[n(w) for w in tela], autojunk=False)
    out = []
    for op, a0, a1, b0, b1 in sm.get_opcodes():
        if b1 == b0: continue
        if op == 'equal':
            out += [[tela[b0 + i], ws[a0 + i][1], ws[a0 + i][2]] for i in range(b1 - b0)]; continue
        if a1 > a0: ini, fim = ws[a0][1], ws[a1 - 1][2]
        else:
            ini = out[-1][2] if out else (ws[0][1] if ws else 0.0); fim = ini
        passo = (fim - ini) / (b1 - b0)
        for i, w in enumerate(tela[b0:b1]):
            out.append([w, round(ini + i * passo, 3), round(ini + (i + 1) * passo, 3)])
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('lines'); ap.add_argument('saida')
    ap.add_argument('--voz'); ap.add_argument('--estilo'); ap.add_argument('--velocidade', type=float, default=None)
    ap.add_argument('--refazer', action='store_true')
    a = ap.parse_args()
    linhas = json.loads(Path(AQUI, a.lines).read_text(encoding='utf-8'))
    voz = a.voz
    if not voz:
        try: voz = cfg().get('voice_id') or None
        except Exception: voz = None
    voz = vozlocal.voz_padrao(voz)
    out = Path(AQUI, a.saida); out.mkdir(parents=True, exist_ok=True)
    cache_f = out / '.cache.json'
    cache = json.loads(cache_f.read_text()) if cache_f.exists() else {}
    dur, words = {}, {}
    print(f'{len(linhas)} falas no Voice Studio (voz {voz or "padrão do app"})')
    for L in linhas:
        lid, txt = L['id'], vozlocal.limpar_fala(L['text'])
        assinatura = hashlib.md5(f'{voz}|{a.velocidade}|{a.estilo}|{txt}'.encode()).hexdigest()
        wav = out / f'{lid}.wav'
        if not a.refazer and cache.get(lid, {}).get('sig') == assinatura and wav.exists():
            dur[lid] = cache[lid]['dur']; words[lid] = cache[lid]['words']; print('igual', lid); continue
        bruto = out / f'{lid}.orig.wav'
        vozlocal.falar(txt, bruto, voz=voz, estilo=a.estilo, velocidade=a.velocidade)
        pcm = subprocess.run([exe('ffmpeg'), '-v', 'error', '-i', str(bruto), '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'],
                             capture_output=True, check=True).stdout
        bruto.unlink(missing_ok=True)
        n = len(pcm) // 2
        amost = memoryview(pcm).cast('h')
        pico = max((abs(x) for x in amost), default=0)
        lim = pico * 0.02
        ini = next((i for i, x in enumerate(amost) if abs(x) > lim), 0)
        fim = n - next((k for k, i in enumerate(range(n - 1, -1, -1)) if abs(amost[i]) > lim), 0)
        ini = max(0, ini - int(0.03 * SR)); fim = min(n, fim + int(0.08 * SR))
        with wave.open(str(wav), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm[ini * 2:fim * 2])
        ws = [[x['w'], x['s'], x['e']] for x in vozlocal.palavras(wav, txt)]
        dur[lid] = round((fim - ini) / SR, 3); words[lid] = ws
        cache[lid] = {'sig': assinatura, 'dur': dur[lid], 'words': ws}
        cache_f.write_text(json.dumps(cache, ensure_ascii=False))
        print(lid, dur[lid], txt)
    (out / 'dur.json').write_text(json.dumps(dur, indent=1))
    (out / 'words.json').write_text(json.dumps(words, ensure_ascii=False, indent=0))
    leg = {}
    for L in linhas:
        ws = words.get(L['id'], []); tela = (L.get('legenda') or '').split()
        leg[L['id']] = alinhar(ws, tela) if tela else ws
    (out / 'legenda.json').write_text(json.dumps(leg, ensure_ascii=False, indent=0))
    cache_f.write_text(json.dumps(cache, ensure_ascii=False))
    total = sum(dur.values())
    print(f'ok: {total:.1f} s de fala ({total / 60:.1f} min) em {out}')


if __name__ == '__main__':
    main()
