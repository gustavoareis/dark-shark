"""Gera ou edita uma imagem com o Nano Banana (Gemini) e salva em PNG.

Uso:
  python avatarzinho/scripts/imagem.py --prompt "..." --out mascote/base_bruta.png [--ref foto.png ...] [--tamanho 1K|2K]

Provedor (no .env), na ordem:
  IMAGEM_PROVEDOR=chatgpt -> MOTOR DO PRÓPRIO CHATGPT (app ChatGPT/Codex, sem chave): o script grava o pedido em
                             <saida>.prompt.txt e sai com código 3; o assistente gera a imagem com a SUA ferramenta de
                             imagem (anexando as referências listadas), salva exatamente em <saida> e roda o comando de novo.
  OPENROUTER_API_KEY      -> PADRÃO RECOMENDADO: Gemini 3.1 Flash Image pelo OpenRouter (aceita Pix, ~US$ 1,30 por avatar).
                             Precisa ter MAIS de US$ 1 de saldo para gerar imagem.
  GEMINI_API_KEY          -> mesmo modelo direto no Google AI Studio (precisa de faturamento com crédito).
  VILAO_API_KEY           -> só se IMAGEM_PROVEDOR=vilao (gpt-image-2; traço diferente do Gemini).
  nenhuma                 -> modo manual (igual ao motor do ChatGPT, mas quem gera é o usuário).
IMAGEM_MODELO no .env troca o modelo (ex.: google/gemini-3-pro-image, mais caro e mais fiel).
Testado 13/11: o Flash Lite e o 2.5 Flash saem mais baratos mas com rosto menos parecido e mais defeito. Use o 3.1 Flash.
"""
import argparse, base64, io, json, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'comum'))  # comum.py, vozlocal.py
from comum import env, RAIZ

import requests
from PIL import Image

PADRAO_GEMINI = 'gemini-3.1-flash-image'
PADRAO_OPENROUTER = 'google/gemini-3.1-flash-image'
PADRAO_VILAO = 'gpt-image-2'
VILAO_URL = 'https://api.vilao.ai/v1'


def _b64(p):
    im = Image.open(p).convert('RGB')
    buf = io.BytesIO(); im.save(buf, 'PNG')
    return base64.b64encode(buf.getvalue()).decode()


def _acha_imagem(j):
    """Procura recursivamente o primeiro base64 de imagem numa resposta JSON (formatos variam por API)."""
    if isinstance(j, dict):
        for k in ('inlineData', 'inline_data'):
            if isinstance(j.get(k), dict) and j[k].get('data'):
                return j[k]['data']
        mt = str(j.get('mime_type') or j.get('mimeType') or '')
        if j.get('data') and (mt.startswith('image') or j.get('type') == 'image'):
            return j['data']
        if isinstance(j.get('b64_json'), str) and j['b64_json']:
            return j['b64_json']
        u = j.get('url') if isinstance(j.get('url'), str) else None
        if u and u.startswith('data:image'):
            return u.split(',', 1)[1]
        for v in j.values():
            r = _acha_imagem(v)
            if r: return r
    elif isinstance(j, list):
        for v in j:
            r = _acha_imagem(v)
            if r: return r
    return None


def gemini(prompt, refs, tamanho, aspecto, key, modelo):
    parts = [{'text': prompt}] + [{'inline_data': {'mime_type': 'image/png', 'data': _b64(r)}} for r in refs]
    url = f'https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent'
    body = {'contents': [{'role': 'user', 'parts': parts}],
            'generationConfig': {'responseModalities': ['TEXT', 'IMAGE'],
                                 'imageConfig': {'aspectRatio': aspecto, 'imageSize': tamanho}}}
    r = requests.post(url, headers={'x-goog-api-key': key}, json=body, timeout=300)
    if r.status_code in (400, 404) and 'imageSize' in r.text:
        body['generationConfig']['imageConfig'].pop('imageSize')      # modelo antigo sem tamanho
        r = requests.post(url, headers={'x-goog-api-key': key}, json=body, timeout=300)
    if r.status_code in (400, 404) and ('not found' in r.text.lower() or 'not supported' in r.text.lower()):
        # API nova (Interactions) — mesmo modelo, outro formato
        inp = [{'type': 'text', 'text': prompt}] + [{'type': 'image', 'mime_type': 'image/png', 'data': _b64(x)} for x in refs]
        r = requests.post('https://generativelanguage.googleapis.com/v1beta/interactions',
                          headers={'x-goog-api-key': key},
                          json={'model': modelo, 'input': inp,
                                'response_format': {'type': 'image', 'aspect_ratio': aspecto, 'image_size': tamanho}},
                          timeout=300)
    return r


def openrouter(prompt, refs, tamanho, aspecto, key, modelo):
    content = [{'type': 'text', 'text': prompt}] + [
        {'type': 'image_url', 'image_url': {'url': 'data:image/png;base64,' + _b64(x)}} for x in refs]
    return requests.post('https://openrouter.ai/api/v1/chat/completions',
                         headers={'Authorization': f'Bearer {key}'},
                         json={'model': modelo, 'modalities': ['image', 'text'],
                               'messages': [{'role': 'user', 'content': content}],
                               'image_config': {'aspect_ratio': aspecto, 'image_size': tamanho}},
                         timeout=300)


