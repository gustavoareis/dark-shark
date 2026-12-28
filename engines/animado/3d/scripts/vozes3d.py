"""Vozes do modo 3D no Voice Studio deste PC (uma fala = um arquivo) e linha do tempo pelas durações reais.

  python vozes3d.py <pasta-do-video>             -> voices/fala_01.mp3 ... + tempo.json  (precisa do Voice Studio aberto)
  python vozes3d.py <pasta-do-video> --estimar   -> só tempo.json estimado (sem voz), pra prévia antes de gerar
  python vozes3d.py <pasta-do-video> --so-tempo  -> refaz tempo.json com as vozes já geradas (mudou plano/holograma/pausa)
  python vozes3d.py <pasta-do-video> --so 2      -> regera só a fala 2

Lê roteiro.json (falas), personagem.json ("voz" = id da voz da pessoa no Voice Studio) e marca.json (ajudante.voz).
Opções em roteiro.json -> "vozes": {"velocidade": 1.05, "estilo": "...", "estilo_ajudante": "..."} (velocidade e estilo do Voice Studio)
Cada fala pode ter "falado": grafia fonética só pra voz (ex.: "Clód"); na tela vai o "texto".
O tempo de cada palavra vem do próprio áudio (Whisper local, comum/vozlocal.py da skill).
"""
import argparse, json, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from comum3d import exe, rodar, pasta_video, ler, gravar
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'comum'))
import vozlocal  # noqa: E402

INICIO = 0.35        # silencio antes da 1a fala
PAUSA = 0.28         # entre falas da mesma pessoa
PAUSA_TROCA = 0.38   # quando muda quem fala
CARTAO_DEPOIS = 0.9  # da ultima fala ate o cartao final
CARTAO_DUR = 2.8     # duracao do cartao final


def tts(texto, voz, cfg, destino, quem='pessoa'):
    """Gera a fala no Voice Studio, grava destino (.mp3) e destino.json com o tempo de cada palavra."""
    bruto = destino.with_suffix('.orig.wav')
    estilo = cfg.get('estilo_ajudante' if quem == 'ajudante' else 'estilo')
    vozlocal.falar(texto, bruto, voz=voz, estilo=estilo, velocidade=cfg.get('velocidade'))
    rodar([exe('ffmpeg'), '-y', '-loglevel', 'error', '-i', bruto, '-ar', '44100', '-b:a', '192k', destino])
    palavras = vozlocal.palavras(bruto, texto)
    bruto.unlink(missing_ok=True)
    destino.with_suffix('.json').write_text(json.dumps(palavras, ensure_ascii=False), encoding='utf-8')
    return palavras


def estimar(texto):
    """Tempo de cada palavra sem API (~15 letras por segundo)."""
    t, out = 0.05, []
    for w in re.sub(r'\[[^\]]*\]', '', texto).split():
        d = max(0.14, len(w) / 15)
        out.append({'w': w, 's': round(t, 3), 'e': round(t + d, 3)})
        t += d + (0.18 if w[-1] in '.,!?;:' else 0.04)
    return out


