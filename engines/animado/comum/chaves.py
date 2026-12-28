"""Confere as chaves de IMAGEM (só o avatarzinho usa) sem mostrar o valor e o Voice Studio (voz de todos os modos).
  PY comum/chaves.py                         -> testa o Voice Studio e as chaves
  PY comum/chaves.py salvar NOME <chave>     -> guarda em ~/.video-skills/.env (NOME: OPENROUTER_API_KEY, GEMINI_API_KEY, VILAO_API_KEY, IMAGEM_PROVEDOR)
Voz: nenhuma chave. Sai sempre do Voice Studio deste PC (skill voz)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from comum import DADOS, env, salvar_env

import json, shutil, subprocess, urllib.request, urllib.error


class _R:  # resposta mínima (sem depender do requests: funciona até antes do preparar.py)
    def __init__(self, code, text): self.status_code, self.text = code, text
    def json(self): return json.loads(self.text or '{}')


def _get(url, headers):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as r:
            return _R(r.status, r.read().decode('utf-8', 'replace'))
    except urllib.error.HTTPError as e:
        return _R(e.code, e.read().decode('utf-8', 'replace'))
    except Exception:  # Python sem certificados (Mac): usa o curl do sistema
        if not shutil.which('curl'):
            raise
        cmd = ['curl', '-s', '-w', '\n%{http_code}', url]
        for k, v in headers.items(): cmd += ['-H', f'{k}: {v}']
        out = subprocess.run(cmd, capture_output=True, text=True).stdout.rsplit('\n', 1)
        return _R(int(out[-1] or 0), out[0] if len(out) > 1 else '')


class requests:  # noqa: N801
    get = staticmethod(lambda url, headers=None, timeout=30: _get(url, headers or {}))

if len(sys.argv) == 4 and sys.argv[1] == 'salvar':
    salvar_env(sys.argv[2], sys.argv[3].strip())
    print('chave salva:', sys.argv[2]); sys.exit(0)
e = env()
ok = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from vozlocal import voz_mjs  # noqa: E402
_vs = subprocess.run([shutil.which('node') or 'node', str(voz_mjs()), 'saude'], capture_output=True, text=True, encoding='utf-8', errors='replace')
print('OK     Voice Studio (voz)' if _vs.returncode == 0 else 'FALTA  Voice Studio fechado: abra o app neste PC (a voz de todos os modos sai dele)')
ok &= _vs.returncode == 0

g, o = e.get('GEMINI_API_KEY', ''), e.get('OPENROUTER_API_KEY', '')
if o:
    r = requests.get('https://openrouter.ai/api/v1/credits', headers={'Authorization': f'Bearer {o}'}, timeout=30)
    if r.status_code == 200:
        d = r.json().get('data', {}); saldo = (d.get('total_credits') or 0) - (d.get('total_usage') or 0)
        print(f'OK     OpenRouter (saldo US$ {saldo:.2f}; cada avatar ~US$ 1,30)' if saldo > 1.5 else
              f'AVISO  OpenRouter com saldo US$ {saldo:.2f}: precisa ter MAIS de US$ 1 pra gerar imagem. Recarregue por Pix em openrouter.ai/settings/credits')
    else:
        print(f'ERRO   OpenRouter ({r.status_code}): {r.text[:160]}'); ok = False
elif g:
    r = requests.get('https://generativelanguage.googleapis.com/v1beta/models', headers={'x-goog-api-key': g}, timeout=30)
    print('OK     Google AI Studio (lembre: imagem exige faturamento ativo no projeto da chave)' if r.status_code == 200
          else f'ERRO   Google AI Studio ({r.status_code}): {r.text[:160]}')
    ok &= r.status_code == 200
elif e.get('IMAGEM_PROVEDOR', '').lower() == 'chatgpt':
    print('OK     imagens pelo motor do próprio ChatGPT (sem chave)')
else:
    print('AVISO  sem chave de imagem (só o avatarzinho precisa): salve OPENROUTER_API_KEY, ou crie o mascote de graça no site do Gemini (avatarzinho/MODO.md, passo 3-gemini)')
v = e.get('VILAO_API_KEY', '')
if v:
    r = requests.get('https://api.vilao.ai/v1/models', headers={'Authorization': f'Bearer {v}'}, timeout=30)
    tem = r.status_code == 200 and any(m.get('id') == 'gpt-image-2' for m in r.json().get('data', []))
    print('OK     ViLao (gpt-image-2 pras bocas e expressões)' if tem else f'ERRO   ViLao ({r.status_code}): chave sem o modelo gpt-image-2 assinado')
sys.exit(0 if ok else 1)
