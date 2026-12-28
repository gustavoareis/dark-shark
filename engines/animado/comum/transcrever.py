"""Transcreve um áudio/vídeo com o Whisper local (sem API): um vídeo de referência do próprio usuário, ou a narração
gerada, pra conferir palavra por palavra.

  PY comum/transcrever.py referencias/ref.mp4
  PY comum/transcrever.py reels/01-teste/assets/voz.mp3 [--roteiro reels/01-teste/roteiro.txt]

Saída: o texto, trechos de ~5 s com o tempo (pra montar cenas) e o .transcricao.txt ao lado do arquivo.
Com --roteiro, compara com o roteiro e lista o que saiu diferente (nome, sigla ou palavra do CTA lida errado).
O modelo (small, ~460 MB) é baixado na 1ª vez. WHISPER_MODELO=medium deixa mais preciso e mais lento.
"""
import argparse, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from comum import RAIZ
import vozlocal


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('arquivo'); ap.add_argument('--roteiro')
    ap.add_argument('--local', action='store_true', help='(sempre local; aceito por compatibilidade)')
    a = ap.parse_args()
    arq = Path(a.arquivo)
    if not arq.is_absolute(): arq = (RAIZ / arq).resolve()
    ws = vozlocal.ouvir(arq)
    texto = ' '.join(w['w'] for w in ws)
    print(texto)
    linhas, ini, buf = [], None, []
    for w in ws:
        if ini is None: ini = w['s']
        buf.append(w['w'])
        if w['e'] - ini > 5 or w['w'].endswith(('.', '?', '!')):
            linhas.append(f'{ini:6.1f}-{w["e"]:6.1f}  {" ".join(buf)}'); ini, buf = None, []
    if buf: linhas.append(f'{ini or 0:6.1f}-      ...  {" ".join(buf)}')
    out = arq.with_suffix('.transcricao.txt')
    out.write_text(texto + '\n\n' + '\n'.join(linhas), encoding='utf-8')
    print('\n'.join(linhas)); print('salvo:', out)
    if a.roteiro:
        rot = Path(a.roteiro)
        if not rot.is_absolute(): rot = (RAIZ / rot).resolve()
        _, difs = vozlocal.conferir(arq, rot.read_text(encoding='utf-8'))
        print('\nOK: o áudio bate com o roteiro.' if not difs else '\nDiferenças (roteiro x ouvido):')
        for d in difs:
            print(f"  {d['tempo']:6.2f}s  {d['roteiro'] or '(nada)'!r}  x  {d['ouvido'] or '(nada)'!r}")
        if difs:
            print('Grafia fonética que volta escrita do jeito certo ("Clód" x "Claude") quer dizer que a voz acertou. '
                  'Olhe nome trocado, palavra do CTA e palavra que sumiu.')


if __name__ == '__main__':
    main()
