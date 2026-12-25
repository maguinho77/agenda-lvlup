#!/usr/bin/env python3
"""Crea publicaciones y reels de @levelapp.cl mostrando páginas reales de la app.

  python3 marketing/crear.py plan.json carpeta_salida      (MUESTRA=1 dibuja solo unos cuadros de cada reel)

plan.json: lista de piezas. Cada una:
  {"archivo": "1-post", "tipo": "post-reserva" | "post-sellos" | "reel-reserva" | "reel-sellos",
   "tienda": "813-studio.json"  (respuesta de ag_shop más "rubro")  o  "nailspot" | "casa-petalo" | "el-filo" (ejemplos),
   "titulo": "...", "bajada": "..." (posts), "pasos": ["...","...","..."] (reels), "cierre": "Pruébala 1 mes gratis."}
La app corre en modo demostración con la marca, servicios y equipo de la tienda: no toca la base ni muestra clientes reales.
"""
import sys, json, base64, subprocess, threading, functools, http.server, pathlib, os, html
from playwright.sync_api import sync_playwright
AQUI = pathlib.Path(__file__).resolve().parent; RAIZ = AQUI.parent; M = json.loads((AQUI / 'marca.json').read_text())
FPS = 30; NEGRO = '#101113'; esc = lambda s: html.escape(s).replace('1 mes', '1&nbsp;mes')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(RAIZ))); threading.Thread(target=srv.serve_forever, daemon=True).start()
WEB = f'http://127.0.0.1:{srv.server_port}/'
def dato(b, m='jpeg'): return f'data:image/{m};base64,' + base64.b64encode(b).decode()
def lum(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; v = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in v]; return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]
def tinta(h): return '#ffffff' if 1.05 / (lum(h) + .05) >= 4.5 else '#2b1420' if lum(h) > .25 else NEGRO

class App:
    """La app real, con la marca de una tienda, lista para fotografiar."""
    def __init__(s, nav, tienda, base):
        s.real = None
        if tienda.endswith('.json'): s.real = json.loads((base / tienda).read_text()); s.glow = s.real.get('rubro') == 'belleza'; qs = '?demo'
        else: s.glow = tienda != 'el-filo'; qs = '?demo=nailspot' if tienda == 'nailspot' else '?demo'
        s.url = WEB + ('glow/' if s.glow else '') + qs
        c = nav.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2.5, reduced_motion='reduce', locale='es-CL', timezone_id='America/Santiago')
        c.route('**/*', lambda r: r.continue_() if r.request.url.startswith((WEB, 'data:', 'blob:')) else r.abort())
        s.p = c.new_page(); s.p.set_default_timeout(9000); s.p.goto(s.url); s.p.wait_for_selector('.svc')
        s.k = s.p.evaluate("Object.keys(localStorage).find(k => /^(glow|lvlup)-demo/.test(k))"); s.pon(None)
        b = s.estado()['biz']; s.nombre, s.color, s.meta = b['name'], b['color'], b['stamps_need']
    def estado(s): return s.p.evaluate("k => JSON.parse(localStorage.getItem(k))", s.k)
    def pon(s, sellos):
        S = s.estado(); r = s.real
        if r:
            for k in ('name', 'about', 'address', 'phone', 'instagram', 'color', 'accent', 'logo', 'stamps_on', 'stamps_need', 'reward', 'slot_step'):
                if r.get(k) is not None: S['biz'][k] = r[k]
            S['biz'].update(mp_on=bool(r.get('mp')), flow_on=bool(r.get('flow')), pay_local=r.get('pay_local', True), deposit=r.get('deposit') or 0)
            S['services'] = [{**x, 'active': True, 'sort': i} for i, x in enumerate(r['services'])]
            S['barbers'] = [{**x, 'active': True, 'sort': i, 'commission': 0, 'hours': r['hours']} for i, x in enumerate(r['barbers'])]
            S['works'] = r.get('works') or []; S['appts'] = []; S['blocks'] = []
        if sellos is not None: S['customers'][0]['stamps'] = sellos
        s.p.evaluate("([k, v]) => localStorage.setItem(k, JSON.stringify(v))", [s.k, S])
    def abre(s, h=''):
        s.p.goto('about:blank'); s.p.goto(s.url + h); s.p.add_style_tag(content='footer{visibility:hidden}'); s.p.wait_for_selector('.card' if 'tarjeta' in h else '.svc'); s.p.evaluate("document.fonts.ready.then(() => 1)"); s.p.wait_for_timeout(500)
    def foto(s): return dato(s.p.screenshot(type='jpeg', quality=92))
    def tarjeta(s): return dato(s.p.locator('.card').first.screenshot(type='png', omit_background=True), 'png')
    def centro(s, loc): b = loc.bounding_box(); return [b['x'] + b['width'] / 2, b['y'] + b['height'] / 2]
    def baja(s, loc, n=20):
        """Fotos mientras la página baja hasta dejar el elemento a media pantalla."""
        a = s.p.evaluate('scrollY'); b = max(0, a + loc.bounding_box()['y'] - 330); out = []
        for i in range(1, n + 1):
            f = i / n; f = f * f * (3 - 2 * f); s.p.evaluate('y => scrollTo(0, y)', a + (b - a) * f); out.append(s.foto())
        return out

