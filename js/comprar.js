// Compra en línea de Level App. El precio y el acceso los decide el servidor; aquí solo se muestran
import { esc, clp, cuadro, conviene, detalle } from './planes.js';
const C = window.CFG, $ = q => document.querySelector(q), m = $('#m'), u = new URLSearchParams(location.search);
const mem = { get() { try { return localStorage.getItem('level-compra') || ''; } catch { return ''; } }, set(v) { try { v ? localStorage.setItem('level-compra', v) : localStorage.removeItem('level-compra'); } catch { } } };
const WA = t => 'https://wa.me/56934836870?text=' + encodeURIComponent(t), glow = u.get('t') === 'glow';
async function pide(path, body, token) {
  let r; try { r = await fetch(C.url + path, { method: 'POST', headers: { apikey: C.key, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) }); } catch { throw new Error('Sin conexión. Revisa tu internet e intenta de nuevo.'); }
  const j = await r.json().catch(() => null); if (!r.ok) throw new Error(j?.error_description || j?.error || j?.message || j?.msg || 'No pudimos continuar. Intenta de nuevo.'); return j;
}
const rpc = (f, a = {}) => pide('/rest/v1/rpc/' + f, a), venta = b => pide('/functions/v1/ag-sale', b), plazo = n => n ? `por ${n} ${n === 1 ? 'mes' : 'meses'}` : 'sin vencimiento';
const aviso = (h, p, b) => { m.innerHTML = `<div class="fin"><h1>${h}</h1><p class="le">${p}</p><div class="rw">${b}</div></div>`; };
const INCLUYE = 'Todos los planes traen lo mismo: reservas en línea, recordatorios, pagos, tarjeta de sellos, reseñas y gift cards. Es un solo pago, no se renueva ni se cobra solo.';
const precios = l => `${cuadro(l)}<p class="no">${INCLUYE}</p>`;
const plan = (p, l, on) => `<label class="op"><input type="radio" name="plan" value="${esc(p.id)}" required ${on ? 'checked' : ''}><span><b>${esc(p.name)}</b><b class="gr">${clp(p.price)}</b><small>${p === conviene(l) ? 'El más conveniente. ' : ''}${detalle(p, l)}</small></span></label>`;
const limpio = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 36).replace(/-$/, '');
const libre = async x => !(await rpc('ag_shop', { p_slug: x }));

