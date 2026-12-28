"""Modo 3D: reel low-poly animado em codigo (Three.js), sem IA de video.

  PY modo3d.py preparar                       instala o motor 3D (1a vez, ~3 min, ~250 MB)
  PY modo3d.py novo 01-agenda --cenario rua   cria ~/Documents/Mascote/3d/01-agenda com roteiro/personagem/marca
  PY modo3d.py vozes 01-agenda [--estimar]    vozes no Voice Studio + tempo.json  (--estimar = sem gerar voz)
  PY modo3d.py previa 01-agenda [t1 t2 ...]   previas (sem tempos = 1 por plano + cartao) -> previa/folha.jpg
  PY modo3d.py retrato 01-agenda              so o personagem de perto (conferir cabelo/barba/roupa)
  PY modo3d.py cenarios [--saida x.jpg]       folha com todos os cenarios (os da skill + os do usuário)
Cenarios do usuário: ~/Documents/Mascote/3d/cenarios/<nome>.js (copiados pro motor a cada comando).
  PY modo3d.py video 01-agenda                render final + som + -14 LUFS -> ~/Documents/Mascote/prontos/01-agenda.mp4
"""
import argparse, shutil, subprocess, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from comum3d import (MOTOR, MOTOR_SRC, EXEMPLO, PASTA3D, PADRAO, CENARIOS, CENARIOS_ALUNO, cenarios_aluno, todos_cenarios,
                     exe, rodar, pasta_video, ler, gravar)

AQUI = Path(__file__).resolve().parent
NOMES = {'escritorio': 'Escritório à noite', 'rua': 'Café na calçada (fim de tarde)', 'loja': 'Loja (balcão, de dia)',
         'sala': 'Sala de casa (fim de tarde)', 'consultorio': 'Consultório (manhã clara)', 'estudio': 'Home studio (azul e laranja)'}


def sincronizar_motor():
    """Leva o motor da skill (se mudou) e os cenarios do usuário para a copia instalada em ~/.video-skills/3d."""
    import filecmp
    for p in MOTOR_SRC.rglob('*'):
        d = MOTOR / p.relative_to(MOTOR_SRC)
        if p.is_file() and (not d.exists() or not filecmp.cmp(p, d, shallow=False)):
            d.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(p, d)
    if CENARIOS_ALUNO.is_dir():
        for p in CENARIOS_ALUNO.glob('*.js'):
            if p.stem in CENARIOS or p.stem == 'base':
                print(f'AVISO: {p.name} tem o mesmo nome de um cenario da skill e foi ignorado. Renomeie (ex.: meu-{p.stem}.js).')
                continue
            d = MOTOR / 'cenarios' / p.name
            if not d.exists() or not filecmp.cmp(p, d, shallow=False):
                shutil.copy2(p, d)


def checar_cenario(nome):
    if nome and nome not in todos_cenarios():
        sys.exit(f'Cenario "{nome}" nao existe. Disponiveis: {", ".join(todos_cenarios())} '
                 f'(cenarios novos ficam em {CENARIOS_ALUNO})')


def node():
    return exe('node')


def preparar(a):
    node(); exe('npm' if sys.platform != 'win32' else 'npm.cmd'); exe('ffmpeg')
    MOTOR.mkdir(parents=True, exist_ok=True)
    for p in MOTOR_SRC.rglob('*'):
        if p.is_file():
            d = MOTOR / p.relative_to(MOTOR_SRC); d.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(p, d)
    sincronizar_motor()
    npm = shutil.which('npm') or shutil.which('npm.cmd')
    if not (MOTOR / 'node_modules' / 'three').exists():
        print('instalando bibliotecas (three, puppeteer-core)...')
        rodar([npm, 'install', '--no-audit', '--no-fund'], cwd=MOTOR)
    if not (MOTOR / 'chs').exists():
        print('baixando o Chrome de render (~100 MB)...')
        rodar([npm, 'run', 'setup'], cwd=MOTOR)
    # teste: um quadro do escritorio
    teste = PASTA3D / '_teste'; teste.mkdir(parents=True, exist_ok=True)
    r = subprocess.run([node(), MOTOR / 'render.mjs', '--saida', 'teste', teste, 'previa', '4.0'], capture_output=True, text=True)
    ok = 'ok ' in r.stdout
    print(r.stdout[-400:] if not ok else '')
    print('OK motor 3D' if ok else 'FALTA: o teste de render falhou (veja acima)')


