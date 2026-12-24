// Entrega el nombre y el ícono con que cada barbería se guarda en la pantalla de inicio.
// El resto del sitio son archivos estáticos y no pasa por aquí.
const own = base => [['192', 'any'], ['512', 'any'], ['512', 'maskable']].map(([s, purpose]) => ({ src: `${base}/img/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose }));
const no = () => new Response('No encontrado', { status: 404 });
const rpc = async (env, fn, slug) => {
  const r = await fetch(`${env.SB_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: env.SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_slug: slug }), signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error('Sin respuesta'); return r.json();
};
export default {
  async fetch(req, env) {
    if (!['GET', 'HEAD'].includes(req.method)) return no();
    const [, base = '', slug, v] = new URL(req.url).pathname.match(/^(\/glow)?\/app\/([a-z0-9-]{1,60})(?:\.webmanifest|\/([0-9a-f]{8})\.png)$/) || [];
    if (!slug) return no(); const glow = !!(base || env.GLOW); // Level Glow, para salones, vive en /glow/ o en su propia dirección
    if (slug === '807studio') return Response.redirect(new URL(req.url.replace('/807studio', '/307studio')), 302); // link antiguo de 307 Studio
    if (v) {
      let d; try { d = await rpc(env, 'ag_icon', slug); } catch { return new Response('Intenta de nuevo', { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
      if (!d) return no();
      return new Response(Uint8Array.from(atob(d.split(',')[1]), c => c.charCodeAt(0)), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' } });
    }
    let s, ok = true; try { s = await rpc(env, 'ag_shop', slug); } catch { ok = false; }
    if (ok && !s) return no();
    const name = s?.name || (glow ? 'Mi salón' : 'Mi barbería'), url = base + '/?b=' + slug, color = s?.color || (glow ? '#ff94bb' : '#101113');
    const icons = s?.icon_v ? ['any', 'maskable'].map(purpose => ({ src: `${base}/app/${slug}/${s.icon_v}.png`, sizes: '192x192', type: 'image/png', purpose })) : own(base);
    // En iPhone va sin dirección de inicio: así el ícono abre la página desde donde se guardó, que lleva el perfil del cliente
    const from = new URL(req.url).searchParams.has('ios') ? {} : { id: url, start_url: url, scope: base + '/' };
    return new Response(JSON.stringify({ ...from, name, short_name: name, lang: 'es-CL', display: 'standalone', background_color: color, theme_color: color, icons }),
      { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': ok ? 'public, max-age=300' : 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
};
