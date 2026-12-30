// Páginas de venta: muestra los precios siempre, y el botón para probar o contratar solo cuando la venta en línea está encendida
import { cuadro } from './planes.js';
const C = window.CFG, todos = q => document.querySelectorAll(q);
if (!C.demo) fetch(C.url + '/rest/v1/rpc/ag_sale_info', { method: 'POST', headers: { apikey: C.key, 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.ok ? r.json() : 0).then(s => {
  if (!s?.plans?.length) return;
  todos('[data-precios]').forEach(e => { e.querySelector('[data-lista]').innerHTML = cuadro(s.plans); e.hidden = false; });
  if (!s.on) return;
  todos('[data-venta]').forEach(e => { e.hidden = false; if (s.trial > 0) (e.querySelector('a') || e).textContent = `Probar ${s.trial === 1 ? '1 día' : s.trial + ' días'} gratis`; });
  todos('[data-segundo]').forEach(e => e.dataset.segundo === 'quita' ? e.hidden = true : e.classList.add(e.dataset.segundo));
}).catch(() => { });