def legendas(texto_tela, palavras, ini_abs):
    """Quebra o texto da tela em blocos curtos com o tempo das palavras faladas."""
    tela = re.sub(r'\[[^\]]*\]', '', texto_tela).split()
    if not tela or not palavras:
        return []
    M, N = len(palavras), len(tela)
    tempo = [palavras[min(M - 1, round(j * M / N))]['s'] for j in range(N)]
    fim_ult = palavras[-1]['e']
    blocos, cur = [], []
    for j, w in enumerate(tela):
        cur.append(j)
        txt = ' '.join(tela[k] for k in cur)
        quebra = (w[-1] in '.!?' and len(cur) >= 2) or (w[-1] in ',;:' and len(cur) >= 4) or len(cur) >= 6 or len(txt) >= 30
        if quebra:
            blocos.append(cur); cur = []
    if cur:
        if blocos and len(cur) <= 1: blocos[-1] += cur
        else: blocos.append(cur)
    out = []
    for bi, b in enumerate(blocos):
        a = tempo[b[0]]
        e = tempo[blocos[bi + 1][0]] - 0.02 if bi + 1 < len(blocos) else fim_ult + 0.25
        out.append({'ini': round(ini_abs + a, 3), 'fim': round(ini_abs + e, 3), 'texto': ' '.join(tela[k] for k in b)})
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('pasta'); ap.add_argument('--estimar', action='store_true'); ap.add_argument('--so-tempo', action='store_true')
    ap.add_argument('--so', help='numeros das falas a regerar, ex.: 2,3')
    a = ap.parse_args()
    P = pasta_video(a.pasta)
    rot = ler(P / 'roteiro.json')
    if not rot or not rot.get('falas'):
        sys.exit('roteiro.json sem falas.')
    pers = ler(P / 'personagem.json', {}); marca = ler(P / 'marca.json', {})
    cfg = rot.get('vozes', {})
    real = lambda v: v if v and not str(v).startswith('<') else None   # "<id ...>" = campo ainda não preenchido
    vozes = {'pessoa': real(pers.get('voz')) or vozlocal.voz_padrao(), 'ajudante': real((marca.get('ajudante') or {}).get('voz'))}
    V = P / 'voices'; V.mkdir(exist_ok=True)
    so = {int(x) for x in a.so.split(',')} if a.so else None

    falas, cursor, quem_ant = [], INICIO, None
    for i, f in enumerate(rot['falas'], 1):
        quem = f.get('quem', 'pessoa')
        arq = V / f'fala_{i:02d}.mp3'
        if a.estimar:
            pal, audio = estimar(f.get('falado') or f['texto']), None
        elif a.so_tempo or (so and i not in so):
            if not arq.with_suffix('.json').exists():
                sys.exit(f'Falta a voz da fala {i}. Rode sem --so-tempo.')
            pal, audio = json.loads(arq.with_suffix('.json').read_text(encoding='utf-8')), arq
        else:
            if not vozes.get(quem):
                sys.exit(f'Sem voz para "{quem}": preencha "voz" em personagem.json (pessoa) ou ajudante.voz em marca.json '
                         '(ids do Voice Studio: node <voz>/tools/voz.mjs vozes). Use vozes diferentes pros dois.')
            print(f'fala {i} ({quem}): gerando voz...')
            pal, audio = tts(f.get('falado') or f['texto'], vozes[quem], cfg, arq, quem), arq
        if not pal:
            sys.exit(f'A fala {i} voltou sem palavras. Confira o texto.')
        if quem_ant is not None:
            cursor += f.get('pausa_antes', PAUSA_TROCA if quem != quem_ant else PAUSA)
        inicio_audio = cursor - pal[0]['s']
        ini, fim = cursor, inicio_audio + pal[-1]['e']
        item = {'quem': quem, 'ini': round(ini, 3), 'fim': round(fim, 3),
                'arquivo': f'voices/{arq.name}' if audio else None, 'inicio_audio': round(inicio_audio, 3),
                'palavras': [{'w': w['w'], 's': round(inicio_audio + w['s'], 3), 'e': round(inicio_audio + w['e'], 3)} for w in pal],
                'legendas': legendas(f['texto'], pal, inicio_audio)}
        h = f.get('holograma')
        if h and h.get('tipo') == 'lista' and h.get('itens'):
            n = min(4, len(h['itens'])); d = fim - ini
            item['itens'] = [round(ini + d * (0.25 + 0.6 * (k / max(1, n - 1) if n > 1 else 0.5)), 3) for k in range(n)]
            item['fim_lista'] = round(item['itens'][-1] + 0.4, 3)
        falas.append(item)
        cursor, quem_ant = fim, quem

    cartao = cursor + CARTAO_DEPOIS
    pulos = [round(f['ini'] - 0.06, 3) for f in falas if f['quem'] == 'ajudante']
    tempo = {'estimado': bool(a.estimar), 'cenario': rot.get('cenario', 'escritorio'), 'duracao': round(cartao + CARTAO_DUR, 2),
             'cartao': round(cartao, 3), 'pulos': pulos, 'falas': falas}
    gravar(P / 'tempo.json', tempo)
    falado = falas[-1]['fim']
    print(f'ok tempo.json: {len(falas)} falas, {falado:.1f} s falados, video de {tempo["duracao"]:.1f} s'
          + (' (ESTIMADO, sem voz)' if a.estimar else ''))
    if falado > 42:
        print('AVISO: passou de 40 s de fala. No 3D cada minuto leva ~30 min de render num PC sem placa boa: corte o roteiro.')


if __name__ == '__main__':
    main()
