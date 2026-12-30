// Muestra el botón para contratar en línea solo cuando la venta automática está encendida
const C = window.CFG, b = document.querySelectorAll('[data-venta]');
if (b.length && !C.demo) fetch(C.url + '/rest/v1/rpc/ag_sale_info', { method: 'POST', headers: { apikey: C.key, 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.ok ? r.json() : 0).then(s => { if (s?.on && s.plans.length) b.forEach(e => { e.hidden = false; if (s.trial > 0) (e.querySelector('a') || e).textContent = `Probar ${s.trial === 1 ? '1 día' : s.trial + ' días'} gratis`; }); }).catch(() => { });
