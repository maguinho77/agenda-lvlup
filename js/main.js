import { CFG, DEMO, EMBED, $, store, esc, bind, toast } from './util.js';
import { api } from './api.js';
import { cliente } from './cliente.js';
import { panel } from './panel.js';
const app = $('#app'), qs = new URLSearchParams(location.search);
export const slug = DEMO ? 'el-filo' : (qs.get('b') || CFG.slug || store.get('slug') || '');
let shop, seq = 0;
async function route() {
  const h = location.hash.slice(1), my = ++seq;
  try {
    if (h.startsWith('panel') || h === 'crear') return await panel(app, h, slug);
    if (!shop && slug) shop = await api('ag_shop', { p_slug: slug });
    if (my !== seq) return;
    if (!shop) return hello();
    if (!DEMO) store.set('slug', shop.slug); document.title = shop.name;
    await cliente(app, h, shop);
  } catch (e) {
    app.innerHTML = `<div class="load"><p>${esc(e.message)}</p><button class="btn" data-act="r">Reintentar</button></div>`; bind(app, { r: route });
  }
}
function hello() {
  if (!slug) return location.replace('barberias.html');
  app.innerHTML = `<div class="login"><h1>${slug ? 'No encontramos esa barbería' : 'Agenda para barberías'}</h1><p class="mut">Para reservar, abre el link o escanea el código QR que te dio tu barbería.</p>
  <div class="row"><a class="btn" href="#panel">Entrar como equipo</a><a class="btn alt" href="#crear">Tengo un código</a></div></div>`; bind(app, {});
}
export const refreshShop = () => { shop = null; };
addEventListener('hashchange', () => { $('#dlg').open && $('#dlg').close(); route(); scrollTo(0, 0); });
route();
if (!EMBED) {
  // iPhone abre la página actual desde el ícono; en el resto se usa el manifiesto
  if (!/iPhone|iPad|iPod/.test(navigator.userAgent)) { const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.json'; document.head.append(l); }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
}
