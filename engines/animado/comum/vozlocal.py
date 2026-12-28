"""Voz dos 4 modos: fala gerada no Voice Studio deste PC (skill voz, tools/voz.mjs, API local) e o tempo
de cada palavra tirado do próprio áudio pelo Whisper local (faster-whisper). Nenhuma API na nuvem.

  PY comum/vozlocal.py falar <texto.txt> <saida.wav> [--voz <id>] [--estilo "..."] [--velocidade 1.0]
  PY comum/vozlocal.py palavras <audio> [--texto roteiro.txt] [--saida words.json]
      -> [{"w": palavra, "s": início, "e": fim}, ...] com a grafia do roteiro (quando --texto vem)
  PY comum/vozlocal.py conferir <audio> <roteiro.txt>
      -> o que o Whisper ouviu, palavra a palavra, comparado com o roteiro (nome, número ou sigla lido errado)

Como módulo: falar(), palavras(), letras(), conferir(), voz_padrao().

Voz (nesta ordem): --voz / argumento, a do projeto (mascote.json, personagem.json...), VOZ_VOICESTUDIO, e a linha
"- Voz (Voice Studio): <id>" do canal.md da pasta de trabalho. Estilo e engine: "- Estilo da voz:" e "- Engine da voz:".
Código de saída 4 = Voice Studio fechado (abra o app e rode de novo).
"""
import difflib, json, os, re, shutil, subprocess, sys, tempfile, unicodedata
from pathlib import Path

AQUI = Path(__file__).resolve().parent
SKILL = AQUI.parent
RAIZ = Path(os.environ.get('MASCOTE_PASTA') or os.path.expanduser('~/Documents/Mascote'))
MODELO_WHISPER = os.environ.get('WHISPER_MODELO', 'small')


# ---------- Voice Studio (sempre pelo voz.mjs da skill voz) ----------

def voz_mjs():
    cands = [os.environ.get('FREE_VOICE_DIR')] if os.environ.get('FREE_VOICE_DIR') else []
    cands += [SKILL.parents[1] / 'skills' / 'voz',                              # skill voz, ao lado (repositório skills/, ~/.claude/skills/ ou ~/.agents/skills/)
              SKILL.parent / 'free-voice',                       # nome antigo da skill voz
              Path.home() / '.claude' / 'skills' / 'voz',        # Claude Code
              Path.home() / '.agents' / 'skills' / 'voz']        # Codex
    for c in cands:
        f = Path(c) / 'tools' / 'voz.mjs'
        if f.exists():
            return f
    sys.exit('Não achei a skill voz (tools/voz.mjs). Instale-a ao lado desta ou defina FREE_VOICE_DIR.')


def canal_md():
    """Campos do canal.md da pasta de trabalho (voz, estilo e engine escolhidos uma vez para o canal)."""
    f = RAIZ / 'canal.md'
    out = {}
    if f.exists():
        for ln in f.read_text(encoding='utf-8').splitlines():
            m = re.match(r'\s*[-*]\s*(Voz \(Voice Studio\)|Estilo da voz|Engine da voz)\s*:\s*(.+)', ln)
            if m:
                out[m.group(1)] = m.group(2).strip().strip('`')
    return out


def voz_padrao(do_projeto=None):
    return do_projeto or os.environ.get('VOZ_VOICESTUDIO') or canal_md().get('Voz (Voice Studio)') or None


def limpar_fala(texto):
    """Tira o que o Voice Studio leria em voz alta: [direções], *destaques*, # e < >."""
    t = re.sub(r'\[[^\]]*\]', ' ', texto)
    t = re.sub(r'[*#<>_]', '', t)
    return ' '.join(t.split())