class _Resp:
    """Resposta no formato que o gerar() espera (status_code, text, json())."""
    def __init__(self, code, data, text=''):
        self.status_code, self._d, self.text = code, data, text or json.dumps(data)[:600]
    def json(self): return self._d


def vilao(prompt, refs, tamanho, aspecto, key, modelo):
    """ViLao: /v1/images/edits com a(s) imagem(ns) em data URL (texto). A resposta vem em b64_json ou url."""
    imgs = [{'image_url': 'data:image/png;base64,' + _b64(x)} for x in refs]
    size = {'1:1': 'auto', '9:16': '1024x1792', '16:9': '1792x1024'}.get(aspecto, 'auto')
    r = requests.post(VILAO_URL + '/images/edits', headers={'Authorization': f'Bearer {key}'},
                      json={'model': modelo, 'prompt': prompt, 'images': imgs, 'size': size, 'quality': 'high'}, timeout=400)
    if r.status_code != 200:
        return r
    d = r.json()
    try:
        x = d['data'][0]
        if not x.get('b64_json') and x.get('url'):
            x['b64_json'] = base64.b64encode(requests.get(x['url'], timeout=120).content).decode()
    except Exception:
        pass
    return _Resp(200, d)


def _pedido_em(out):
    """Quando o pedido desta saída foi gravado (modo motor). Imagem mais velha que o pedido = imagem antiga, gera de novo."""
    t = Path(out).with_suffix('.prompt.txt')
    return t.stat().st_mtime if t.exists() else 0


def gerar(prompt, out, refs=(), tamanho='1K', aspecto='1:1', tentativas=5):
    e = env()
    out = Path(out); out.parent.mkdir(parents=True, exist_ok=True)
    prov = e.get('IMAGEM_PROVEDOR', '').lower()
    if prov in ('chatgpt', 'motor', 'manual') or not (e.get('OPENROUTER_API_KEY') or e.get('GEMINI_API_KEY') or e.get('VILAO_API_KEY')):
        if out.exists() and out.stat().st_mtime >= _pedido_em(out):
            print('ok (já gerada)', out, flush=True); return out
        txt = out.with_suffix('.prompt.txt')
        txt.write_text(prompt + '\n', encoding='utf-8')
        refs_txt = ', '.join(str(Path(r).resolve()) for r in refs) or 'nenhuma'
        print(f'GERAR IMAGEM: saida={out.resolve()} | referencias (anexar nesta ordem)={refs_txt} | pedido={txt.resolve()} | '
              f'tamanho={tamanho} aspecto={aspecto}', flush=True)
        sys.exit(3)
    if prov == 'vilao' and e.get('VILAO_API_KEY') and refs:
        f, key, modelo = vilao, e['VILAO_API_KEY'], e.get('VILAO_MODELO') or PADRAO_VILAO
    elif e.get('OPENROUTER_API_KEY'):
        m = e.get('IMAGEM_MODELO') or PADRAO_OPENROUTER
        f, key, modelo = openrouter, e['OPENROUTER_API_KEY'], m if '/' in m else 'google/' + m
    elif e.get('GEMINI_API_KEY'):
        m = e.get('IMAGEM_MODELO') or PADRAO_GEMINI
        f, key, modelo = gemini, e['GEMINI_API_KEY'], m.split('/')[-1]
    else:
        f, key, modelo = vilao, e['VILAO_API_KEY'], e.get('VILAO_MODELO') or PADRAO_VILAO
    for k in range(tentativas):
        r = f(prompt, list(refs), tamanho, aspecto, key, modelo)
        if r.status_code == 200:
            d = _acha_imagem(r.json())
            if d:
                Image.open(io.BytesIO(base64.b64decode(d))).convert('RGB').save(out)
                print('ok', out, Image.open(out).size, flush=True)
                return out
            print('resposta sem imagem (tentando de novo):', json.dumps(r.json(), ensure_ascii=False)[:300])
        else:
            print('erro', r.status_code, r.text[:400])
            if r.status_code in (401, 402, 403):
                sys.exit('Chave recusada ou sem saldo. No OpenRouter, a conta precisa de MAIS de US$ 1 de saldo para gerar imagem (recarga por Pix em openrouter.ai/settings/credits). Confira também a chave no .env.')
        time.sleep(8 * (k + 1))   # 502/503 do provedor costuma passar em segundos
    sys.exit(f'Não consegui gerar {out} depois de {tentativas} tentativas.')


if __name__ == '__main__':
    a = argparse.ArgumentParser()
    a.add_argument('--prompt', required=True)
    a.add_argument('--out', required=True)
    a.add_argument('--ref', action='append', default=[])
    a.add_argument('--tamanho', default='1K')
    a.add_argument('--aspecto', default='1:1')
    x = a.parse_args()
    gerar(x.prompt, RAIZ / x.out if not Path(x.out).is_absolute() else x.out,
          [RAIZ / r if not Path(r).is_absolute() else r for r in x.ref], x.tamanho, x.aspecto)