def recorrido(a):
    """Reserva completa: inicio, servicio, hora y confirmación, con el punto que se toca en cada paso."""
    p = a.p; a.abre(); E = [dict(paso=0, fotos=[a.foto()], dura=.9)]
    sv = p.locator('.svc').nth(min(1, p.locator('.svc').count() - 1)); E.append(dict(paso=0, fotos=a.baja(sv), dura=1.2, toque=a.centro(sv)))
    sv.click(); p.wait_for_selector('.day:not(:disabled)'); p.wait_for_timeout(600); E.append(dict(paso=1, fotos=[a.foto()], dura=.4))
    d = p.locator('.day:not(:disabled)'); d = d.nth(min(2, d.count() - 1)); E.append(dict(paso=1, fotos=a.baja(d, 14), dura=.9, toque=a.centro(d)))
    d.click(); p.wait_for_selector('.hr'); p.wait_for_timeout(500); h = p.locator('.hr'); h = h.nth(min(4, h.count() - 1)); E.append(dict(paso=1, fotos=a.baja(h, 12), dura=1, toque=a.centro(h)))
    h.click(); p.wait_for_timeout(500); E.append(dict(paso=1, fotos=[a.foto()], dura=.5))
    b = p.locator('#fb [type=submit]'); E.append(dict(paso=2, fotos=a.baja(b, 14), dura=.9, toque=a.centro(b)))
    b.click(); p.wait_for_selector('.seal'); p.evaluate('scrollTo(0,0)'); p.wait_for_timeout(700); E.append(dict(paso=2, fotos=[a.foto()], dura=2)); return E

CSS = ''.join(f'@font-face{{font-family:J;font-weight:{w};src:url({WEB}marketing/fuentes/{w}.woff2)}}' for w in (500, 600, 700, 800)) + """
*{box-sizing:border-box;margin:0}body{font-family:J;overflow:hidden}h1,h2{font-weight:800;letter-spacing:-.03em;line-height:1.05;text-wrap:balance}p{font-weight:600;line-height:1.35}
#L{position:relative;overflow:hidden}#L>*{position:absolute}.tel{border:14px solid #101113;border-radius:76px;overflow:hidden;background:#fff}.tel img{position:absolute;inset:0;width:100%;height:100%}
.pie{left:72px;right:72px;display:flex;align-items:center;justify-content:space-between;font-weight:700;font-size:32px}.pie span{display:flex;align-items:center;gap:18px}"""
def pie(c, a): return f'<div class="pie" style="bottom:62px;color:{c}"><span><svg width="50" height="50" viewBox="0 0 224 224"><path fill="{c}" d="{M["simbolo"]}"/></svg>@levelapp.cl</span><span class="n">{esc(a.nombre)}</span></div>'
def lienzo(pag, w, h, cuerpo, fondo):
    pag.set_viewport_size({'width': w, 'height': h}); pag.goto(WEB + 'marketing/vacio.html')
    pag.set_content(f'<meta charset="utf-8"><style>{CSS}</style><div id="L" style="width:{w}px;height:{h}px;background:{fondo}">{cuerpo}</div>')
    pag.evaluate("Promise.all([500,600,700,800].map(w => document.fonts.load(w + ' 40px J')).concat([...document.images].map(i => i.decode()))).then(() => 1)")

