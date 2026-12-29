#!/usr/bin/env python3
"""Video corto para contarle a un salón de Level Glow lo nuevo de su app (1080 x 1920, sin sonido).
  python3 marketing/novedades.py salon.json Nombre carpeta      (MUESTRA=1 dibuja solo un cuadro por momento)
Usa la app en modo demostración con la marca del salón: no toca la base. Las reseñas y horas que muestra son de ejemplo."""
import sys, os, json, pathlib, subprocess
from playwright.sync_api import sync_playwright
import crear as C
G = C.WEB + 'glow/fonts/'; ANCHO, ALTO = 390, 640; W = 860; K = W / ANCHO; FPS = 30

class Salon(C.App):
    def __init__(s, nav, tienda, base):
        super().__init__(nav, tienda, base); s.p.set_viewport_size({'width': ANCHO, 'height': ALTO})
        S = s.estado(); sv = S['services']; S['biz'].update(gift_on=True, mp_on=False, flow_on=False)
        for i, r in enumerate(S['reviews']): r['service'] = sv[i % len(sv)]['name']
        S['reviews'][0]['reply'] = f"¡Gracias, Antonia! Te espero para la próxima."; s.p.evaluate("([k, v]) => localStorage.setItem(k, JSON.stringify(v))", [s.k, S]); s.abre()
    def api(s, f, **p): return s.p.evaluate("([f, p]) => import('./js/api.js').then(m => m.api(f, p))", [f, p])
    def ve(s, y, n=16):
        a = s.p.evaluate('scrollY'); o = []
        for i in range(1, n + 1): f = i / n; f = f * f * (3 - 2 * f); s.p.evaluate('y => scrollTo(0, y)', a + (y - a) * f); o.append(s.foto())
        return o

def escenas(a, nombre):
    p = a.p; w = p.wait_for_timeout; E = []
    def m(paso, dura, fotos=None, toque=None): E.append(dict(paso=paso, dura=dura, fotos=fotos or [a.foto()], toque=a.centro(toque) if toque else None))
    pos = lambda q, y=150: p.evaluate('scrollY') + q.bounding_box()['y'] - y
    # 1. la clienta pide varios servicios
    a.abre(); sv = p.locator('.svc'); p.evaluate('y => scrollTo(0, y)', pos(sv.nth(1), 90)); w(300)
    m(0, 1.3, toque=sv.nth(1)); sv.nth(1).click(); w(900); m(0, 1.1, toque=sv.nth(2)); sv.nth(2).click(); w(900); m(0, 2.6)
    # 2. cambiar servicios de una hora
    S = a.estado(); b = S['barbers'][0]['id']; s1, s2 = S['services'][0]['id'], S['services'][1]['id']; hoy = p.evaluate("new Date().toLocaleDateString('sv')")
    base = dict(p_barber=b, p_d=hoy, p_notes='')
    a.api('ag_staff_book', **base, p_service=s1, p_m=960, p_name='Josefa Vidal', p_phone='911114444')
    x = a.api('ag_staff_book', **base, p_service=s2, p_m=660, p_name='Antonia Rojas', p_phone='911115555'); a.api('ag_status', p_id=x['id'], p_status='done')
    p.evaluate("location.hash='panel'"); p.locator('[data-act=dm]').click(); p.wait_for_selector('.grid'); w(900); os.environ.get('VER') and p.screenshot(path='/tmp/v.png')
    h = p.locator('.ap', has_text='Josefa'); p.evaluate('y => scrollTo(0, y)', pos(h, 280)); w(300); m(1, 1.2, toque=h); h.click(); w(500)
    q = p.locator('[data-act=sx]'); m(1, 1.4, toque=q); q.click(); w(500); q = p.locator('.varios .chk').nth(2); m(1, 1.3, toque=q); q.click(); w(200); q = p.locator('#dlg [type=submit]'); m(1, 1.3, toque=q); q.click(); w(700); m(1, 1.5)
    # 3. reseñas
    h = p.locator('.ap', has_text='Antonia'); p.evaluate('y => scrollTo(0, y)', pos(h, 280)); w(3500); h.click(); w(500); q = p.locator('#dlg a', has_text='Pedir reseña'); m(2, 2, toque=q)
    a.abre(); r = p.locator('#resenas'); p.evaluate('y => scrollTo(0, y)', pos(r, 60)); w(400); m(2, 2.6)
    # 4. gift cards y preguntas
    p.evaluate("location.hash='panel-ajustes'"); w(1200); q = p.locator('main a,main button', has_text='Gift cards').first; p.evaluate('y => scrollTo(0, y)', pos(q, 330)); w(300); m(3, 1.6, toque=q)
    a.abre(); q = p.locator('#faq'); p.evaluate('y => scrollTo(0, y)', pos(q, 60)); w(400); m(3, 3)
    return E