function formulario(s) {
  const r = s.renew, enPrueba = !!r?.trial, dias = s.trial === 1 ? '1 día' : `${s.trial} días`; let gratis = s.trial > 0 && !r, glw = r ? r.rubro === 'belleza' : glow, link = '', propio = false, turno = 0;
  const sel = Math.max(0, s.plans.findIndex(p => p.id === r?.plan)), pr = s.mp ? 'mp' : 'flow', base = () => `${location.host}/${glw ? 'glow/' : ''}?b=`;
  document.title = r ? 'Pagar Level App' : 'Contratar Level App';
  m.innerHTML = `<div class="ti"><h1>${r ? enPrueba ? `Elige el plan de ${esc(r.name)}` : `Renueva ${esc(r.name)}` : gratis ? `Prueba tu agenda ${dias} gratis` : 'Tu agenda en línea, hoy mismo'}</h1><p class="le">${enPrueba ? 'Al pagar, tu página sigue recibiendo reservas con todo lo que ya configuraste.' : r ? 'Al pagar, el tiempo se suma solo a tu página. No pierdes los días que te quedan.' : 'Completa tus datos y tu página queda lista para recibir reservas.'}</p></div>
  <form id="f" class="${r ? 'ren' : ''}">
  ${r ? '' : `<section class="lo"><fieldset><legend>¿Qué tienes?</legend><div class="ru"><label><input type="radio" name="rubro" value="barberia" ${glw ? '' : 'checked'}><img src="img/fachada.webp" alt="" width="2000" height="900"><b>Barbería</b></label><label><input type="radio" name="rubro" value="belleza" ${glw ? 'checked' : ''}><img src="glow/img/fachada.webp" alt="" width="2000" height="900" class="g"><b>Salón de belleza</b></label></div></fieldset>
  <label class="la" for="s">¿Cómo se llama?</label><input class="tx" id="s" name="shop" autocomplete="organization" required minlength="2" maxlength="60" placeholder="Nombre de tu local"></section>
  <aside class="mu" aria-hidden="true"><div class="pa"><img alt="" id="mi"><div class="pt"><b id="mn"></b><small>Abierto hasta las 20:00</small></div><div class="ps"></div></div></aside>`}
  <section class="da"><div id="ps"><h2>${s.plans.length === 1 ? 'Tu plan' : 'Elige tu plan'}</h2><div class="pls">${s.plans.map((p, i) => plan(p, s.plans, i === sel)).join('')}</div>
  <h2>Cómo quieres pagar</h2>${s.mp ? `<label class="op"><input type="radio" name="provider" value="mp" ${pr === 'mp' ? 'checked' : ''}><span><b>Mercado Pago</b><small>Débito, saldo o crédito${s.cuotas > 1 ? ` en hasta ${s.cuotas} cuotas` : ''}.</small></span></label>` : ''}${s.flow ? `<label class="op"><input type="radio" name="provider" value="flow" ${pr === 'flow' ? 'checked' : ''}><span><b>Flow</b><small>Webpay con débito o crédito, con las cuotas que te ofrezca tu banco.</small></span></label>` : ''}<p class="no">Las cuotas y su costo los define tu banco o la empresa de pago. Los ves antes de confirmar.</p></div>
  <h2>Tus datos</h2>${r ? '' : `<div id="lk"><label class="la" for="l">El link de tu página</label><input class="tx" id="l" maxlength="40" autocapitalize="none" autocomplete="off" spellcheck="false" required aria-describedby="ln"><p class="no" id="ln"><b id="lb"></b>Es el que compartes en Instagram. Después no se puede cambiar.</p><div id="tp" hidden><label class="la" for="t">¿Qué ofreces?</label><select class="tx" id="t"><option value="unas">Uñas</option><option value="pestanas">Pestañas y cejas</option><option value="cabello">Peluquería</option><option value="todo">De todo un poco</option></select></div></div>`}
  <div class="do"><div><label class="la" for="n">Tu nombre</label><input class="tx" id="n" name="name" autocomplete="name" required minlength="2" maxlength="40"></div><div><label class="la" for="p">WhatsApp</label><input class="tx" id="p" name="phone" type="tel" autocomplete="tel" placeholder="9 1234 5678" required></div></div>
  <label class="la" for="e">Correo</label><input class="tx" id="e" name="email" type="email" autocomplete="username" required maxlength="120">
  <div id="cl"><label class="la" for="c">Crea una contraseña</label><input class="tx" id="c" type="password" autocomplete="new-password" minlength="8" aria-describedby="cn"><p class="no" id="cn">Mínimo 8 caracteres. Con ella y tu correo entras a tu panel.</p></div>
  <label class="ck"><input type="checkbox" name="consent" required><span>Acepto las <a href="#con">condiciones</a> y la <a href="privacidad.html" target="_blank">política de privacidad</a>.</span></label>
  <button class="bt w" type="submit" id="b"></button><p class="er" id="er" role="alert" hidden></p>${gratis ? '<p class="no ce" id="st">Sin tarjeta. No se cobra nada solo.</p><button type="button" id="md"></button>' : ''}</section></form>
  <section class="pv" id="pv"><h2>Después de la prueba, eliges</h2>${precios(s.plans)}</section>
  <details id="con"><summary>Condiciones</summary><ul>${gratis ? `<li>La prueba dura ${dias} desde que creas tu página. Es una por local.</li><li>No pedimos tarjeta y no se cobra nada solo. Al terminar, eliges un plan y lo pagas para seguir.</li><li>Si no lo pagas, tu página deja de recibir reservas en línea. Tus datos quedan guardados y vuelve apenas pagues.</li>` : ''}<li>Cada plan es un pago único. No se renueva ni se cobra solo.</li><li>${enPrueba ? 'El plazo empieza cuando termina tu prueba, así que no pierdes los días que te quedan.' : r ? 'El plazo se suma a la fecha de término actual.' : gratis ? 'El plazo de tu plan empieza cuando termina la prueba.' : 'Si tu plan tiene plazo, empieza a correr el día en que creas tu página.'}</li><li>Los pagos de tus propios clientes llegan directo a tu cuenta. Mercado Pago o Flow te cobran su comisión por esos pagos.</li><li>Si algo sale mal con tu compra, escríbenos por WhatsApp al +56 9 3483 6870.</li></ul></details>`;
  const f = $('#f'), b = $('#b'), er = $('#er');
  const SV = [[['Corte', 12000], ['Corte + barba', 18000], ['Barba', 8000]], [['Esmaltado permanente', 16000], ['Kapping gel', 22000], ['Pedicure spa', 20000]]];
  // Muestra: así se ve la página con el nombre que va escribiendo
  const muestra = () => { if (r) return; glw = f.rubro.value === 'belleza'; const a = $('.mu'); a.classList.toggle('g', glw); $('#mi').src = `${glw ? 'glow/' : ''}img/fachada.webp`; $('#mn').textContent = $('#s').value.trim() || (glw ? 'Tu salón' : 'Tu barbería'); $('.ps').innerHTML = SV[+glw].map(([n, p]) => `<div><span>${n}</span><b>${clp(p)}</b></div>`).join(''); $('#lb').textContent = $('#l').value ? base() + $('#l').value : ''; $('#l').required = gratis; $('#tp').hidden = !glw || !gratis; };
  const tot = () => { const p = s.plans.find(p => p.id === f.plan.value); b.textContent = gratis ? `Empezar mis ${dias} gratis` : p ? `Ir a pagar ${clp(p.price)}` : 'Ir a pagar'; $('#ps').hidden = gratis; $('#pv').hidden = $('#cl').hidden = !gratis; $('#c').required = gratis; if ($('#lk')) $('#lk').hidden = !gratis; if ($('#st')) $('#st').hidden = !gratis; if ($('#md')) $('#md').textContent = gratis ? 'Prefiero pagar ahora' : `Mejor pruebo ${dias} gratis`; muestra(); };
  // Propone un link libre a partir del nombre; si la persona lo escribe a mano, solo se revisa
  async function busca() {
    const yo = ++turno, n = limpio(propio ? $('#l').value : $('#s').value); if (!n) return link = '';
    const x = n.length < 3 ? n + (glw ? '-salon' : '-barberia') : n; for (const k of propio ? [''] : ['', '-2', '-3', '-4', '-5']) { if (await libre(x + k)) { if (yo === turno) { link = x + k; $('#l').value = link; er.hidden = true; muestra(); } return link; } if (yo !== turno) return link; }
    link = ''; throw new Error('Ese link ya está ocupado. Escribe otro.');
  }
  const falla = e => { er.textContent = e.message; er.hidden = false; };
  f.onchange = e => { if (e.target.id === 's' && !propio) busca().catch(() => { }); if (e.target.id === 'l') { propio = !!e.target.value.trim(); busca().catch(falla); } tot(); }; f.oninput = e => { if (e.target.id === 's') { muestra(); if (!propio) $('#l').value = limpio(e.target.value); } if ($('#lb') && /^[sl]$/.test(e.target.id)) muestra(); }; tot();
  if ($('#md')) $('#md').onclick = () => { gratis = !gratis; er.hidden = true; tot(); if (!gratis) $('#ps').scrollIntoView({ behavior: 'smooth' }); };
  $('.ck a').onclick = e => { e.preventDefault(); const d = $('#con'); d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  f.onsubmit = async e => {
    e.preventDefault(); if (b.disabled) return; er.hidden = true; b.disabled = true; b.textContent = gratis ? 'Creando tu página…' : 'Abriendo el pago…';
    try {
      const v = Object.fromEntries(new FormData(f)); if (gratis) return await prueba(v, await busca(), $('#c').value, $('#t').value);
      const x = await venta({ action: 'start', ...v, shop: r ? r.name : v.shop, rubro: r ? r.rubro : v.rubro, consent: !!v.consent, renew: r?.slug || '', site: location.origin + '/' });
      if (!/^https:\/\/([a-z0-9-]+\.)*(mercadopago\.(cl|com)|flow\.cl)\//.test(x.url)) throw new Error('No pudimos abrir el pago. Intenta de nuevo.');
      mem.set(x.token); location.href = x.url;
    } catch (e) { falla(e); b.disabled = false; tot(); }
  };
}
// Prueba en un solo paso: reserva el acceso, crea la cuenta, crea la página y entra al panel. Si se corta a medio camino, repetir el envío continúa donde quedó
async function prueba(v, slug, clave, tipo) {
  const g = v.rubro === 'belleza', mail = v.email.trim(), o = await rpc('ag_trial_start', { p: { rubro: v.rubro, name: v.name, shop: v.shop, phone: v.phone, email: mail, consent: !!v.consent } });
  let ya = false; try { await pide('/functions/v1/ag-signup', { code: o.code, email: mail, password: clave }); } catch (e) { if (!/ya tiene cuenta/.test(e.message)) throw e; ya = true; }
  let j; try { j = await pide('/auth/v1/token?grant_type=password', { email: mail, password: clave }); } catch (e) { throw ya ? new Error('Ese correo ya tiene una cuenta. Escribe la contraseña de esa cuenta, o usa otro correo.') : e; }
  const id = await pide('/rest/v1/rpc/ag_use_code' + (g ? '_belleza' : ''), { p_code: o.code, p_shop: v.shop.trim(), p_slug: slug, p_barber: v.name.trim(), ...(g ? { p_tipo: tipo } : {}) }, j.access_token), k = g ? 'glow-' : 'lvlup-';
  if (g) await pide('/rest/v1/rpc/ag_save_brand', { p_biz: id, p_color: '#ead0c9', p_accent: '#8c4a52', p_logo: '' }, j.access_token).catch(() => { });
  localStorage.setItem(k + 'ses', JSON.stringify({ at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in - 60) * 1000, email: j.user?.email })); localStorage.setItem(k + 'biz', JSON.stringify(id));
  location.href = (g ? 'glow/' : './') + '#panel-guia';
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
    if (!s.on || !s.plans.length || (u.get('renueva') && !s.renew)) return aviso('Conversemos', 'Por ahora la contratación es por WhatsApp. Cuéntanos de tu local y te lo dejamos listo.' + (s.plans?.length && !u.get('renueva') ? `</p>${precios(s.plans)}<p hidden>` : ''), `<a class="bt" href="${WA('Hola, quiero contratar Level App para mi local.')}" target="_blank" rel="noopener">Escribir por WhatsApp</a><a class="bt s" href="level">Conocer Level App</a>`);
    formulario(s);
  } catch (e) { aviso('No pudimos cargar', esc(e.message), '<button class="bt" id="re">Reintentar</button>'); $('#re').onclick = inicio; }
}
inicio();