def post(pag, a, z, out):
    c = tinta(a.color); cu = f'<h1 style="left:72px;top:76px;width:936px;font-size:92px;color:{c}">{esc(z["titulo"])}</h1>'
    if z['tipo'] == 'post-reserva':
        a.abre(); cu += f'<p style="left:72px;width:310px;font-size:40px;color:{c}">{esc(z["bajada"])}</p><div class="tel" style="left:420px;width:588px;height:1242px"><img src="{a.foto()}"></div>'
        ajuste = "() => { const h = document.querySelector('h1').getBoundingClientRect().bottom + 50; document.querySelector('.tel').style.top = h + 'px'; document.querySelector('p').style.top = h + 30 + 'px'; document.querySelector('.n').remove(); }"
    else:
        a.pon(max(1, a.meta - 3)); a.abre('#tarjeta'); cu += f'<img id="t" src="{a.tarjeta()}" style="width:860px"><p id="b" style="left:72px;width:936px;font-size:40px;color:{c}">{esc(z["bajada"])}</p>'
        ajuste = "() => { const $ = i => document.getElementById(i), t = $('t'), b = $('b'), y = document.querySelector('h1').getBoundingClientRect().bottom + 44, H = 1350 - 150 - b.offsetHeight - 36, k = Math.min(1, (H - y) / t.offsetHeight), al = t.offsetHeight * k; t.style.width = 860 * k + 'px'; t.style.left = (1080 - 860 * k) / 2 + 'px'; t.style.top = y + (H - y - al) / 2 + 'px'; b.style.top = H + 30 + 'px'; }"
    lienzo(pag, 1080, 1350, cu + pie(c, a), a.color); pag.evaluate(ajuste); pag.screenshot(path=str(out / (z['archivo'] + '.png')))

