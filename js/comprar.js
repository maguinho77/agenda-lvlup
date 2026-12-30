// Compra en línea de Level App. El precio y el acceso los decide el servidor; aquí solo se muestran
const C = window.CFG, $ = q => document.querySelector(q), m = $('#m'), u = new URLSearchParams(location.search);
const esc = s => String(s ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x]), clp = n => '$' + Number(n).toLocaleString('es-CL');
const mem = { get() { try { return localStorage.getItem('level-compra') || ''; } catch { return ''; } }, set(v) { try { v ? localStorage.setItem('level-compra', v) : localStorage.removeItem('level-compra'); } catch { } } };
const WA = t => 'https://wa.me/56934836870?text=' + encodeURIComponent(t), glow = u.get('t') === 'glow';
async function pide(path, body) {
  let r; try { r = await fetch(C.url + path, { method: 'POST', headers: { apikey: C.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error('Sin conexión. Revisa tu internet e intenta de nuevo.'); }
  const j = await r.json().catch(() => null); if (!r.ok) throw new Error(j?.error || j?.message || 'No pudimos continuar. Intenta de nuevo.'); return j;
}
const rpc = (f, a = {}) => pide('/rest/v1/rpc/' + f, a), venta = b => pide('/functions/v1/ag-sale', b), plazo = n => n ? `por ${n} ${n === 1 ? 'mes' : 'meses'}` : 'sin vencimiento';
const aviso = (h, p, b) => { m.innerHTML = `<div class="fin"><h1>${h}</h1><p class="le">${p}</p><div class="rw">${b}</div></div>`; };
const precios = l => `<dl class="pr">${l.map(p => `<div><dt>${esc(p.name)}</dt><dd>${clp(p.price)}</dd>${p.note ? `<small>${esc(p.note)}</small>` : ''}</div>`).join('')}</dl>`;

function formulario(s) {
  let gratis = s.trial > 0 && !s.renew; const dias = s.trial === 1 ? '1 día' : `${s.trial} días`, enPrueba = !!s.renew?.trial, r = s.renew, una = s.plans.length === 1, pr = s.mp ? 'mp' : 'flow', g = r ? r.rubro === 'belleza' : glow;
  document.title = r ? 'Pagar Level App' : 'Contratar Level App'; const sel = Math.max(0, s.plans.findIndex(p => p.id === r?.plan));
  m.innerHTML = `<h1>${r ? enPrueba ? `Paga el plan de ${esc(r.name)}` : `Renueva ${esc(r.name)}` : gratis ? `Prueba tu agenda ${dias} gratis` : 'Tu agenda en línea, hoy mismo'}</h1><p class="le">${enPrueba ? 'Al pagar, tu página sigue recibiendo reservas con todo lo que ya configuraste.' : r ? 'Al pagar, el tiempo se suma solo a tu página. No pierdes los días que te quedan.' : gratis ? `Sin tarjeta y sin compromiso. Creas tu página, la usas ${dias} y eliges tu plan solo si decides quedarte.` : 'Eliges tu plan, pagas y creas tu página al instante con tu nombre, tu logo y tus precios.'}</p>
  <form id="f"><div class="pl"><div id="pv"><h2>Después de la prueba</h2>${precios(s.plans)}<p class="no">Un solo pago por el tiempo que elijas. No se renueva ni se cobra solo.</p></div><fieldset id="ps"><legend>${una ? 'Tu plan' : 'Elige tu plan'}</legend>${s.plans.map((p, i) => `<label class="op"><input type="radio" name="plan" value="${esc(p.id)}" required ${i === sel ? 'checked' : ''}><span><b>${esc(p.name)}</b><b>${clp(p.price)}</b><small>Pago único, ${plazo(p.months)}.${p.note ? ' ' + esc(p.note) : ''}</small></span></label>`).join('')}</fieldset>
  <fieldset id="pg"><legend>Cómo quieres pagar</legend>${s.mp ? `<label class="op"><input type="radio" name="provider" value="mp" ${pr === 'mp' ? 'checked' : ''}><span><b>Mercado Pago</b><small>Débito, saldo o crédito${s.cuotas > 1 ? ` en hasta ${s.cuotas} cuotas` : ''}.</small></span></label>` : ''}${s.flow ? `<label class="op"><input type="radio" name="provider" value="flow" ${pr === 'flow' ? 'checked' : ''}><span><b>Flow</b><small>Webpay con débito o crédito, con las cuotas que te ofrezca tu banco.</small></span></label>` : ''}<p class="no">Las cuotas disponibles y su costo los define tu banco o la empresa de pago. Los ves antes de confirmar.</p></fieldset></div>
  <div class="da"><h2>Tus datos</h2>${r ? '' : `<fieldset style="margin-bottom:0"><legend class="la" style="font-size:15px;letter-spacing:0;font-weight:600">¿Qué tienes?</legend><label class="op"><input type="radio" name="rubro" value="barberia" ${g ? '' : 'checked'}><span><b>Barbería</b><small>Usarás Level Cutz.</small></span></label><label class="op"><input type="radio" name="rubro" value="belleza" ${g ? 'checked' : ''}><span><b>Salón de belleza</b><small>Usarás Level Glow.</small></span></label></fieldset>`}
  <label class="la" for="n">Tu nombre</label><input class="tx" id="n" name="name" autocomplete="name" required minlength="2" maxlength="60">${r ? '' : '<label class="la" for="s">Nombre de tu local</label><input class="tx" id="s" name="shop" autocomplete="organization" required minlength="2" maxlength="60">'}
  <label class="la" for="p">WhatsApp</label><input class="tx" id="p" name="phone" type="tel" autocomplete="tel" placeholder="9 1234 5678" required><label class="la" for="e">Correo</label><input class="tx" id="e" name="email" type="email" autocomplete="email" required maxlength="120">
  <label class="ck"><input type="checkbox" name="consent" required><span>Acepto las condiciones de abajo y la <a href="privacidad.html" target="_blank">política de privacidad</a>.</span></label>
  <button class="bt w" type="submit" id="b">Ir a pagar</button><p class="er" id="er" role="alert" hidden></p>${gratis ? '<button type="button" id="md" style="display:block;width:100%;margin-top:10px;padding:14px;border:0;background:none;color:inherit;font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer"></button>' : ''}
  <details style="margin-top:22px" open><summary>Condiciones</summary><ul>${gratis ? `<li>La prueba dura ${dias} desde que creas tu página. Es una por local.</li><li>No pedimos tarjeta y no se cobra nada solo. Al terminar, eliges un plan y lo pagas para seguir.</li><li>Si no lo pagas, tu página deja de recibir reservas en línea. Tus datos quedan guardados y vuelve apenas pagues.</li>` : ''}<li>Cada plan es un pago único. No se renueva ni se cobra solo.</li><li>${enPrueba ? 'El plazo empieza cuando termina tu prueba, así que no pierdes los días que te quedan.' : r ? 'El plazo se suma a la fecha de término actual.' : gratis ? 'El plazo de tu plan empieza cuando termina la prueba.' : 'Si tu plan tiene plazo, empieza a correr el día en que creas tu página.'}</li><li>Los pagos de tus propios clientes llegan directo a tu cuenta. Mercado Pago o Flow te cobran su comisión por esos pagos.</li><li>Si algo sale mal con tu compra, escríbenos por WhatsApp al +56 9 3483 6870.</li></ul></details></div></form>`;
  const f = $('#f'), b = $('#b'), er = $('#er'), tot = () => { const p = s.plans.find(p => p.id === f.plan.value); b.textContent = gratis ? `Empezar mis ${dias} gratis` : p ? `Ir a pagar ${clp(p.price)}` : 'Ir a pagar'; $('#pg').hidden = $('#ps').hidden = gratis; $('#pv').hidden = !gratis; f.classList.toggle('gr', gratis); if ($('#md')) $('#md').textContent = gratis ? 'Prefiero pagar ahora' : `Mejor pruebo ${dias} gratis`; }; f.onchange = tot; tot();
  if ($('#md')) $('#md').onclick = () => { gratis = !gratis; er.hidden = true; tot(); if (!gratis) $('#ps').scrollIntoView({ behavior: 'smooth' }); };
  f.onsubmit = async e => {
    e.preventDefault(); if (b.disabled) return; er.hidden = true; b.disabled = true; b.textContent = gratis ? 'Preparando tu prueba…' : 'Abriendo el pago…';
    try {
      const v = Object.fromEntries(new FormData(f)); if (gratis) return prueba(await rpc('ag_trial_start', { p: { rubro: v.rubro, name: v.name, shop: v.shop, phone: v.phone, email: v.email, consent: !!v.consent } }));
      const x = await venta({ action: 'start', ...v, shop: r ? r.name : v.shop, rubro: r ? r.rubro : v.rubro, consent: !!v.consent, renew: r?.slug || '', site: location.origin + '/' });
      if (!/^https:\/\/([a-z0-9-]+\.)*(mercadopago\.(cl|com)|flow\.cl)\//.test(x.url)) throw new Error('No pudimos abrir el pago. Intenta de nuevo.');
      mem.set(x.token); location.href = x.url;
    } catch (e) { er.textContent = e.message; er.hidden = false; b.disabled = false; tot(); }
  };
}
function lista(o, t) {
  mem.set(o.renews ? '' : t);
  if (o.renews) return aviso('Pago recibido', `${esc(o.shop)} quedó con su plan pagado ${plazo(o.months)}. No tienes que hacer nada más.`, `<a class="bt" href="${o.rubro === 'belleza' ? 'glow/' : './'}#panel">Ir a mi panel</a>`);
  if (o.used) { mem.set(''); return aviso('Tu página ya está creada', 'Entra a tu panel con el correo y la contraseña que elegiste.', `<a class="bt" href="${o.rubro === 'belleza' ? 'glow/' : './'}#panel">Ir a mi panel</a>`); }
  if (o.status === 'void') { mem.set(''); return aviso('Esta compra fue anulada', 'Si crees que es un error, escríbenos.', `<a class="bt" href="${WA('Hola, mi compra de Level App aparece anulada.')}" target="_blank" rel="noopener">Escribir por WhatsApp</a>`); }
  m.innerHTML = `<div class="fin"><h1>Pago recibido. Ahora crea tu página</h1><p class="le">Elige tu correo y contraseña, y en unos minutos ${esc(o.shop)} queda recibiendo reservas.</p><p class="co">${esc(o.code)}</p><p class="no" style="margin:0">Este es tu código de acceso. Sirve una sola vez, y ya lo dejamos escrito en el paso siguiente.</p><div class="rw"><button class="bt" id="go">Crear mi página</button><a class="bt s" href="${WA(`Mi compra de Level App para ${o.shop}. Código: ${o.code}. Para seguir después: ${location.origin}/comprar?c=${t}`).replace('/56934836870', '/')}" target="_blank" rel="noopener">Guardarlo en mi WhatsApp</a></div></div>`;
  $('#go').onclick = () => crear(o);
}
const crear = o => { try { sessionStorage.setItem('level-alta', JSON.stringify({ code: o.code, email: o.email, shop: o.shop })); } catch { } location.href = (o.rubro === 'belleza' ? 'glow/' : './') + '#crear'; };
function prueba(o) {
  const d = o.days === 1 ? '1 día' : `${o.days} días`, u2 = `${location.origin}/${o.rubro === 'belleza' ? 'glow/' : ''}#crear`;
  m.innerHTML = `<div class="fin"><h1>Tu prueba está lista. Ahora crea tu página</h1><p class="le">Elige tu contraseña y en unos minutos ${esc(o.shop)} queda recibiendo reservas. Los ${d} empiezan cuando la creas.</p><p class="co">${esc(o.code)}</p><p class="no" style="margin:0">Este es tu código de acceso. Sirve una sola vez, y ya lo dejamos escrito en el paso siguiente.</p><div class="rw"><button class="bt" id="go">Crear mi página</button><a class="bt s" href="${WA(`Mi prueba de Level App para ${o.shop}. Código: ${o.code}. Para crear mi página: ${u2}`).replace('/56934836870', '/')}" target="_blank" rel="noopener">Guardarlo en mi WhatsApp</a></div></div>`; scrollTo(0, 0);
  $('#go').onclick = () => crear(o);
}
async function vuelta(t) {
  m.innerHTML = '<div class="fin"><h1>Revisando tu pago…</h1><p class="le">Toma unos segundos. No cierres esta página.</p></div>';
  for (let i = 0; i < 6; i++) {
    const o = await rpc('ag_order', { p_token: t }); if (!o) { mem.set(''); return aviso('No encontramos esta compra', 'Revisa que el link esté completo.', '<a class="bt" href="comprar">Ver planes</a>'); }
    if (o.status !== 'pending') return lista(o, t);
    try { if ((await venta({ action: 'check', token: t })).paid) continue; } catch { } await new Promise(r => setTimeout(r, 2500));
  }
  aviso('Todavía no vemos tu pago', 'Si ya pagaste, puede tardar unos minutos en confirmarse. Si no alcanzaste a pagar, puedes intentarlo de nuevo.', `<button class="bt" id="re">Revisar otra vez</button><a class="bt s" href="comprar?n=1${glow ? '&t=glow' : ''}">Volver a los planes</a><a class="bt s" href="${WA(`Hola, pagué Level App y aún no se confirma. Mi compra: ${location.origin}/comprar?c=${t}`)}" target="_blank" rel="noopener">Pedir ayuda</a>`);
  $('#re').onclick = () => inicio();
}
async function inicio() {
  try {
    const c = u.get('c'); if (c && /^[0-9a-f]{64}$/.test(c)) return await vuelta(c);
    const g = mem.get(); if (g && !u.has('n')) { const o = await rpc('ag_order', { p_token: g }); if (o?.status === 'paid' && !o.used && !o.renews) return lista(o, g); }
    const s = await rpc('ag_sale_info', { p_renew: u.get('renueva') || null });
    if (!s.on || !s.plans.length || (u.get('renueva') && !s.renew)) return aviso('Conversemos', 'Por ahora la contratación es por WhatsApp. Cuéntanos de tu local y te lo dejamos listo.' + (s.plans?.length && !u.get('renueva') ? `</p>${precios(s.plans)}<p class="no">Un solo pago por el tiempo que elijas. No se renueva ni se cobra solo.` : ''), `<a class="bt" href="${WA('Hola, quiero contratar Level App para mi local.')}" target="_blank" rel="noopener">Escribir por WhatsApp</a><a class="bt s" href="level">Conocer Level App</a>`);
    formulario(s);
  } catch (e) { aviso('No pudimos cargar', esc(e.message), '<button class="bt" id="re">Reintentar</button>'); $('#re').onclick = inicio; }
}
inicio();
