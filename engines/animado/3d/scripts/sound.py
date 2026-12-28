"""Ambiente sonoro sintetizado (nenhum sample externo) para o modo 3D.

  python sound.py <pasta-do-video>   -> <pasta>/frames/ambiencia.wav (48 kHz estereo)

Tudo e tirado do tempo.json: pulos do ajudante (pop), itens que ficam verdes (tique), lista pronta (sininho),
holograma abrindo (sopro), nappe quente quando o ajudante entra, pancada suave no cartao final.
O fundo muda com o cenario: chuva (escritorio), rua, loja, sala, consultorio.
Ganho fixo, nunca normalizar pelo pico (as gotas/carros mandariam no pico e o fundo sumiria).
Adaptado de lowpoly-reel (c) 2026 Stochos, licenca MIT.
"""
import sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.io import wavfile
sys.path.insert(0, str(Path(__file__).resolve().parent))
from comum3d import pasta_video, ler, SOM_CENARIO

SR = 48000


def main(pasta):
    P = pasta_video(pasta)
    T = ler(P / 'tempo.json'); rot = ler(P / 'roteiro.json', {})
    DUR = float(T['duracao']); N = int(SR * DUR); t = np.arange(N) / SR
    rng = np.random.default_rng(3)
    tipo = rot.get('som') or SOM_CENARIO.get(T.get('cenario') or rot.get('cenario', 'escritorio'), 'sala')

    smooth = lambda x: (lambda y: y * y * (3 - 2 * y))(np.clip(x, 0, 1))
    ramp = lambda a, b: smooth((t - a) / (b - a))
    band = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], 'bandpass', fs=SR, output='sos'), x)
    lowp = lambda x, f: sosfilt(butter(2, f, 'lowpass', fs=SR, output='sos'), x)

    def place(buf, start, sig, gain=1.0):
        i = int(max(0, start) * SR); j = min(N, i + len(sig))
        if j > i: buf[i:j] += sig[: j - i] * gain

    L = np.zeros(N); R = np.zeros(N)

    # ---- fundo do cenario ----
    if tipo == 'chuva':
        for ch, seed in ((L, 1), (R, 2)):
            n = np.random.default_rng(seed).standard_normal(N)
            bed = band(n, 400, 7000) * 0.05 + lowp(n, 300) * 0.05
            drops = np.zeros(N); r = np.random.default_rng(seed + 10)
            for s in r.uniform(0, DUR, int(36 * DUR)):
                k = int(s * SR); ln = int(0.006 * SR)
                if k + ln < N: drops[k:k + ln] += r.standard_normal(ln) * np.exp(-np.arange(ln) / (0.0012 * SR)) * r.uniform(0.02, 0.08)
            ch += (bed + band(drops, 1500, 9000)) * 0.24
    elif tipo == 'rua':
        for ch, seed in ((L, 1), (R, 2)):
            n = np.random.default_rng(seed).standard_normal(N)
            ch += lowp(n, 250) * 0.09 * (1 + 0.3 * np.sin(2 * np.pi * 0.07 * t + seed))
            ch += band(n, 800, 3000) * 0.006
        r = np.random.default_rng(7)
        for s in np.arange(1.5, DUR, 5.5) + r.uniform(-1, 1, len(np.arange(1.5, DUR, 5.5))):  # carro passando
            d = 2.4; x = np.arange(int(d * SR)) / SR
            car = band(r.standard_normal(len(x)), 120, 1500) * np.sin(np.pi * x / d) ** 2
            pan = x / d
            place(L, s, car * (1 - pan), 0.08); place(R, s, car * pan, 0.08)
        for s in r.uniform(0, DUR, int(DUR / 2.5)):  # passarinhos
            x = np.arange(int(0.09 * SR)) / SR; f = 3200 + 900 * np.sin(2 * np.pi * 14 * x)
            chirp = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * x / 0.09)
            for k in range(r.integers(1, 3)): place(L if r.random() < 0.5 else R, s + k * 0.13, chirp, 0.012)
    elif tipo == 'loja':
        for ch, seed in ((L, 1), (R, 2)):
            n = np.random.default_rng(seed).standard_normal(N)
            murm = band(n, 250, 2200) * (0.6 + 0.4 * np.abs(np.sin(2 * np.pi * 2.3 * t + seed)) * np.abs(np.sin(2 * np.pi * 0.37 * t)))
            ch += murm * 0.016 + lowp(n, 120) * 0.04
        r = np.random.default_rng(9)
        for s in r.uniform(1, DUR, max(1, int(DUR / 6))):  # bip do caixa
            x = np.arange(int(0.12 * SR)) / SR
            place(L, s, np.sin(2 * np.pi * 2700 * x) * np.exp(-x / 0.05), 0.008); place(R, s, np.sin(2 * np.pi * 2700 * x) * np.exp(-x / 0.05), 0.008)
    elif tipo == 'consultorio':
        for ch, seed in ((L, 1), (R, 2)):
            n = np.random.default_rng(seed).standard_normal(N)
            ch += band(n, 90, 500) * 0.05 + band(n, 2000, 6000) * 0.004
        hum = np.sin(2 * np.pi * 120 * t) * 0.004; L += hum; R += hum
    else:  # sala: casa calma, relogio e passarinho distante
        for ch, seed in ((L, 1), (R, 2)):
            n = np.random.default_rng(seed).standard_normal(N)
            ch += lowp(n, 150) * 0.05 + band(n, 1000, 5000) * 0.003
        x = np.arange(int(0.03 * SR)) / SR
        tic = band(rng.standard_normal(len(x)), 2000, 6000) * np.exp(-x / 0.004)
        for s in np.arange(0.5, DUR, 1.0): place(L, s, tic, 0.03); place(R, s, tic, 0.03)

    room = lowp(rng.standard_normal(N), 120) * 0.04
    L += room; R += room

    # ---- efeitos amarrados na historia ----
    def tick(freq=1400, dur=0.07):
        x = np.arange(int(dur * SR)) / SR; return np.sin(2 * np.pi * freq * x) * np.exp(-x / 0.012)

    def chime(f1, f2):
        x = np.arange(int(0.9 * SR)) / SR
        a = np.sin(2 * np.pi * f1 * x) * np.exp(-x / 0.18); b = np.zeros_like(x); k = int(0.09 * SR)
        b[k:] = np.sin(2 * np.pi * f2 * x[:-k]) * np.exp(-x[:-k] / 0.3); return (a + b) * 0.5

    def swell(dur, lo, hi):
        n = band(rng.standard_normal(int(dur * SR)), lo, hi); return n * np.sin(np.pi * np.linspace(0, 1, len(n))) ** 2

    def pop():
        x = np.arange(int(0.09 * SR)) / SR; f = 320 + 500 * x / 0.09
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x / 0.025)

    falas = T['falas']
    for f, fr in zip(falas, rot.get('falas', [])):
        for s in f.get('itens', []):
            place(L, s, tick(), 0.05); place(R, s, tick(), 0.05)
        if f.get('fim_lista'):
            c = chime(880, 1318.5); place(L, f['fim_lista'], c, 0.06); place(R, f['fim_lista'], c, 0.06)
        if fr.get('holograma'):
            sw = swell(0.5, 2000, 8000); place(L, f['ini'] - 0.4, sw, 0.05); place(R, f['ini'] - 0.4, sw, 0.05)
        if fr.get('emocao') in ('duvida', 'cansado'):  # tensao enquanto a luz baixa
            env = ramp(f['ini'] - 0.3, f['ini'] + 0.6) * (1 - ramp(f['fim'], f['fim'] + 0.8))
            drone = np.sin(2 * np.pi * 55 * t) * 0.6 + np.sin(2 * np.pi * 82.4 * t) * 0.3
            L += drone * env * 0.05; R += drone * env * 0.05
    cartao = float(T['cartao'])
    for s in T.get('pulos', []) + [cartao - 0.5]:
        place(L, s - 0.02, pop(), 0.07); place(R, s - 0.02, pop(), 0.07)

    aj = [f for f in falas if f['quem'] == 'ajudante']
    if aj:  # nappe quente (Do maj7) quando o ajudante entra
        pad = np.zeros(N)
        for fq in (130.81, 164.81, 196.0, 246.94, 329.63):
            for det in (-0.6, 0.6): pad += np.sin(2 * np.pi * (fq + det) * t + rng.uniform(0, 6.28))
        pad = lowp(pad, 1200) / 10
        env = ramp(aj[0]['ini'] - 0.3, aj[0]['ini'] + 1.7) * (1 - ramp(DUR - 1.0, DUR)) * (1 + 0.08 * np.sin(2 * np.pi * 0.25 * t))
        L += pad * env * 0.09; R += np.roll(pad, 240) * env * 0.09

    x = np.arange(int(2.0 * SR)) / SR
    boom = np.sin(2 * np.pi * 48 * x * (1 - 0.15 * x)) * np.exp(-x / 0.5); bell = np.sin(2 * np.pi * 1046.5 * x) * np.exp(-x / 0.6) * 0.25
    place(L, cartao + 0.3, boom + bell, 0.06); place(R, cartao + 0.3, boom + bell, 0.06)

    fade = (1 - ramp(DUR - 0.8, DUR)) * ramp(0, 0.3)
    st = np.stack([L * fade, R * fade], axis=1) * 2.0
    print(f'ambiente "{tipo}" pico', round(float(np.abs(st).max()), 3))
    st = np.clip(st, -0.98, 0.98)
    (P / 'frames').mkdir(exist_ok=True)
    wavfile.write(P / 'frames' / 'ambiencia.wav', SR, (st * 32767).astype(np.int16))
    print('ok', P / 'frames' / 'ambiencia.wav')


if __name__ == '__main__':
    main(sys.argv[1])