JS = r"""
const E = T.escenas, S = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, $ = i => document.getElementById(i);
const pon = k => { const e = $('f'); if (e.dataset.k !== String(k)) { e.dataset.k = k; e.src = T.fotos[k]; } };
window.cuadro = async t => {
  // 1. gancho  2. la app  3. cierre
  const g = S(t, T.gancho - .4, T.gancho), f = S(t, T.fin - .4, T.fin);
  $('gancho').style.cssText = `opacity:${1 - g};transform:translateY(${-60 * g}px)`; $('app').style.cssText = `opacity:${g};transform:translateY(${220 * (1 - g)}px)`;
  $('cierre').style.transform = `translateY(${1920 * (1 - f)}px)`;
  let u = Math.max(0, t - T.gancho), i = 0; while (i < E.length - 1 && u >= E[i].dura) u -= E[i++].dura; const e = E[i], q = Math.min(1, u / e.dura);
  const mov = e.fotos.length > 1 ? Math.min(1, q / .62) : 0; pon(e.fotos[Math.min(e.fotos.length - 1, Math.floor(mov * e.fotos.length))]);
  const o = $('dedo'); if (e.toque && q > .62) { const k = (q - .62) / .38; o.style.cssText = `left:${e.toque[0]}px;top:${e.toque[1]}px;opacity:${1 - k * .8};transform:translate(-50%,-50%) scale(${1.5 - S(k, 0, .4) * .7 + S(k, .5, 1) * .9})`; } else o.style.opacity = 0;
  $('paso').textContent = T.pasos[e.paso]; $('paso').style.opacity = i && E[i - 1].paso !== e.paso ? .15 + .85 * S(u, 0, .25) : 1;
  if (e.pop) $('f').style.transform = `scale(${1 + .025 * Math.sin(Math.min(1, u / .22) * Math.PI)})`;
  await $('f').decode();
};"""
def reel(pag, a, z, out):
    c = tinta(a.color); fotos, es = [], []
    def mete(l): i = len(fotos); fotos.extend(l); return list(range(i, i + len(l)))
    if z['tipo'] == 'reel-reserva':
        W = 660; K = W / 390
        for e in recorrido(a): es.append({**e, 'fotos': mete(e['fotos']), 'toque': [v * K for v in e['toque']] if e.get('toque') else None})
        marco = f'<div class="tel" style="position:absolute;left:{(1080 - W - 28) / 2}px;top:420px;width:{W + 28}px;height:{round(844 * K) + 28}px"><img id="f" src="{fotos[0]}"><i id="dedo"></i></div>'
    else:
        n = a.meta
        for k in range(n + 1): a.pon(k); a.abre('#tarjeta'); es.append(dict(paso=0 if k < n - 3 else 1 if k < n else 2, fotos=mete([a.tarjeta()]), dura=.7 if k == 0 else 2.4 if k == n else 5 / (n - 1), pop=True))
        marco = f'<img id="f" src="{fotos[0]}" style="position:absolute;left:80px;top:500px;width:920px"><i id="dedo"></i>'
    G = 2.3; fin = G + sum(e['dura'] for e in es); total = fin + 2.8
    logo = f'<svg width="760" viewBox="0 0 {M["ancho"]} 240"><g fill="#fff"><path d="{M["simbolo"]}"/><path fill-rule="evenodd" d="{M["letras"]}"/><path d="{M["letras2"]}"/></g></svg>'
    lienzo(pag, 1080, 1920, f"""<style>#dedo{{position:absolute;width:86px;height:86px;border-radius:50%;background:#10111366;border:5px solid #fff;opacity:0}}#app,#gancho,#cierre{{left:0;top:0;width:1080px;height:1920px}}</style>
<div id="app"><h2 id="paso" style="position:absolute;left:80px;top:240px;width:900px;font-size:72px;color:{c}"></h2>{marco}</div>
<div id="gancho"><p style="position:absolute;left:80px;top:300px;font-size:44px;color:{c}">{esc(a.nombre)}</p><h1 style="position:absolute;left:80px;top:560px;width:900px;font-size:136px;color:{c}">{esc(z["titulo"])}</h1></div>
<div id="cierre" style="background:{NEGRO};color:#fff"><div style="position:absolute;left:80px;top:470px">{logo}</div><h1 style="position:absolute;left:80px;top:800px;width:900px;font-size:120px">{esc(z.get("cierre") or "Pruébala 1 mes gratis.")}</h1><p style="position:absolute;left:80px;top:1160px;width:820px;font-size:50px">Escríbenos “LEVEL” a @levelapp.cl</p></div>""", a.color)
    pag.evaluate("d => { window.T = d; }", dict(escenas=es, fotos=fotos, pasos=z['pasos'], gancho=G, fin=fin)); pag.add_script_tag(content=JS)
    pag.evaluate("async () => { window.K = []; for (const s of T.fotos) { const i = new Image(); i.src = s; await i.decode(); K.push(i); } }")
    for i, t in enumerate((1, G + 1.6, (G + fin) / 2, fin - .6, total - .3)): pag.evaluate('t => cuadro(t)', t); pag.screenshot(path=str(out / f'muestra-{z["archivo"]}-{i}.jpg'), type='jpeg', quality=85)
    if os.environ.get('MUESTRA'): return
    tmp = out / (z['archivo'] + '.tmp.mp4')
    ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', str(FPS), '-i', '-', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-shortest', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast',
        '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-movflags', '+faststart', str(tmp)], stdin=subprocess.PIPE)
    for i in range(round(total * FPS)): pag.evaluate('t => cuadro(t)', i / FPS); ff.stdin.write(pag.screenshot(type='jpeg', quality=92))
    ff.stdin.close()
    if ff.wait(): raise SystemExit('No se pudo crear ' + z['archivo'])
    tmp.rename(out / (z['archivo'] + '.mp4'))

def main():
    plan = pathlib.Path(sys.argv[1]).resolve(); out = pathlib.Path(sys.argv[2]).resolve(); out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        chrome = next((c for c in ('/usr/bin/google-chrome', '/usr/bin/chromium') if os.path.exists(c)), None)
        nav = pw.chromium.launch(executable_path=chrome) if chrome else pw.chromium.launch(); pag = nav.new_page()
        for z in json.loads(plan.read_text()):
            a = App(nav, z['tienda'], plan.parent); (reel if z['tipo'].startswith('reel') else post)(pag, a, z, out); a.p.context.close(); print('Lista:', z['archivo'], flush=True)
        nav.close()
if __name__ == '__main__': main()
