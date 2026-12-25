import { CFG, DEMO, NAIL, EMBED, $, store, esc, bind, toast } from './util.js';
import { api, auth } from './api.js';
import { homeApp } from './inicio.js';
import { cliente } from './cliente.js';
import './vivo.js';
import { panel } from './panel.js';
const app = $('#app'), qs = new URLSearchParams(location.search);
// Si el salón cambió de link, el antiguo sigue sirviendo y se conserva el perfil guardado en el celular
function mudado(b) {
  const n = (CFG.mudados || {})[b]; if (!n) return b;
  for (const k of ['card-', 'appts-', 'guest-', 'push-']) { const v = store.get(k + b); if (v && !store.get(k + n)) store.set(k + n, v); store.set(k + b, null); }
  store.set('slug', n); if (qs.get('b')) { const u = new URL(location.href); u.searchParams.set('b', n); history.replaceState(null, '', u); } return n;
}
export const slug = DEMO ? (NAIL ? 'nailspot' : 'casa-petalo') : mudado(qs.get('b') || CFG.slug || store.get('slug') || '');
let shop, seq = 0;
async function route() {
  const h = auth.link(location.hash.slice(1)), my = ++seq;
  try {
    if (h.startsWith('panel') || /^(crear|clave|clave-nueva)$/.test(h)) { homeApp(); return await panel(app, h, slug); }
    if (!shop && slug) shop = await api('ag_shop', { p_slug: slug });
    if (my !== seq) return;
    if (!shop) return hello();
    if (!DEMO) store.set('slug', shop.slug); document.title = shop.name; homeApp(shop);
    // El ícono guardado abre la dirección actual: debe decir qué salón es
    if (!DEMO && !new URLSearchParams(location.search).has('b')) { const u = new URL(location.href); u.searchParams.set('b', shop.slug); history.replaceState(null, '', u); }
    await cliente(app, h, shop);
  } catch (e) {
    app.innerHTML = `<div class="load"><p>${esc(e.message)}</p><button class="btn" data-act="r">Reintentar</button></div>`; bind(app, { r: route });
  }
}
function hello() {
  if (!slug) return location.replace('salones.html');
  app.innerHTML = `<div class="login"><h1>${slug ? 'No encontramos ese salón' : 'Agenda para salones'}</h1><p class="mut">Para reservar, abre el link o escanea el código QR que te dio tu salón.</p>
  <div class="row"><a class="btn" href="#panel">Entrar como equipo</a><a class="btn alt" href="#crear">Tengo un código</a></div></div>`; bind(app, {});
}
export const refreshShop = () => { shop = null; };
addEventListener('hashchange', () => { $('#dlg').open && $('#dlg').close(); route(); scrollTo(0, 0); });
route();
if (!EMBED) {
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
}