def falar(texto, destino, voz=None, estilo=None, velocidade=None, modelo=None, idioma='pt'):
    """Gera destino (.wav) no Voice Studio. Devolve o caminho."""
    destino = Path(destino)
    destino.parent.mkdir(parents=True, exist_ok=True)
    c = canal_md()
    voz = voz_padrao(voz)
    estilo = estilo if estilo is not None else c.get('Estilo da voz')
    modelo = modelo or c.get('Engine da voz')
    with tempfile.TemporaryDirectory() as tmp:
        txt = Path(tmp) / 'fala.txt'
        txt.write_text(limpar_fala(texto), encoding='utf-8')
        saida = destino if destino.suffix.lower() == '.wav' else Path(tmp) / 'fala.wav'
        cmd = [shutil.which('node') or 'node', str(voz_mjs()), 'gerar', str(txt), str(saida), '--idioma', idioma, '--pausa', '0']  # uma fala por linha; os modos já cuidam das pausas
        if voz: cmd += ['--voz', voz]
        if estilo: cmd += ['--estilo', estilo]
        if modelo: cmd += ['--modelo', modelo]
        if velocidade: cmd += ['--velocidade', str(velocidade)]
        r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
        if r.returncode:
            print((r.stdout + r.stderr).strip()[-1200:], file=sys.stderr)
            sys.exit(4 if r.returncode == 4 else 1)
        if saida != destino:
            subprocess.run([shutil.which('ffmpeg') or 'ffmpeg', '-y', '-loglevel', 'error', '-i', str(saida), str(destino)], check=True)
    if not voz:
        print('AVISO: sem voz escolhida, saiu a voz padrão do Voice Studio. Escolha uma (voz.mjs vozes) e grave no canal.md.')
    return destino


# ---------- Whisper local: o tempo de cada palavra ----------

