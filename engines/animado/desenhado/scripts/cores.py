"""As CORES DA MARCA do usuário para os reels desenhados.

  PY scripts/cores.py --principal "#FF6B1A" [--secundaria "#14161C"] [--clara "#FFF4E5"] [--texto "#14161C"]
  PY scripts/cores.py --imagem <logo ou print do canal (png/jpg/webp/svg)>
  PY scripts/cores.py --ver        (mostra as cores salvas e refaz a amostra)
  PY scripts/cores.py --apagar     (volta para a paleta normal)

Grava ~/Documents/Mascote/marca/cores.json e ~/Documents/Mascote/marca/cores-amostra.png (abra a amostra pro usuário aprovar).
Da imagem: ignora o fundo (a cor das bordas), branco, preto e cinza de interface; a principal é a cor viva que mais aparece,
a secundária é a escura da marca (ou um tom fundo da principal), a clara é um tom claro dela.
--saida <pasta> grava em outra pasta (teste). O build lê <reel>/cores.json primeiro, depois o da pasta marca.
"""
import argparse, colorsys, json, os, re, subprocess, sys, tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(os.environ.get('MASCOTE_PASTA') or os.path.expanduser('~/Documents/Mascote'))


def hx(c):
    return '#%02X%02X%02X' % tuple(int(round(v)) for v in c[:3])


def rgb(h):
    h = h.strip().lstrip('#')
    if not re.fullmatch(r'[0-9a-fA-F]{6}|[0-9a-fA-F]{3}', h):
        sys.exit(f'Cor inválida: "{h}". Use o código hex, ex.: #FF6B1A')
    if len(h) == 3:
        h = ''.join(c * 2 for c in h)
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def lum(c):
    f = lambda v: v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (v / 255 for v in c[:3])
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)


def hsv(c):
    return colorsys.rgb_to_hsv(*(v / 255 for v in c[:3]))


def abrir(arq):
    p = Path(arq).expanduser()
    if not p.exists():
        sys.exit(f'Não achei {p}.')
    if p.suffix.lower() == '.svg':   # SVG: no Mac rasteriza com o qlmanage; no Windows peça um PNG ou print
        out = Path(tempfile.mkdtemp()) / 'svg.png'
        for cmd in (['qlmanage', '-t', '-s', '600', '-o', str(out.parent), str(p)],):
            try:
                subprocess.run(cmd, capture_output=True, timeout=30)
                cand = out.parent / (p.name + '.png')
                if cand.exists():
                    return Image.open(cand).convert('RGBA')
            except Exception:
                pass
        sys.exit('Não consegui abrir o SVG. Mande um PNG/JPG (ou um print) do logo.')
    return Image.open(p).convert('RGBA')


