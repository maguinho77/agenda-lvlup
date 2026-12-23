// Entrega los datos de instalación de cada barbería, para que el ícono guardado lleve su nombre.
// El resto del sitio son archivos estáticos y no pasa por aquí.
const icons = [['192', 'any'], ['512', 'any'], ['512', 'maskable']].map(([s, purpose]) => ({ src: `/img/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose }));
export default {
  async fetch(req, env) {
    const slug = new URL(req.url).pathname.match(/^\/app\/([a-z0-9-]{1,60})\.webmanifest$/)?.[1];
    if (!slug || !['GET', 'HEAD'].includes(req.method)) return new Response('No encontrado', { status: 404 });
    let s, ok = false;
    try {
      const r = await fetch(env.SB_URL + '/rest/v1/rpc/ag_shop', { method: 'POST', headers: { apikey: env.SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_slug: slug }), signal: AbortSignal.timeout(5000) });
      ok = r.ok; if (ok) s = await r.json();
    } catch { }
    if (ok && !s) return new Response('No encontrado', { status: 404 });
    const name = s?.name || 'Mi barbería', url = '/?b=' + slug, color = s?.color || '#101113';
    return new Response(JSON.stringify({ id: url, name, short_name: name, lang: 'es-CL', start_url: url, scope: '/', display: 'standalone', background_color: color, theme_color: color, icons }),
      { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': ok ? 'public, max-age=300' : 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
};