def novo(a):
    checar_cenario(a.cenario)
    P = PASTA3D / a.nome
    if P.exists() and any(P.iterdir()):
        sys.exit(f'Ja existe: {P}')
    P.mkdir(parents=True, exist_ok=True)
    PADRAO.mkdir(parents=True, exist_ok=True)
    for f in ('personagem.json', 'marca.json'):
        src = PADRAO / f if (PADRAO / f).exists() else EXEMPLO / f
        shutil.copy2(src, P / f)
    for f in ('logo.png', 'logo.jpg', 'ajudante-logo.svg'):
        if (PADRAO / f).exists(): shutil.copy2(PADRAO / f, P / f)
    rot = ler(EXEMPLO / 'roteiro.json'); rot['cenario'] = a.cenario
    gravar(P / 'roteiro.json', rot)
    print('ok', P)
    print('Edite roteiro.json (falas), personagem.json (aparência + voz) e marca.json (ajudante, CTA).')
    print(f'Para reaproveitar personagem/marca nos próximos vídeos, copie os dois para {PADRAO}')


def vozes(a):
    cmd = [sys.executable, AQUI / 'vozes3d.py', pasta_video(a.pasta)]
    if a.estimar: cmd.append('--estimar')
    if a.so_tempo: cmd.append('--so-tempo')
    if a.so: cmd += ['--so', a.so]
    rodar(cmd)