def _pcm16k(audio):
    import numpy as np
    raw = subprocess.run([shutil.which('ffmpeg') or 'ffmpeg', '-v', 'error', '-i', str(audio), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


_modelo = None


def ouvir(audio, idioma='pt'):
    """O que o Whisper ouviu: [{'w', 's', 'e'}] no tempo do arquivo."""
    global _modelo
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        sys.exit('Falta o faster-whisper no Python da skill. Rode: py comum/preparar.py (Windows) ou python3 comum/preparar.py')
    if _modelo is None:
        _modelo = WhisperModel(MODELO_WHISPER, device='cpu', compute_type='int8')
    segs, _ = _modelo.transcribe(_pcm16k(audio), language=idioma, word_timestamps=True, vad_filter=False, beam_size=5)
    return [{'w': w.word.strip(), 's': round(w.start, 3), 'e': round(w.end, 3)} for s in segs for w in (s.words or []) if w.word.strip()]


def _norm(w):
    return ''.join(c for c in unicodedata.normalize('NFD', w.lower()) if c.isalnum())


def alinhar(texto, ouvidas):
    """Palavras do roteiro com o tempo das ouvidas. Iguais levam o próprio tempo; trechos diferentes
    ("trinta" x "30", "Clód" x "Claude") dividem o tempo do trecho ouvido; sobras são espalhadas entre os vizinhos."""
    tela = [w for w in limpar_fala(texto).split() if _norm(w)]
    if not ouvidas:
        return []
    sm = difflib.SequenceMatcher(a=[_norm(o['w']) for o in ouvidas], b=[_norm(w) for w in tela], autojunk=False)
    out = []
    for op, a0, a1, b0, b1 in sm.get_opcodes():
        if b1 == b0:
            continue
        if op == 'equal':
            out += [{'w': tela[b0 + i], 's': ouvidas[a0 + i]['s'], 'e': ouvidas[a0 + i]['e']} for i in range(b1 - b0)]
            continue
        if a1 > a0:
            ini, fim = ouvidas[a0]['s'], ouvidas[a1 - 1]['e']
        else:
            ini = out[-1]['e'] if out else ouvidas[0]['s']
            fim = ouvidas[a0]['s'] if a0 < len(ouvidas) else ini
        # peso pelo tamanho da palavra
        pesos = [len(_norm(w)) + 1 for w in tela[b0:b1]]
        tot, t = sum(pesos), ini
        for w, p in zip(tela[b0:b1], pesos):
            d = (fim - ini) * p / tot
            out.append({'w': w, 's': round(t, 3), 'e': round(t + d, 3)})
            t += d
    return out


def palavras(audio, texto=None, idioma='pt'):
    ouvidas = ouvir(audio, idioma)
    return alinhar(texto, ouvidas) if texto else ouvidas


def letras(ws):
    """Tempo de cada letra (pro lip sync), espalhado dentro de cada palavra; espaço entre palavras."""
    out = []
    for i, w in enumerate(ws):
        n = max(1, len(w['w']))
        d = (w['e'] - w['s']) / n
        for k, ch in enumerate(w['w']):
            out.append([ch, round(w['s'] + k * d, 4), round(w['s'] + (k + 1) * d, 4)])
        if i + 1 < len(ws):
            out.append([' ', round(w['e'], 4), round(max(w['e'], ws[i + 1]['s']), 4)])
    return out


def conferir(audio, texto, idioma='pt'):
    """Diferenças entre o roteiro e o que o Whisper ouviu. Devolve a lista de trechos diferentes."""
    ouvidas = ouvir(audio, idioma)
    a = [w for w in limpar_fala(texto).split() if _norm(w)]
    b = [o['w'] for o in ouvidas]
    sm = difflib.SequenceMatcher(a=[_norm(x) for x in a], b=[_norm(x) for x in b], autojunk=False)
    difs = []
    iguais = {('pra', 'para'), ('pro', 'para o'), ('ta', 'esta'), ('to', 'estou'), ('ce', 'voce')}
    for op, a0, a1, b0, b1 in sm.get_opcodes():
        ouv = ' '.join(b[b0:b1])
        if op == 'replace' and re.fullmatch(r'[\d.,%\s]+', ouv):
            continue  # número por extenso no roteiro, algarismo no Whisper: normal
        if op == 'replace' and (_norm(' '.join(a[a0:a1])), ' '.join(_norm(x) for x in b[b0:b1])) in iguais:
            continue
        if op != 'equal':
            t = ouvidas[b0]['s'] if b0 < len(ouvidas) else (ouvidas[-1]['e'] if ouvidas else 0)
            difs.append({'tempo': round(t, 2), 'roteiro': ' '.join(a[a0:a1]), 'ouvido': ' '.join(b[b0:b1])})
    return ' '.join(b), difs


def main():
    import argparse
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest='cmd', required=True)
    x = sp.add_parser('falar'); x.add_argument('texto'); x.add_argument('saida')
    x.add_argument('--voz'); x.add_argument('--estilo'); x.add_argument('--velocidade'); x.add_argument('--modelo')
    x = sp.add_parser('palavras'); x.add_argument('audio'); x.add_argument('--texto'); x.add_argument('--saida')
    x = sp.add_parser('conferir'); x.add_argument('audio'); x.add_argument('texto')
    a = ap.parse_args()
    if a.cmd == 'falar':
        out = falar(Path(a.texto).read_text(encoding='utf-8'), a.saida, a.voz, a.estilo, a.velocidade, a.modelo)
        print('ok:', out)
    elif a.cmd == 'palavras':
        ws = palavras(a.audio, Path(a.texto).read_text(encoding='utf-8') if a.texto else None)
        j = json.dumps(ws, ensure_ascii=False)
        if a.saida:
            Path(a.saida).write_text(j, encoding='utf-8'); print(f'ok: {len(ws)} palavras -> {a.saida}')
        else:
            print(j)
    else:
        ouvido, difs = conferir(a.audio, Path(a.texto).read_text(encoding='utf-8'))
        print('Ouvido:', ouvido)
        if not difs:
            print('OK: o áudio bate com o roteiro.')
        for d in difs:
            print(f"  {d['tempo']:6.2f}s  roteiro: {d['roteiro'] or '(nada)'!r:40}  ouvido: {d['ouvido'] or '(nada)'!r}")
        if difs:
            print('Grafia fonética que volta escrita do jeito certo ("Clód" x "Claude") quer dizer que a voz acertou. '
                  'Nome, sigla ou palavra do CTA trocada: ajuste a grafia falada e gere de novo.')


if __name__ == '__main__':
    main()
