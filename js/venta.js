// Páginas de venta: muestra los precios siempre, y el botón para probar o contratar solo cuando la venta en línea está encendida
const C = window.CFG, todos = q => document.querySelectorAll(q), esc = s => String(s ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x]);
const lista = l => `<style>.pcs{margin:0!important;display:block!important;border-top:1px solid color-mix(in srgb,currentColor 24%,transparent)}.pcs div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 18px;padding:20px 0;border-bottom:1px solid color-mix(in srgb,currentColor 24%,transparent)}.pcs dt,.pcs dd{margin:0!important;color:inherit!important;font-size:22px!important;font-weight:600!important;letter-spacing:-.02em;max-width:none!important}.pcs small{grid-column:1/-1;font-size:16px;opacity:.75}</style><dl class="pcs">${l.map(p => `<div><dt>${esc(p.name)}</dt><dd>$${Number(p.price).toLocaleString('es-CL')}</dd>${p.note ? `<small>${esc(p.note)}</small>` : ''}</div>`).join('')}</dl>`;
if (!C.demo) fetch(C.url + '/rest/v1/rpc/ag_sale_info', { method: 'POST', headers: { apikey: C.key, 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.ok ? r.json() : 0).then(s => {
  if (!s?.plans?.length) return;
  todos('[data-precios]').forEach(e => { e.querySelector('[data-lista]').innerHTML = lista(s.plans); e.hidden = false; });
  if (!s.on) return;
  todos('[data-venta]').forEach(e => { e.hidden = false; if (s.trial > 0) (e.querySelector('a') || e).textContent = `Probar ${s.trial === 1 ? '1 día' : s.trial + ' días'} gratis`; });
  todos('[data-segundo]').forEach(e => e.dataset.segundo === 'quita' ? e.hidden = true : e.classList.add(e.dataset.segundo));
}).catch(() => { });
