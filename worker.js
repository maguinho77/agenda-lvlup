// Entrega el nombre y el ícono con que cada barbería se guarda en la pantalla de inicio.
// El resto del sitio son archivos estáticos y no pasa por aquí.
const own = base => [['192', 'any'], ['512', 'any'], ['512', 'maskable']].map(([s, purpose]) => ({ src: `${base}/img/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose }));
// Accesos rápidos de Android: salen al mantener apretado el ícono guardado
const atajos = (base, go, panel) => (panel ? [['Agenda', 'panel-agenda', 'agenda'], ['Sumar sello', 'panel-sellos', 'sello'], [base ? 'Clientas' : 'Clientes', 'panel-clientes', 'clientes']] : [['Reservar', 'reservar', 'agenda'], ['Mis horas', 'mis-horas', 'hora'], ['Mi tarjeta', 'tarjeta', 'sello']])
  .map(([name, h, i]) => ({ name, short_name: name, url: `${go}#${h}`, icons: [{ src: `${base}/img/atajos/${i}.png`, sizes: '96x96', type: 'image/png' }] }));
const no = () => new Response('No encontrado', { status: 404 });
const rpc = async (env, fn, slug, x) => {
  const r = await fetch(`${env.SB_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: env.SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_slug: slug, ...x }), signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error('Sin respuesta'); return r.json();
};
export default {
  async fetch(req, env, ctx) {
    if (!['GET', 'HEAD'].includes(req.method)) return no();
    const [, base = '', slug, v, w, k] = new URL(req.url).pathname.match(/^(\/glow)?\/app\/([a-z0-9-]{1,60})(?:\.webmanifest|\/([0-9a-f]{8})\.png|\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.img|\/c-([0-9a-f]{8})\.img)$/) || [];
    if (!slug) return no(); const glow = !!(base || env.GLOW); // Level Glow, para salones, vive en /glow/ o en su propia dirección
    if (slug === '807studio') return Response.redirect(new URL(req.url.replace('/807studio', '/307studio')), 302); // link antiguo de 307 Studio
    if (w || k) { // foto de un trabajo o banner: cada versión tiene su dirección, así que se guarda por mucho tiempo
      const c = globalThis.caches?.default, key = new Request(new URL(req.url).origin + new URL(req.url).pathname), hit = await c?.match(key); if (hit) return hit;
      let d; try { d = await (w ? rpc(env, 'ag_work_photo', slug, { p_id: w }) : rpc(env, 'ag_cover', slug)); } catch { return new Response('Intenta de nuevo', { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
      const m = /^data:(image\/(?:webp|png|jpeg));base64,(.+)$/.exec(d || ''); if (!m) return no();
      const r = new Response(Uint8Array.from(atob(m[2]), c => c.charCodeAt(0)), { headers: { 'Content-Type': m[1], 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' } });
      ctx?.waitUntil(c?.put(key, r.clone()) ?? Promise.resolve()); return r;
    }
    if (v) {
      let d; try { d = await rpc(env, 'ag_icon', slug); } catch { return new Response('Intenta de nuevo', { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
      if (!d) return no();
      return new Response(Uint8Array.from(atob(d.split(',')[1]), c => c.charCodeAt(0)), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' } });
    }
    let s, ok = true; try { s = await rpc(env, 'ag_shop', slug); } catch { ok = false; }
    if (ok && !s) return no();
    const name = s?.name || (glow ? 'Mi salón' : 'Mi barbería'), url = base + '/?b=' + slug, color = s?.color || (glow ? '#f9cfdc' : '#101113');
    const icons = s?.icon_v ? ['any', 'maskable'].map(purpose => ({ src: `${base}/app/${slug}/${s.icon_v}.png`, sizes: '192x192', type: 'image/png', purpose })) : own(base);
    // En iPhone va sin dirección de inicio: así el ícono abre la página desde donde se guardó, que lleva el perfil del cliente
    const q = new URL(req.url).searchParams, go = q.has('panel') ? url + '&panel=1' : url; // el panel se guarda aparte de la página de reservas
    const from = q.has('ios') ? {} : { id: go, start_url: q.has('panel') ? go + '#panel' : go, scope: base + '/' };
    return new Response(JSON.stringify({ ...from, ...(q.has('ios') ? {} : { shortcuts: atajos(base, go, q.has('panel')) }), name, short_name: name, lang: 'es-CL', display: 'standalone', background_color: color, theme_color: color, icons }),
      { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': ok ? 'public, max-age=300' : 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
};