def folha(imgs, destino, rotulos=None, colunas=None, largura=300):
    from PIL import Image, ImageDraw, ImageFont, ImageStat
    ims = [Image.open(p).convert('RGB') for p in imgs]
    n = len(ims); col = colunas or min(n, 6); lin = (n + col - 1) // col
    h = int(largura * 1920 / 1080); top = 34 if rotulos else 0
    sheet = Image.new('RGB', (col * largura, lin * (h + top)), (16, 16, 18))
    dr = ImageDraw.Draw(sheet)
    try: fonte = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 18)
    except Exception: fonte = ImageFont.load_default()
    escuros = []
    for i, im in enumerate(ims):
        x, y = (i % col) * largura, (i // col) * (h + top)
        sheet.paste(im.resize((largura, h)), (x, y + top))
        if rotulos: dr.text((x + 8, y + 8), rotulos[i], fill=(235, 235, 235), font=fonte)
        if ImageStat.Stat(im.convert('L')).mean[0] < 20: escuros.append(Path(imgs[i]).name)
    sheet.save(destino, quality=88)
    if escuros: print('ATENCAO: imagens escuras (brilho < 20):', ', '.join(escuros), '(normal so no cartao final; nas outras, olhe a imagem)')
    print('folha:', destino)


def render(args, tentativas=4):
    """Chama o render.mjs; se a saida falar em Context Lost e nao terminar, roda de novo."""
    for k in range(tentativas):
        r = subprocess.run([node(), MOTOR / 'render.mjs', *map(str, args)], capture_output=True, text=True)
        sys.stdout.write('\n'.join(l for l in r.stdout.splitlines() if not l.startswith('[pagina]') or 'erro' in l.lower()) + '\n')
        if r.returncode == 0:
            return r.stdout
        print(f'render falhou (tentativa {k + 1}): {r.stderr[-300:]}')
        time.sleep(2)
    sys.exit('Render falhou 4 vezes. Feche programas pesados (navegador com muitas abas) e tente de novo.')


def previa(a):
    checar_cenario(a.cenario)
    P = pasta_video(a.pasta)
    if not (P / 'tempo.json').exists():
        rodar([sys.executable, AQUI / 'vozes3d.py', P, '--estimar'])
    d = P / 'previa'
    if d.exists():
        for f in d.glob('t_*.jpg'): f.unlink()
    extra = (['--cenario', a.cenario] if a.cenario else []) + (['--plano', a.plano] if a.plano else [])
    outp = render([*extra, P, 'previa', *a.tempos])
    planos = {}
    for ln in outp.splitlines():
        if ln.startswith('planos:'):
            for seg in ln[7:].split('|'):
                ab, nome = seg.strip().split(' ')
                planos[float(ab.split('-')[0])] = nome
    imgs = sorted(d.glob('t_*.jpg'), key=lambda p: float(p.stem[2:]))
    folha(imgs, d / 'folha.jpg', [f'{float(p.stem[2:]):.1f} s' for p in imgs])


def retrato(a):
    P = pasta_video(a.pasta)
    for pl in ('rosto', 'frente'):
        render(['--plano', pl, '--semtexto', '--saida', f'retrato_{pl}', P, 'previa', '0.2'])
    imgs = [P / 'previa' / 'retrato_rosto_0.20.jpg', P / 'previa' / 'retrato_frente_0.20.jpg']
    folha(imgs, P / 'previa' / 'retrato.jpg', ['rosto', 'frente'])


def cenarios(a):
    base = PASTA3D / '_cenarios'; base.mkdir(parents=True, exist_ok=True)
    for f in ('personagem.json', 'marca.json'):
        src = Path(a.pasta) / f if a.pasta else (PADRAO / f if (PADRAO / f).exists() else EXEMPLO / f)
        shutil.copy2(src, base / f)
    for f in ('tempo.json', 'roteiro.json'):
        if (base / f).exists(): (base / f).unlink()
    imgs, rot = [], []
    lista = a.so.split(',') if a.so else todos_cenarios()
    for c in lista: checar_cenario(c)
    for c in lista:
        for pl, t in (('medio', 1.5), ('holograma', 4.4), ('frente', 4.4), ('rosto', 1.5)):
            render(['--cenario', c, '--plano', pl, '--semtexto', '--saida', f'{c}_{pl}', base, 'previa', t])
            imgs.append(base / 'previa' / f'{c}_{pl}_{t:.2f}.jpg'); rot.append(f'{c} / {pl}')
    destino = Path(a.saida) if a.saida else base / 'cenarios-3d.jpg'
    destino.parent.mkdir(parents=True, exist_ok=True)
    folha(imgs, destino, rot, colunas=4, largura=270)


def video(a):
    P = pasta_video(a.pasta)
    T = ler(P / 'tempo.json')
    if not T or T.get('estimado'):
        sys.exit('Gere as vozes antes do video final: modo3d.py vozes <pasta>')
    print(f'Video de {T["duracao"]:.1f} s. No Mac comum leva ~{max(1, round(T["duracao"] * 0.5))} a {max(2, round(T["duracao"]))} min (3D é pesado).')
    t0 = time.time()
    variantes = ['reels']  # o Short do YouTube (variante única do motor)
    for v in variantes:
        render([P, 'video', v])
    t1 = time.time()
    rodar([sys.executable, AQUI / 'sound.py', P])
    for v in variantes:
        rodar([sys.executable, AQUI / 'finalize.py', P, v])
    print(f'tempo total: {(time.time() - t0) / 60:.1f} min (render das imagens {(t1 - t0) / 60:.1f} min)')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest='cmd', required=True)
    sp.add_parser('preparar')
    x = sp.add_parser('novo'); x.add_argument('nome'); x.add_argument('--cenario', default='escritorio')
    x = sp.add_parser('vozes'); x.add_argument('pasta'); x.add_argument('--estimar', action='store_true'); x.add_argument('--so-tempo', action='store_true'); x.add_argument('--so')
    x = sp.add_parser('previa'); x.add_argument('pasta'); x.add_argument('tempos', nargs='*'); x.add_argument('--cenario'); x.add_argument('--plano')
    x = sp.add_parser('retrato'); x.add_argument('pasta')
    x = sp.add_parser('cenarios'); x.add_argument('--saida'); x.add_argument('--so'); x.add_argument('--pasta')
    x = sp.add_parser('video'); x.add_argument('pasta')
    a = ap.parse_args()
    if MOTOR.exists():   # skill atualizada? leva o motor novo (e os cenarios do usuário) pra cópia instalada
        sincronizar_motor()
    globals()[a.cmd](a)
