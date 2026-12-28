"""Monta o index.html do reel (HyperFrames) a partir de reels/NN/cenas.json + a narração + as poses do mascote.

  python avatarzinho/scripts/montar.py reels/01-teste

Precisa ter rodado antes: comum/voz.py falar reels/01-teste  (gera work/words.json, work/align.json, work/voz.raw)

Estilo "interativo" (aprovado): troca de pose a cada 1-2 s com blur/squash, boneco anda e sai pela borda antes do CTA,
fundo vira vermelho em círculo nas cenas marcadas, título entra palavra a palavra PRESO na fala com a palavra-chave
em serifa itálica colorida, header "// NN — tema" + contador que embaralha antes de travar, e a legenda da narração
(sempre ligada) em grupos curtos sobre o corpo do boneco, com a palavra falada acesa.

Formato do cenas.json (exemplo completo em avatarzinho/exemplo/reel/cenas.json):
{
  "header": {"tag": "// 01 — mascote", "contador": {"rotulo": "VIEWS", "valor": "2,1M", "em": "milhões"}},
  "fonetica": {"Claude": "Clód"},        # palavra da tela -> como ficou escrita no roteiro falado
  "cenas": [
    {"em": "Esse",                       # palavra (ou trecho) falada onde a cena começa; a 1ª cena começa em 0
     "titulo": "Esse *mascote* | fala sozinho",   # | quebra linha, *...* = palavra-chave colorida
     "poses": [4, 1],                    # poses do mascote (números de mascote/poses); o resto é preenchido sozinho
     "fundo": "creme",                   # ou "vermelho" (clímax/alerta)
     "card": {"tipo": "numero", ...}}    # tipos: numero, janela, lista, chat, chip, inscrever, imagem, fluxo, html
  ]
}
Todo campo "em" aceita texto (procura a palavra falada a partir do início da cena) ou número (índice em words.json).
"""
import html as H, json, math, re, shutil, sys, unicodedata
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'comum'))  # comum.py, vozlocal.py
from comum import MASCOTE, MOLDE, HYPERFRAMES, cfg, pasta_reel

import numpy as np

FPS = 30


def norm(s):
    s = unicodedata.normalize('NFD', str(s).lower())
    return re.sub(r'[^a-z0-9]', '', ''.join(c for c in s if unicodedata.category(c) != 'Mn'))


class Fala:
    def __init__(self, words, fonetica=None):
        self.W = words
        self.N = [norm(w['w']) for w in words]
        # grafia da tela -> grafia falada (ex.: {"Claude": "Clód"}), pra achar a palavra mesmo escrita diferente
        self.fon = {norm(k): norm(v.split()[0]) for k, v in (fonetica or {}).items()}

    def acha(self, ref, de=0, ate=None):
        """Índice da palavra falada que bate com ref (texto de 1+ palavras ou número), a partir de 'de'."""
        if ref is None: return None
        if isinstance(ref, int): return ref
        alvo = [self.fon.get(norm(x), norm(x)) for x in str(ref).split() if norm(x)]
        if not alvo: return None
        ate = len(self.N) if ate is None else ate
        for i in range(de, ate):
            if all(i + k < len(self.N) and (self.N[i + k] == a or (len(a) > 3 and self.N[i + k].startswith(a)))
                   for k, a in enumerate(alvo)):
                return i
        return None

    def t(self, i, d=0.0):
        return round(self.W[i]['s'] + d, 3)


def type_html(id_, text, cls='typed'):
    return f'<span class="{cls}" id="{id_}">' + ''.join(
        f'<i>{H.escape(c) if c != " " else "&nbsp;"}</i>' for c in text) + '</span>'


def win(title, body, cls=''):
    return (f'<div class="win {cls}"><div class="bar"><span class="d r"></span><span class="d y"></span>'
            f'<span class="d g"></span><span class="wt">{H.escape(title)}</span></div><div class="wb">{body}</div></div>')