def extrair(arq):
    im = abrir(arq)
    im.thumbnail((240, 240))
    w, h = im.size
    px = list(im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata())
    borda = [im.getpixel((x, y)) for x in range(w) for y in (0, h - 1)] + [im.getpixel((x, y)) for y in range(h) for x in (0, w - 1)]
    borda = [c for c in borda if c[3] > 200]
    fundo = max(set(borda), key=borda.count) if borda else None
    bons = []
    for c in px:
        if c[3] < 200:
            continue
        if fundo and max(abs(c[i] - fundo[i]) for i in range(3)) < 24:
            continue
        bons.append(c[:3])
    if len(bons) < 30:
        sys.exit('A imagem quase não tem cor além do fundo. Mande o logo colorido ou passe as cores em hex.')
    tira = Image.new('RGB', (len(bons), 1)); tira.putdata(bons)
    q = tira.quantize(colors=10, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()[:30]
    cont = sorted(q.getcolors(), reverse=True)
    cores = [(n, tuple(pal[i * 3:i * 3 + 3])) for n, i in cont]
    total = sum(n for n, _ in cores)
    vivas = [(n, c) for n, c in cores if hsv(c)[1] > 0.35 and 0.25 < hsv(c)[2]]
    if not vivas:
        sys.exit('Não achei uma cor viva na imagem (só branco, preto ou cinza). Passe as cores em hex: --principal "#..."')
    # principal: a viva mais frequente (peso extra para saturação)
    principal = max(vivas, key=lambda nc: nc[0] * (0.6 + hsv(nc[1])[1]))[1]
    escuras = [(n, c) for n, c in cores if lum(c) < 0.06 and n / total > 0.04]
    secundaria = escuras[0][1] if escuras else mix(principal, (0, 0, 0), 0.72)
    claras = [(n, c) for n, c in cores if lum(c) > 0.7 and hsv(c)[1] > 0.06 and n / total > 0.03]
    clara = claras[0][1] if claras else mix(principal, (255, 255, 255), 0.9)
    outras = [c for n, c in vivas if c != principal and abs(hsv(c)[0] - hsv(principal)[0]) > 0.08][:2]
    return principal, secundaria, clara, outras


def amostra(d, destino):
    W, H = 1080, 560
    im = Image.new('RGB', (W, H), '#f4efe6'); g = ImageDraw.Draw(im)
    try:
        f = ImageFont.truetype('/System/Library/Fonts/Supplemental/Chalkboard.ttc', 34)
        fb = ImageFont.truetype('/System/Library/Fonts/Supplemental/Chalkboard.ttc', 56)
    except Exception:
        f = fb = ImageFont.load_default()
    nomes = [('principal', d['principal']), ('secundária', d['secundaria']), ('clara', d['clara']), ('texto', d['texto'])]
    for i, (n, c) in enumerate(nomes):
        x = 40 + i * 255
        g.rounded_rectangle((x, 40, x + 225, 250), 22, fill=c, outline='#ffffff', width=8)
        g.text((x + 8, 265), n, fill='#2a1d18', font=f); g.text((x + 8, 305), c, fill='#6b625a', font=f)
    # prévia: parede clara + etiqueta + palavra de destaque no papel
    P, S, C = rgb(d['principal']), rgb(d['secundaria']), rgb(d['clara'])
    g.rectangle((40, 370, 520, 530), fill=hx(mix(P, (255, 255, 255), 0.72)))
    g.rectangle((560, 370, 1040, 530), fill=hx(mix(S, P, 0.06)))
    papel = mix((251, 246, 234), C, 0.5)
    dest = P
    for _ in range(20):   # a palavra de destaque escurece até ler bem no papel (igual ao herois/marca.js)
        if (max(lum(dest), lum(papel)) + 0.05) / (min(lum(dest), lum(papel)) + 0.05) >= 3: break
        dest = mix(dest, (0, 0, 0), 0.12)
    for (x0, txt, cor) in ((80, 'Inscreva', rgb(d['texto'])), (600, 'DESTAQUE', dest)):
        g.rounded_rectangle((x0, 405, x0 + 400, 495), 8, fill=hx(mix((251, 246, 234), C, 0.5)))
        g.text((x0 + 30, 418), txt, fill=hx(cor), font=fb)
    im.save(destino)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--principal'); ap.add_argument('--secundaria'); ap.add_argument('--clara'); ap.add_argument('--texto')
    ap.add_argument('--imagem'); ap.add_argument('--ver', action='store_true'); ap.add_argument('--apagar', action='store_true')
    ap.add_argument('--saida', help='pasta onde gravar (padrão ~/Documents/Mascote/marca)')
    a = ap.parse_args()
    D = Path(a.saida).expanduser() if a.saida else RAIZ / 'marca'
    J = D / 'cores.json'
    if a.apagar:
        if J.exists(): J.unlink()
        print('ok: cores da marca apagadas (paleta normal)'); return
    if a.ver:
        if not J.exists(): sys.exit('Ainda não tem cores da marca.')
        d = json.loads(J.read_text(encoding='utf-8'))
    elif a.imagem:
        p, s, c, outras = extrair(a.imagem)
        d = {'principal': hx(p), 'secundaria': hx(s), 'clara': hx(c), 'texto': hx(s) if lum(s) < 0.03 else '#1D1A17'}
        if outras: d['outras'] = [hx(o) for o in outras]
        if a.principal: d['principal'] = hx(rgb(a.principal))
        if a.secundaria: d['secundaria'] = hx(rgb(a.secundaria))
    elif a.principal:
        p = rgb(a.principal)
        s = rgb(a.secundaria) if a.secundaria else mix(p, (0, 0, 0), 0.72)
        c = rgb(a.clara) if a.clara else mix(p, (255, 255, 255), 0.9)
        t = rgb(a.texto) if a.texto else (s if lum(s) < 0.03 else (29, 26, 23))
        d = {'principal': hx(p), 'secundaria': hx(s), 'clara': hx(c), 'texto': hx(t)}
    else:
        ap.print_help(); return
    D.mkdir(parents=True, exist_ok=True)
    J.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
    am = D / 'cores-amostra.png'
    amostra(d, am)
    print(f'ok: {J}\n  ' + '  '.join(f'{k} {v}' for k, v in d.items() if k != 'outras') + f'\n  amostra: {am} (mostre pro usuário aprovar)')


if __name__ == '__main__':
    main()
