"""Coisas que todos os scripts usam: pastas do projeto, .env (só chaves de IMAGEM; voz é o Voice Studio), config do mascote, ffmpeg/npx."""
import json, os, shutil, subprocess, sys, warnings
warnings.filterwarnings("ignore", message=".*OpenSSL.*")
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent         # pasta da skill (comum/, avatarzinho/, desenhado/...). Pode ser só leitura.
DADOS = Path(os.path.expanduser('~/.video-skills'))    # ferramentas, ambiente Python e chaves (.env), fora da skill
# pasta de trabalho do usuário: mascote, reels e vídeos prontos (visível em Documentos)
RAIZ = Path(os.environ.get('MASCOTE_PASTA') or os.path.expanduser('~/Documents/Mascote'))
RAIZ.mkdir(parents=True, exist_ok=True)
os.chdir(RAIZ)                                         # caminhos relativos (mascote/..., reels/...) valem a partir daqui
MASCOTE = RAIZ / 'mascote'
REELS = RAIZ / 'reels'
PRONTOS = RAIZ / 'prontos'
MOLDE = SKILL / 'avatarzinho' / 'molde'
HYPERFRAMES = 'hyperframes@0.8.217'                   # versão fixa (testada); não usar @latest
BG_PADRAO = (243, 237, 223)                           # creme
WIN = os.name == 'nt'

# cópias portáteis instaladas pelo preparar.py entram na frente do PATH
_FERR = DADOS / 'ferramentas'
os.environ['PATH'] = os.pathsep.join([str(_FERR / 'bin'), str(_FERR / 'node' / ('' if WIN else 'bin'))]) + os.pathsep + os.environ.get('PATH', '')


def env():
    """Lê ~/.video-skills/.env (CHAVE=valor). Variável de ambiente já definida tem prioridade."""
    d = {}
    f = DADOS / '.env'
    if f.exists():
        for ln in f.read_text(encoding='utf-8').splitlines():
            ln = ln.strip()
            if not ln or ln.startswith('#') or '=' not in ln:
                continue
            k, v = ln.split('=', 1)
            d[k.strip()] = v.strip().strip('"').strip("'")
    for k in list(d):
        if os.environ.get(k):
            d[k] = os.environ[k]
    for k in ('GEMINI_API_KEY', 'OPENROUTER_API_KEY', 'IMAGEM_MODELO', 'VILAO_API_KEY', 'VILAO_MODELO', 'IMAGEM_PROVEDOR'):
        if os.environ.get(k) and k not in d:
            d[k] = os.environ[k]
    return d


def chave(nome, obrigatoria=True):
    v = env().get(nome, '')
    if obrigatoria and not v:
        sys.exit(f'Falta a chave {nome}. Peça ao usuário e salve com: comum/chaves.py salvar {nome} <chave>')
    return v


def salvar_env(nome, valor):
    DADOS.mkdir(parents=True, exist_ok=True)
    f = DADOS / '.env'
    linhas = f.read_text(encoding='utf-8').splitlines() if f.exists() else []
    feito = False
    for i, ln in enumerate(linhas):
        if ln.split('=', 1)[0].strip() == nome:
            linhas[i] = f'{nome}={valor}'; feito = True
    if not feito:
        linhas.append(f'{nome}={valor}')
    f.write_text('\n'.join(linhas) + '\n', encoding='utf-8')


def cfg():
    """mascote/mascote.json: nome, cor de fundo, voz do Voice Studio (voice_id), velocidade da fala, estilo pixel."""
    f = MASCOTE / 'mascote.json'
    c = {'nome': 'Mascote', 'fundo': list(BG_PADRAO), 'pixel': True, 'velocidade': None,
         'voice_id': '', 'poses': {}}
    if f.exists():
        c.update(json.loads(f.read_text(encoding='utf-8')))
    return c


def salvar_cfg(c):
    MASCOTE.mkdir(parents=True, exist_ok=True)
    (MASCOTE / 'mascote.json').write_text(json.dumps(c, ensure_ascii=False, indent=2), encoding='utf-8')


def exe(nome):
    p = shutil.which(nome)
    if not p:
        sys.exit(f'Não achei o programa "{nome}". Rode: python comum/preparar.py')
    return p


def rodar(args, **kw):
    """Roda um comando mostrando a linha; para tudo se der erro."""
    print('$', ' '.join(str(a) for a in args), flush=True)
    r = subprocess.run([str(a) for a in args], **kw)
    if r.returncode != 0:
        sys.exit(f'Comando falhou (código {r.returncode}).')
    return r


def npx(*args, cwd=None):
    return rodar([exe('npx'), '--yes', HYPERFRAMES, *args], cwd=cwd)


def pasta_reel(arg):
    """Aceita 'reels/01-teste', '01-teste' ou '01'."""
    p = Path(arg)
    if not p.is_absolute():
        p = (RAIZ / arg) if (RAIZ / arg).exists() else REELS / arg
    if not p.exists():
        cands = sorted(REELS.glob(f'{arg}*'))
        if cands:
            p = cands[0]
    if not p.exists():
        sys.exit(f'Não achei a pasta do reel: {arg}')
    return p.resolve()