def main():
    R = pasta_reel(sys.argv[1])
    c = cfg()
    spec = json.loads((R / 'cenas.json').read_text(encoding='utf-8'))
    words = json.loads((R / 'work' / 'words.json').read_text(encoding='utf-8'))
    F = Fala(words, spec.get('fonetica'))
    END = words[-1]['e']; DUR = round(END + 0.9, 2)
    cenas = spec['cenas']; N = len(cenas)

    # ---------- início de cada cena (índice de palavra + tempo) ----------
    idx = [0]; pos = 0
    for k, s in enumerate(cenas[1:], 1):
        i = F.acha(s.get('em'), pos + 1)
        if i is None:
            sys.exit(f'Cena {k + 1}: não achei a palavra "{s.get("em")}" na fala depois de "{words[pos]["w"]}". '
                     f'Confira em work/words.json como ela foi falada.')
        idx.append(i); pos = i
    T0 = [0.0] + [F.t(i, -0.12) for i in idx[1:]]
    fim_idx = idx[1:] + [len(words)]

    js = []; A = js.append
    A('const tl = gsap.timeline({paused:true});')
    A('''function swap(p,t){ tl.set(".pose",{opacity:0},t); tl.set("#pose"+p,{opacity:1},t);
  tl.fromTo("#av",{filter:"blur(0px)"},{filter:"blur(2px)",duration:0.033,yoyo:true,repeat:1,immediateRender:false},t);
  tl.fromTo("#avs",{scaleX:1.04,scaleY:0.95},{scaleX:1,scaleY:1,duration:0.3,ease:"elastic.out(1,0.5)",immediateRender:false},t); }
function scr(el,fin,t,dur){ const dig=fin.replace(/[^0-9]/g,""); const hi=parseInt(dig||"0",10), nd=dig.length; const o={p:0};
  const fmt=v=>{ const d=String(Math.max(0,Math.min(hi,Math.floor(v)))).padStart(nd,"0"); let s="",j=0; for(const c of fin){ s+= /[0-9]/.test(c) ? d[j++] : c; } return s.replace(/^[0.,]+(?=[0-9])/,""); };
  const r0=hi*0.35;
  tl.fromTo(o,{p:0},{p:1,duration:dur,ease:"none",immediateRender:false,onUpdate:()=>{
  const e=document.getElementById(el), p=o.p; if(p>=0.999||p<=0.0001){e.textContent=fin; return;}
  const tt=p*dur, cut=Math.max(0,dur-0.4);
  if(tt<cut){ const k=Math.floor(tt*30)+5; const r=((k*7919+13*k*k+17)%997)/997; e.textContent=fmt(hi*r*0.97); }
  else { const q=(tt-cut)/Math.max(0.01,dur-cut); e.textContent=fmt(r0+(hi-r0)*(1-Math.pow(1-q,2))); } }},t); }''')

    def quando(ref, k, d=0.0, padrao=None):
        """Tempo de um 'em' dentro da cena k."""
        i = F.acha(ref, idx[k], fim_idx[k] + 1) if ref is not None else None
        if i is None:
            if ref is not None:
                print(f'  aviso cena {k + 1}: "{ref}" não achado na fala da cena, usei o início da cena')
            return round((padrao if padrao is not None else T0[k] + 0.1) + d, 3)
        return F.t(i, d)

    # ---------- cartões ----------
    def card(k, cd):
        if not cd: return ''
        tp = cd.get('tipo'); h = ''; ck = f'c{k}'
        t0 = T0[k]
        if tp == 'numero':
            h = ('<div class="numc">' + (f'<div class="marca">{H.escape(cd["marca"])}</div>' if cd.get('marca') else '')
                 + f'<div class="big" id="{ck}n">{H.escape(cd["valor"])}</div>'
                 + (f'<div class="tag">{cd["legenda"]}</div>' if cd.get('legenda') else '') + '</div>')
            te = quando(cd.get('em'), k, 0.1, t0 + 0.4)
            A(f'scr("{ck}n","{cd["valor"]}",{round(t0 + 0.06, 3)},{round(max(0.4, te - t0 - 0.06), 3)});')
            A(f'tl.fromTo("#{ck}n",{{x:0}},{{x:12,duration:0.04,yoyo:true,repeat:5,immediateRender:false}},{round(te + 0.05, 3)});')
        elif tp == 'janela':
            body = ''
            if cd.get('digita'):
                body += '<div class="prompt">' + type_html(f'{ck}t', cd['digita']) + '</div>'
            for j, ln in enumerate(cd.get('linhas', [])):
                body += f'<div class="wl" id="{ck}l{j}">{H.escape(ln["txt"])}</div>'
            h = win(cd.get('titulo', ''), body, 'dark' if cd.get('escura') else '')
            if cd.get('digita'):
                ts = quando(cd.get('em'), k, 0, t0 + 0.3); n = len(cd['digita']); dd = min(1.2, 0.045 * n)
                for q in range(n):
                    A(f'tl.set("#{ck}t i:nth-child({q + 1})",{{opacity:1}},{round(ts + dd * q / n, 3)});')
            for j, ln in enumerate(cd.get('linhas', [])):
                A(f'tl.fromTo("#{ck}l{j}",{{opacity:0,x:-20}},{{opacity:1,x:0,duration:0.25}},{quando(ln.get("em"), k, 0, t0 + 0.8 + 0.4 * j)});')
        elif tp == 'lista':
            body = '<div class="tl">' + ''.join(
                f'<div class="tr" id="{ck}i{j}"><span class="ck">✓</span>{H.escape(it["txt"])}</div>' for j, it in enumerate(cd['itens'])) + '</div>'
            h = win(cd.get('titulo', ''), body)
            for j, it in enumerate(cd['itens']):
                A(f'tl.fromTo("#{ck}i{j}",{{opacity:0,x:-30}},{{opacity:1,x:0,duration:0.22,ease:"back.out(2)"}},{quando(it.get("em"), k, 0, t0 + 0.2 + 0.35 * j)});')
        elif tp == 'chat':
            nome = cd.get('nome', 'Cliente')
            h = (f'<div class="wa"><div class="wah"><span class="wav">{H.escape(nome[0])}</span><div><b>{H.escape(nome)}</b>'
                 f'<small>online</small></div></div><div class="wab">'
                 + ''.join(f'<div class="bub {"out" if m.get("de") == "eu" else "in"}" id="{ck}m{j}">{H.escape(m["txt"])}</div>'
                           for j, m in enumerate(cd['msgs'])) + '</div></div>')
            for j, m in enumerate(cd['msgs']):
                A(f'tl.fromTo("#{ck}m{j}",{{opacity:0,y:20,scale:0.9}},{{opacity:1,y:0,scale:1,duration:0.2,ease:"back.out(2)"}},{quando(m.get("em"), k, 0, t0 + 0.15 + 0.5 * j)});')
        elif tp == 'chip':
            h = f'<div class="chip" id="{ck}c" style="font-size:40px">{H.escape(cd["txt"])}</div>'
        elif tp == 'inscrever':   # CTA do canal: linha do canal + botão "Inscrever-se" que vira "Inscrito" na palavra "em"
            canal = cd.get('canal') or cfg().get('canal') or 'Seu canal'
            sub = cd.get('sub', '')
            ini = ''.join(w[0] for w in canal.split()[:2]).upper() or 'C'
            h = (f'<div class="ybox"><div class="yrow"><span class="av">{H.escape(ini)}</span>'
                 f'<div class="ynome"><b>{H.escape(canal)}</b>' + (f'<small>{H.escape(sub)}</small>' if sub else '') + '</div>'
                 f'<div class="ybtn" id="{ck}b"><span class="y1" id="{ck}y1">Inscrever-se</span><span class="y2" id="{ck}y2">Inscrito ✓</span></div></div></div>')
            ts = quando(cd.get('em'), k, 0, t0 + 0.6)
            A(f'tl.fromTo("#{ck}b",{{scale:1}},{{scale:0.88,duration:0.12,yoyo:true,repeat:1}},{ts});')
            tv = round(ts + 0.12, 3)
            A(f'tl.set("#{ck}b",{{backgroundColor:"#e9e9e9",color:"#333"}},{tv}); tl.set("#{ck}y1",{{display:"none"}},{tv}); tl.set("#{ck}y2",{{display:"inline"}},{tv});')
        elif tp == 'imagem':
            h = f'<div class="imgc"><img src="{H.escape(cd["src"])}"></div>' + (
                f'<div class="tag">{cd["legenda"]}</div>' if cd.get('legenda') else '')
        elif tp == 'fluxo':
            # etapas ligadas por setas retas: o navegador alinha tudo (nunca desenhar seta com coordenada fixa)
            et = cd['etapas']; n = len(et)
            seta = ('<svg width="44" height="30" viewBox="0 0 44 30" style="flex:none"><path d="M4 15 H36 M26 5 L37 15 L26 25" '
                    'fill="none" stroke="var(--destaque,#c3292d)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>')
            fs = 30 if n <= 3 else 24
            itens = []
            for j, e in enumerate(et):
                if j: itens.append(f'<div id="{ck}s{j}" style="display:flex">{seta}</div>')
                itens.append(f'<div id="{ck}e{j}" style="flex:1;min-width:0;min-height:120px;display:flex;align-items:center;justify-content:center;'
                             f'text-align:center;padding:10px;border:4px solid #333;border-radius:14px;background:#fffdf6;font-size:{fs}px;'
                             f'font-weight:700;color:#292929;line-height:1.1;transform:rotate({(-1.5, 1, -1, 1.5, -0.5)[j % 5]}deg)">{H.escape(e)}</div>')
            h = ('<div style="background:#fffdf6;width:860px;box-sizing:border-box;padding:24px;border:3px solid #292929;'
                 'border-radius:15px;box-shadow:8px 8px 0 #292929">'
                 + (f'<div style="font-size:26px;font-weight:700;margin-bottom:16px">{H.escape(cd["titulo"])}</div>' if cd.get('titulo') else '')
                 + '<div style="display:flex;align-items:center;gap:8px">' + ''.join(itens) + '</div></div>')
            ems = cd.get('em') or []
            for j in range(n):
                tj = quando(ems[j] if j < len(ems) else None, k, 0, t0 + 0.15 + 0.35 * j)
                if j: A(f'tl.fromTo("#{ck}s{j}",{{opacity:0,x:-14}},{{opacity:1,x:0,duration:0.2}},{round(tj - 0.1, 3)});')
                A(f'tl.fromTo("#{ck}e{j}",{{opacity:0,scale:0.8}},{{opacity:1,scale:1,duration:0.25,ease:"back.out(2)"}},{tj});')
        elif tp == 'html':
            h = cd['html']
        else:
            sys.exit(f'Cena {k + 1}: tipo de card desconhecido "{tp}"')
        ch = cd.get('chip')
        if ch and tp != 'chip':
            ch = ch if isinstance(ch, dict) else {'txt': ch}
            h += f'<div class="chip" id="{ck}x">{H.escape(ch["txt"])}</div>'
            A(f'tl.fromTo("#{ck}x",{{opacity:0,y:20,scale:0.85}},{{opacity:1,y:0,scale:1,duration:0.3,ease:"back.out(2.5)"}},{quando(ch.get("em"), k, 0, t0 + 0.9)});')
        return h

    # ---------- cenas: título palavra a palavra presa na fala ----------
    parts = []; css_extra = ''
    for k, s in enumerate(cenas):
        t0 = T0[k]; t1 = T0[k + 1] if k + 1 < N else DUR
        toks = []   # (texto, chave?) ; '\n' = quebra
        for linha_i, linha in enumerate(s.get('titulo', '').split('|')):
            if linha_i: toks.append(('\n', False))
            for m in re.finditer(r'\*([^*]+)\*|(\S+)', linha):
                toks.append((m.group(1) or m.group(2), bool(m.group(1))))
        spans = ''.join('<br>' if t == '\n' else f'<span class="{"s" if kk else "n"}">{H.escape(t)}</span>' for t, kk in toks)
        if s.get('card', {}).get('css'): css_extra += s['card']['css']
        parts.append(f'<div class="clip scene" id="s{k}" data-start="{t0}" data-duration="{round(t1 - t0, 3)}" data-track-index="1">'
                     f'<h1 class="ttl">{spans}</h1><div class="card">{card(k, s.get("card"))}</div></div>')
        busca = idx[k]; ult = t0
        for j, (t, kk) in enumerate([x for x in toks if x[0] != '\n']):
            i = F.acha(t.split()[0], busca, fim_idx[k] + 1)
            if i is not None:
                tt = max(ult + 0.06 if j else t0 + 0.05, F.t(i, -0.05)); busca = i + 1
            else:
                tt = (ult + 0.12) if j else t0 + 0.05
            ult = tt
            if k == 0 and j == 0: continue   # 1º frame já mostra a 1ª palavra (capa)
            A(f'tl.fromTo("#s{k} .ttl span:nth-of-type({j + 1})",{{y:30,opacity:0,filter:"blur(6px)"}},'
              f'{{y:0,opacity:1,filter:"blur(0px)",duration:0.25,ease:"power3.out"}},{round(tt, 3)});')
        if s.get('card') and k > 0:
            A(f'tl.fromTo("#s{k} .card",{{y:60,opacity:0,scale:0.92}},{{y:0,opacity:1,scale:1,duration:0.35,ease:"back.out(1.7)"}},{round(t0 + 0.06, 3)});')

    # ---------- poses: troca a cada ~1,6 s ----------
    disp = [int(p) for p in (c.get('poses_prontas') or [])]
    if not disp:
        sys.exit('Sem poses prontas. Rode: python avatarzinho/scripts/mascote.py montar')
    XS = [-150, -60, 20, -190, -100, 40, -40]
    from PIL import Image
    def lim_x(p, x):
        """Empurra o boneco pra dentro da tela: nenhuma mão/braço cortado na lateral (margem 16 px)."""
        a = np.array(Image.open(MASCOTE / 'poses' / f'p{p}.png').convert('RGBA'))[:, :, 3]
        cols = np.where(a.max(axis=0) > 0)[0]
        if not len(cols): return x
        k = 1000 / a.shape[1]
        x0, x1 = cols.min() * k, (cols.max() + 1) * k
        lo, hi = 16 - 40 - x0, 1064 - 40 - x1
        return int(min(max(x, lo), hi)) if lo <= hi else int((lo + hi) / 2)
    def tem_x(p, X): return (MASCOTE / 'poses' / f'p{p}_x{X}.png').exists()
    EXPS = [X for X in ('surpresa', 'feliz', 'serio', 'piscadela', 'piscar') if any(tem_x(p, X) for p in disp)]
    janelas_x = []   # (a0, a1, X): calculadas antes das poses pra poder trocar pra pose que tem a expressão
    for k, s in enumerate(cenas):
        X = s.get('expressao')
        if X is None:   # automático: alerta/confronto (vermelho) = sério, pergunta = surpresa, CTA = feliz
            tt = s.get('titulo', '')
            cta = (s.get('card') or {}).get('tipo') == 'inscrever' or k == N - 1
            X = (('piscadela' if 'piscadela' in EXPS else 'feliz') if cta else 'serio' if s.get('fundo') == 'vermelho'
                 else 'surpresa' if '?' in tt else None)
        if X and X in EXPS and X != 'piscar':
            a0 = round(T0[k] + 0.05, 3); dur_x = 0.9 if X == 'surpresa' else 0.7 if X == 'piscadela' else 1.8   # surpresa = boca aberta parada
            a1 = round(min(T0[k + 1] if k + 1 < N else DUR, a0 + dur_x), 3)
            janelas_x.append((a0, a1, X))
    seq = []; rot = 0
    for k, s in enumerate(cenas):
        t0 = T0[k]; t1 = T0[k + 1] if k + 1 < N else DUR
        quer = [int(p) for p in s.get('poses', []) if int(p) in disp]
        slots = max(1, int((t1 - t0) / 1.6))
        while len(quer) < slots:
            p = disp[rot % len(disp)]; rot += 1
            if not quer or p != quer[-1]: quer.append(p)
        quer = quer[:max(slots, len(s.get('poses', [])) or 1)]
        if seq and len(quer) > 1 and quer[0] == seq[-1][1]:
            quer = quer[1:] + quer[:1]          # não repete a mesma pose na virada de cena
        passo = (t1 - t0) / len(quer)
        for j, p in enumerate(quer):
            seq.append((round(t0 + j * passo, 3), p, lim_x(p, XS[len(seq) % len(XS)])))
    # expressão que só existe numa pose (expressões editadas da pose 1): troca pra ela durante a janela
    for a0, a1, X in janelas_x:
        if all(tem_x(p, X) for p in disp): continue
        pe = next((p for p in disp if tem_x(p, X)), None)
        if pe is None: continue
        antes = [e for e in seq if e[0] <= a1]; volta = antes[-1][1] if antes else seq[0][1]
        seq = [e for e in seq if not (a0 <= e[0] < a1)]
        seq += [(a0, pe, lim_x(pe, XS[len(seq) % len(XS)])), (a1, volta, lim_x(volta, XS[(len(seq) + 1) % len(XS)]))]
        seq.sort(key=lambda e: e[0])
    A(f'gsap.set(".pose",{{opacity:0}}); gsap.set("#pose{seq[0][1]}",{{opacity:1}}); gsap.set(".pose img",{{opacity:0}}); gsap.set(".vR",{{opacity:1}});')
    A('gsap.set("#nod",{transformOrigin:"50% 100%"});')
    A('gsap.set("#av",{x:0,y:0,rotation:0,scale:1});')
    A('tl.fromTo("#avs",{scaleX:1.06,scaleY:0.92},{scaleX:1,scaleY:1,duration:0.35,ease:"elastic.out(1,0.45)",immediateRender:false},0.42);')
    tcta = T0[-1] if spec.get('sai_antes_do_cta', True) and N > 1 else None
    for t, p, x in seq:
        if t > 0: A(f'swap({p},{t});')
        if tcta is None or t != tcta:
            A(f'tl.to("#av",{{x:{x},scale:1,rotation:0,duration:0.35,ease:"power3.out"}},{t});')
    if tcta is not None:
        A(f'tl.to("#av",{{x:560,rotation:14,duration:0.2,ease:"power2.in"}},{round(tcta - 0.2, 3)});')
        A(f'tl.fromTo("#av",{{x:-560,rotation:-14}},{{x:-100,rotation:0,duration:0.4,ease:"back.out(1.4)",immediateRender:false}},{tcta});')
    A(f'tl.fromTo("#breath",{{y:0}},{{y:6,duration:1.6,repeat:{int(DUR / 1.6)},yoyo:true,ease:"sine.inOut"}},0);')

    # ---------- fundo vermelho por cena ----------
    verm = [s.get('fundo') == 'vermelho' for s in cenas]
    for k in range(N):
        if verm[k] and (k == 0 or not verm[k - 1]):
            tR = max(0, round(T0[k] - 0.15, 3))
            A(f'tl.fromTo("#red",{{clipPath:"circle(0px at 540px 1500px)"}},{{clipPath:"circle(1900px at 540px 1500px)",duration:0.45,ease:"power2.in",immediateRender:false}},{tR});')
            A(f'tl.set(".ttl",{{color:"#fff"}},{tR}); tl.set(".ttl .s",{{color:"var(--destaque-no-vermelho)"}},{tR}); tl.set(".hdr",{{color:"#ffe1d9"}},{tR}); tl.set("#mul",{{color:"#fff"}},{tR});')
        if verm[k] and (k == N - 1 or not verm[k + 1]) and k + 1 < N:
            tC = T0[k + 1]
            A(f'tl.to("#red",{{clipPath:"circle(0px at 1080px 1100px)",duration:0.35,ease:"power2.in"}},{round(tC - 0.2, 3)});')
            A(f'tl.set(".ttl",{{color:"#111"}},{tC}); tl.set(".ttl .s",{{color:"var(--destaque)"}},{tC}); tl.set(".hdr",{{color:"#777"}},{tC}); tl.set("#mul",{{color:"var(--destaque)"}},{tC});')

    # ---------- header + contador ----------
    hd = spec.get('header', {}); cont = hd.get('contador')
    hdr = f'<div class="hdr"><span>{H.escape(hd.get("tag", ""))}</span>'
    if cont:
        hdr += f'<span id="mulw">{H.escape(cont["rotulo"])} <b id="mul">{H.escape(cont["valor"])}</b></span>'
        i = F.acha(cont.get('em'), 0)
        te = F.t(i, 0.1) if i is not None else 1.0
        A(f'scr("mul","{cont["valor"]}",0.034,{round(max(0.4, te - 0.034), 3)});')
        A(f'tl.fromTo("#mulw",{{scale:1}},{{scale:1.15,duration:0.12,yoyo:true,repeat:1,immediateRender:false}},{round(te + 0.05, 3)});')
    hdr += '</div>'

    # ---------- legenda da narração (obrigatória): grupos curtos, a palavra falada acende ----------
    # "legenda": {"y": 1480, "max": 22} no cenas.json muda a altura e o tamanho do grupo; a grafia da tela vem do "fonetica"
    lg = spec.get('legenda') or {}
    tela_de = {norm(v): k for k, v in (spec.get('fonetica') or {}).items() if len(v.split()) == 1}
    grupos, cur = [], []
    for i, w in enumerate(words):
        cur.append(i)
        txt = ' '.join(words[j]['w'] for j in cur)
        if w['w'][-1:] in '.!?' or len(txt) >= lg.get('max', 22) or (i + 1 < len(words) and words[i + 1]['s'] - w['e'] > 0.45):
            grupos.append(cur); cur = []
    if cur: grupos.append(cur)
    leg = []
    for gi, g in enumerate(grupos):
        t0 = round(words[g[0]]['s'] - 0.04, 3)
        t1 = round(words[grupos[gi + 1][0]]['s'] - 0.04, 3) if gi + 1 < len(grupos) else round(words[g[-1]]['e'] + 0.5, 3)
        spans = ''.join(f'<span id="lw{j}">{H.escape(tela_de.get(norm(words[j]["w"]), words[j]["w"]))}</span> ' for j in g)
        leg.append(f'<div class="leg" id="lg{gi}">{spans.strip()}</div>')
        A(f'tl.set("#lg{gi}",{{opacity:1}},{max(0, t0)}); tl.set("#lg{gi}",{{opacity:0}},{t1});')
        for k, j in enumerate(g):   # só a palavra falada agora fica acesa
            A(f'tl.set("#lw{j}",{{color:"var(--destaque-leg)"}},{round(words[j]["s"], 3)});')
            if k + 1 < len(g): A(f'tl.set("#lw{j}",{{color:"#fff"}},{round(words[g[k + 1]]["s"], 3)});')
    leg_html = f'<div id="legw" style="top:{int(lg.get("y", 1480))}px">{"".join(leg)}</div>'

    # ---------- lip sync: volume real (janela 50 ms) + formato pela letra ----------
    al = json.loads((R / 'work' / 'align.json').read_text(encoding='utf-8'))
    smp = np.fromfile(R / 'work' / 'voz.raw', dtype='<i2').astype(np.float64)
    sr = 24000; win_ = int(sr * 0.05)
    nfr = int(len(smp) / sr * FPS)
    sq = np.concatenate([[0.0], np.cumsum(smp ** 2)])
    def rms_at(t):
        a0 = max(0, int(t * sr) - win_ // 2); a1 = min(len(smp), a0 + win_)
        return math.sqrt((sq[a1] - sq[a0]) / max(1, a1 - a0))
    env = [rms_at((f + 0.5) / FPS) for f in range(nfr)]
    mx = sorted(env)[int(len(env) * 0.95)] or 1
    env = [e / mx for e in env]
    for f in range(1, nfr):
        if env[f] < env[f - 1]: env[f] = max(env[f], env[f - 1] * 0.3)
    chars = [(ch.lower(), s, e) for ch, s, e in al]
    VOG = 'aáãâàeéêiíyoóôõuú'
    def forma_vogal(ch, e):
        if ch in 'aáãâà': return 'A' if e > 0.7 else 'C'
        if ch in 'iíy': return 'E'
        if ch in 'eéê': return 'E' if e > 0.55 else 'C'
        if ch in 'uú': return 'O' if e > 0.6 else 'U'
        return 'O' if e > 0.35 else 'U'      # 'o' fraco (fim de palavra) quase não arredonda
    def vis(j, e):
        ch = chars[j][0]
        if e < 0.12: return 'R'
        if ch in 'mbp': return 'M'
        if ch in VOG: return forma_vogal(ch, e)
        # consoante: a boca já se prepara pra vogal seguinte (coarticulação), senão fica meio aberta
        for k in (j + 1, j + 2):
            if k < len(chars) and chars[k][0] in VOG: return forma_vogal(chars[k][0], e * 0.85)
            if k < len(chars) and chars[k][0] in ' mbp': break
        return 'U' if e > 0.25 else 'R'
    fr = []; j = 0
    for f in range(nfr):
        t = (f + 0.5) / FPS
        while j < len(chars) - 1 and chars[j][2] < t: j += 1
        dentro = chars and chars[j][1] <= t <= chars[j][2] + 0.02
        fr.append(vis(j, env[f]) if dentro else 'R')
    k = 0
    while k < len(fr):     # cada boca no mínimo 2 frames
        e = k
        while e + 1 < len(fr) and fr[e + 1] == fr[k]: e += 1
        if e == k and 0 < k < len(fr) - 1: fr[k] = fr[k - 1]
        k = e + 1
    for k in range(len(fr) - 1):   # M/B/P segura fechado 2 frames
        if fr[k] == 'M' and (k == 0 or fr[k - 1] != 'M') and fr[k + 1] != 'M': fr[k + 1] = 'M'
    prev = 'R'
    for f, V in enumerate(fr):
        if V != prev:
            t = round(f / FPS, 4)
            A(f'tl.set(".v{prev}",{{opacity:0}},{t}); tl.set(".v{V}",{{opacity:1}},{t});')
            prev = V
    if prev != 'R':
        A(f'tl.set(".v{prev}",{{opacity:0}},{round(nfr / FPS, 4)}); tl.set(".vR",{{opacity:1}},{round(nfr / FPS, 4)});')
    # ---------- expressões (olhos/sobrancelhas) + piscar + aceno nas palavras fortes ----------
    janelas = []
    for a0, a1, X in janelas_x:
        A(f'tl.set(".x{X}",{{opacity:1}},{a0}); tl.set(".x{X}",{{opacity:0}},{a1});'); janelas.append((a0, a1))
    if 'piscar' in EXPS:
        t = 1.3; n = 0
        while t < DUR - 0.3:
            if not any(a0 - 0.1 < t < a1 + 0.1 for a0, a1 in janelas):
                A(f'tl.set(".xpiscar",{{opacity:1}},{round(t, 3)}); tl.set(".xpiscar",{{opacity:0}},{round(t + 0.13, 3)});')
            n += 1; t += (3.1, 4.3, 3.6, 2.4, 4.0)[n % 5]
    # aceno: a cabeça/corpo dá um "pulinho" nas palavras mais fortes (no máx. 1 a cada 1,4 s)
    ult = -9
    for w in words:
        f0, f1 = int(w['s'] * FPS), int(w['e'] * FPS) + 1
        pico = max(env[f0:f1] or [0])
        if pico > 0.92 and len(norm(w['w'])) > 3 and w['s'] - ult > 1.4:
            lado = 1.6 if int(w['s'] * 10) % 2 else -1.6
            A(f'tl.fromTo("#nod",{{y:0,rotation:0}},{{y:-16,rotation:{lado},duration:0.1,ease:"power2.out",yoyo:true,repeat:1,immediateRender:false}},{round(max(0, w["s"] - 0.04), 3)});')
            ult = w['s']
    A(f'tl.set({{}},{{}},{DUR});')
    A('window.__timelines = window.__timelines || {}; window.__timelines["main"] = tl;')

    # ---------- arquivos do molde + poses ----------
    (R / 'assets' / 'poses').mkdir(parents=True, exist_ok=True)
    usadas = sorted({p for _, p, _ in seq})
    for p in usadas:
        for suf in ['', '_C', '_E', '_O', '_U', '_M', '_A']:
            src = MASCOTE / 'poses' / f'p{p}{suf}.png'
            shutil.copy2(src if src.exists() else MASCOTE / 'poses' / f'p{p}{"_C" if suf == "_A" and (MASCOTE / "poses" / f"p{p}_C.png").exists() else ""}.png',
                         R / 'assets' / 'poses' / f'p{p}{suf}.png')
        for X in EXPS:
            if tem_x(p, X):
                shutil.copy2(MASCOTE / 'poses' / f'p{p}_x{X}.png', R / 'assets' / 'poses' / f'p{p}_x{X}.png')
    if (R / 'assets' / 'fonts').exists(): shutil.rmtree(R / 'assets' / 'fonts')
    shutil.copytree(MOLDE / 'fonts', R / 'assets' / 'fonts')
    shutil.copy2(MOLDE / 'gsap.min.js', R / 'assets' / 'gsap.min.js')
    shutil.copy2(MOLDE / 'hyperframes.json', R / 'hyperframes.json')
    (R / 'package.json').write_text(json.dumps({'name': R.name, 'private': True, 'type': 'module', 'scripts': {
        'dev': f'npx --yes {HYPERFRAMES} preview', 'render': f'npx --yes {HYPERFRAMES} render'}}, indent=2))
    css = (MOLDE / 'estilo.css').read_text(encoding='utf-8').replace('url(fonts/', 'url(assets/fonts/')
    cor = c.get('cor_destaque')
    if cor: css += f':root{{--destaque:{cor}}}'
    fundo = '#%02x%02x%02x' % tuple(c.get('fundo', (243, 237, 223)))
    css += f':root{{--fundo:{fundo}}}' + css_extra

    VIS = ['R', 'C', 'E', 'O', 'U', 'M', 'A']
    poses = ''.join(f'<div class="pose" id="pose{p}">' + ''.join(
        f'<img class="v{V}" src="assets/poses/p{p}{"" if V == "R" else "_" + V}.png">' for V in VIS) + ''.join(
        f'<img class="x{X}" src="assets/poses/p{p}_x{X}.png">' for X in EXPS if tem_x(p, X)) + '</div>' for p in usadas)
    doc = f'''<!doctype html>
<html lang="pt-BR" data-resolution="portrait"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080, height=1920">
<script src="assets/gsap.min.js"></script>
<style>{css}</style></head><body>
<div id="root" class="{'pixel' if c.get('pixel', True) else ''}" data-composition-id="main" data-start="0" data-duration="{DUR}" data-width="1080" data-height="1920">
<audio id="vo" src="assets/voz.mp3" data-start="0" data-duration="{DUR}" data-track-index="0" data-volume="1"></audio>
<div id="bg"></div><div id="red"></div>
{hdr}
{''.join(parts)}
<div id="av"><div id="avs"><div id="breath"><div id="nod">{poses}</div></div></div></div>
{leg_html}
</div>
<script>{chr(10).join(js)}</script></body></html>'''
    (R / 'index.html').write_text(doc, encoding='utf-8')
    (R / 'work' / 'tempos.json').write_text(json.dumps({'duracao': DUR, 'cenas': T0, 'poses': seq}, indent=1))
    from collections import Counter
    print(f'ok: {N} cenas, {DUR} s, {len(seq)} trocas de pose, bocas {dict(Counter(fr))}')
    print('início das cenas (s):', T0)


if __name__ == '__main__':
    main()