PASOS = [('Varios servicios en una misma hora', 'Tu clienta los elige y la app suma tiempo y precio.'), ('Cambia los servicios cuando quieras', 'Toca la hora en tu agenda y agrega o quita.'),
    ('Pide reseñas a quienes ya atendiste', 'Se publican en tu página y puedes responderlas.'), ('Gift cards y preguntas frecuentes', 'Actívalas en Ajustes y aparecen en tu página.')]
JS = r"""
const S = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, $ = i => document.getElementById(i), E = T.escenas;
window.cuadro = async t => {
  const g = S(t, T.gancho - .45, T.gancho), f = S(t, T.fin - .45, T.fin);
  $('gancho').style.transform = `translateY(${-1920 * g}px)`; $('cierre').style.transform = `translateY(${1920 * (1 - f)}px)`;
  let u = Math.max(0, t - T.gancho), i = 0; while (i < E.length - 1 && u >= E[i].dura) u -= E[i++].dura;
  const e = E[i], q = Math.min(1, u / e.dura), cambio = i && E[i - 1].paso !== e.paso;
  const k = e.fotos[0]; if ($('f').dataset.k != k) { $('f').dataset.k = k; $('f').src = T.fotos[k]; }
  const prev = i ? E[i - 1].fotos[0] : k; if ($('p').dataset.k != prev) { $('p').dataset.k = prev; $('p').src = T.fotos[prev]; } $('f').style.opacity = i ? S(u, 0, .22) : 1;
  const o = $('dedo'), z = e.dura - u; if (e.toque && z < .75) { const v = 1 - z / .75; o.style.cssText = `left:${e.toque[0]}px;top:${e.toque[1]}px;opacity:${S(v, 0, .3) * (1 - S(v, .8, 1))};transform:translate(-50%,-50%) scale(${1.4 - S(v, 0, .5) * .55 + S(v, .7, 1) * .5})`; } else o.style.opacity = 0;
  $('paso').textContent = T.pasos[e.paso][0]; $('sub').textContent = T.pasos[e.paso][1]; $('txt').style.opacity = cambio ? S(u, 0, .35) : 1; $('ej').style.opacity = e.paso ? 1 : 0;
  await Promise.all([$('f').decode(), $('p').decode()]);
};"""
def main():
    tienda = pathlib.Path(sys.argv[1]).resolve(); nombre = sys.argv[2]; out = pathlib.Path(sys.argv[3]).resolve(); out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        nav = pw.chromium.launch(executable_path='/usr/bin/google-chrome'); a = Salon(nav, tienda.name, tienda.parent); es, fotos = escenas(a, nombre), []
        for e in es: n = len(fotos); fotos += e['fotos']; e['fotos'] = list(range(n, len(fotos))); e['toque'] = e['toque'] and [v * K for v in e['toque']]
        c, r = a.color, a.real.get('accent') or '#f3b9c8'; gan = 2.6; fin = gan + sum(e['dura'] for e in es); total = fin + 3.4
        pag = nav.new_page(); H = round(ALTO * K); L = 'font-family:I;font-weight:400;letter-spacing:0;line-height:1.08;text-wrap:balance'
        C.lienzo(pag, 1080, 1920, f"""<style>@font-face{{font-family:I;src:url({G}titulos.woff2)}}@font-face{{font-family:Q;src:url({G}letra.woff2);font-weight:100 900}}
#gancho,#cierre{{left:0;top:0;width:1080px;height:1920px;background:{c};color:#fff;padding:0 90px;display:flex;flex-direction:column;justify-content:center}}#gancho h1,#cierre h1{{{L}}}p{{font-family:Q!important;font-weight:400}}
#dedo{{position:absolute;width:104px;height:104px;border-radius:50%;background:{c}55;border:6px solid #fff;box-shadow:0 0 0 3px {c};opacity:0}}.tel img{{object-fit:cover}}</style>
<div id="txt" style="left:80px;top:96px;width:920px;color:{c}"><h2 id="paso" style="{L};font-size:88px"></h2><p id="sub" style="font-size:44px;margin-top:22px;text-wrap:balance"></p></div>
<div class="tel" style="left:{(1080 - W - 28) / 2}px;top:474px;width:{W + 28}px;height:{H + 28}px;border-color:{c};border-radius:70px"><img id="p" src="{fotos[0]}"><img id="f" src="{fotos[0]}"><i id="dedo"></i></div>
<p id="ej" style="left:80px;top:412px;font-size:30px;color:{c}">Nombres y reseñas de ejemplo</p>
<div id="gancho"><h1 style="font-size:190px">{C.esc(nombre)},</h1><h1 style="font-size:112px;color:{r};margin-top:26px">esto es lo nuevo en tu app</h1></div>
<div id="cierre"><h1 style="font-size:128px">Ya está todo en tu app</h1><p style="font-size:52px;margin-top:44px;color:{r}">Ciérrala y ábrela de nuevo para ver los cambios.</p><p style="font-size:40px;margin-top:90px">Level Glow</p></div>""", '#fbf1f3')
        pag.evaluate("d => { window.T = d }", dict(escenas=es, fotos=fotos, pasos=PASOS, gancho=gan, fin=fin)); pag.evaluate("Promise.all([document.fonts.load('40px I'), document.fonts.load('400 40px Q')]).then(() => 1)"); pag.add_script_tag(content=JS)
        pag.evaluate("async () => { window.KK = []; for (const s of T.fotos) { const i = new Image(); i.src = s; await i.decode(); KK.push(i); } }"); print('segundos', total, flush=True)
        t, cortes = gan, [0, gan]
        ms = [1]
        for i, e in enumerate(es): ms.append(t + max(.3, e['dura'] - .35)); t += e['dura']; (i + 1 == len(es) or es[i + 1]['paso'] != e['paso']) and cortes.append(t)
        ms.append(total - .5); cortes.append(total)
        if os.environ.get('MUESTRA'):
            for i, t in enumerate(ms): pag.evaluate('t => cuadro(t)', t); pag.screenshot(path=str(out / f'm{i:02}.jpg'), type='jpeg', quality=85)
            return
        cf = [round(x * FPS) for x in cortes]
        for j in range(len(cf) - 1):
            tmp = out / f'e{j}.tmp.mp4'; ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', str(FPS), '-i', '-', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', str(tmp)], stdin=subprocess.PIPE)
            for i in range(cf[j], cf[j + 1]): pag.evaluate('t => cuadro(t)', i / FPS); ff.stdin.write(pag.screenshot(type='jpeg', quality=92))
            ff.stdin.close(); assert ff.wait() == 0; tmp.rename(out / f'e{j}.mp4')
        (out / 'l.txt').write_text(''.join(f"file 'e{j}.mp4'\n" for j in range(len(cf) - 1)))
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-i', str(out / 'l.txt'), '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-shortest', '-c:v', 'copy', '-c:a', 'aac', '-movflags', '+faststart', str(out / 'novedades.mp4')], check=True)
main()
