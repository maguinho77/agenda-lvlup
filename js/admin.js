// Level Admin: la app de quien administra la plataforma. Ventas, locales e interesados, sin entrar al panel de un local
import { $, esc, money, plural, cap, store, fphone, wa, toast, run, modal, closeModal, confirmBox, bind, copy, download, ico, theme } from './util.js';
import { api, auth, acceso } from './api.js';
import { instalar, instalada } from './inicio.js';
import { canPush, turnOn, turnOff, renew } from './avisos.js';
import { cargaVentas, ventasHtml, actsVentas, pruebas } from './ventas.js';
const app = $('#app'), APP = { name: 'Level Admin', icon: 'img/admin/icon-180.png' }, first = n => String(n).trim().split(/\s+/)[0];
const NAV = [['ventas', 'card', 'Ventas'], ['locales', 'scissors', 'Locales'], ['estadisticas', 'bars', 'Estadísticas'], ['interesados', 'people', 'Interesados']];
let me, view, L, S, G = [], leads = [], visto = 0;
const enPrueba = id => pruebas().find(t => t.biz === id), glow = s => G.includes(s.id), base = g => location.origin + (g ? '/glow/' : '/');

async function abrir() {
  theme(); if (!auth.in()) return login();
  try { me = await api('ag_me'); } catch (e) { if (!auth.in()) { toast(e.message, true); return login(); } return falla(e); }
  if (!me.platform) { app.innerHTML = '<div class="login"><h1>Esta app es del administrador</h1><p class="mut">Tu cuenta no administra la plataforma. Si tienes un local, entra a su panel.</p><p><a class="btn" href="./#panel">Ir a mi panel</a></p><button class="btn txt" data-act="out">Entrar con otra cuenta</button></div>'; return bind(app, acts); }
  renew('staff', 'x', 'push-staff', {});
  app.innerHTML = `<div class="mtop"><span class="big">Level Admin</span><button data-act="out">Cerrar sesión</button></div><div class="pn"><aside class="side"><div class="big">Level Admin</div><nav aria-label="Administrador">${NAV.map(([id, i, l]) => `<a href="#${id}">${ico[i]}<span>${l}</span></a>`).join('')}</nav><div class="sp"></div><button class="lk" data-act="out">Cerrar sesión</button></aside><main class="main" id="v"><p class="load">Cargando…</p></main></div>`;
  bind(app, acts); await datos();
}
function falla(e) { app.innerHTML = `<div class="load"><p>${esc(e.message)}</p><button class="btn" data-act="re">Reintentar</button></div>`; bind(app, acts); }
async function datos() {
  try { [L, leads, G] = await Promise.all([api('ag_admin'), api('ag_leads_list'), api('ag_belleza'), cargaVentas(), api('ag_admin_stats').then(r => S = r)]); } catch (e) { if (!auth.in()) { toast(e.message, true); return login(); } if (L) return toast(e.message, true); return falla(e); }
  visto = Date.now(); pinta();
}
function login() {
  theme(); L = null; app.innerHTML = `<div class="login"><img src="${APP.icon}" alt="" width="84" height="84" style="border-radius:20px;margin-bottom:22px"><h1>Level Admin</h1><p class="mut">Entra con tu correo de administrador.</p><form data-act="in"><label for="le">Correo</label><input id="le" name="email" type="email" autocomplete="username" required><label for="lp">Contraseña</label><input id="lp" name="password" type="password" autocomplete="current-password" required><button class="btn wide" style="margin-top:16px" type="submit">Entrar</button></form><p style="margin-top:20px"><a href="./#clave">¿Olvidaste tu contraseña?</a></p></div>`;
  bind(app, acts);
}
function pinta() {
  if (!L || !$('#v')) return; const h = location.hash.slice(1); view = NAV.some(n => n[0] === h) ? h : 'ventas';
  document.querySelectorAll('.side nav a').forEach(a => a.getAttribute('href') === '#' + view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  // En el celular los avisos se ofrecen después de guardar la app: en iPhone solo funcionan desde el ícono
  const pasos = `${instalada() ? '' : `<button class="btn alt" data-act="inst">${ico.plus} Guardar en inicio</button>`}${store.get('push-staff') || !instalada() && matchMedia('(pointer:coarse)').matches ? '' : `<button class="btn alt" data-act="pon">${ico.bell} Avisarme al celular</button>`}`;
  $('#v').innerHTML = (pasos ? `<div class="row tight" style="margin-bottom:16px">${pasos}</div>` : '') + { ventas: () => (ventasHtml() || '<p class="load">No pudimos cargar las ventas. <button class="btn" data-act="re">Reintentar</button></p>') + porFuera(), locales, estadisticas, interesados }[view]();
}
function locales() {
  return `<div class="hd"><h1>${plural(L.shops.length, 'local', 'locales')}</h1><div class="row tight"><button class="btn" data-act="mine">${ico.plus} Crear local</button><button class="btn alt" data-act="code">Código para un cliente</button></div></div><div class="g2"><section class="pane"><h2>Tus locales</h2><ul class="list">${L.shops.map(s => {
    const e = de(s.id), mio = !!e?.mine, u = `${base(glow(s))}?b=${encodeURIComponent(s.slug)}`;
    return `<li><span><b>${esc(s.name)}</b>${s.active ? '' : ' <span class="tag bad">En pausa</span>'}${enPrueba(s.id) ? ` <span class="tag gold">${new Date(enPrueba(s.id).until) > new Date() ? 'En prueba' : 'Prueba terminada'}</span>` : ''}<br><small class="mut">${glow(s) ? 'Salón' : 'Barbería'} ${mio ? glow(s) ? 'tuyo' : 'tuya' : 'de un cliente'}, desde el ${dia(s.created)}<br>${plural(s.month, 'reserva', 'reservas')} en 30 días</small></span><span class="row tight" style="justify-content:flex-end"><a class="btn alt" href="${esc(mio ? u + '&panel=1#panel-agenda' : u)}">${mio ? 'Abrir panel' : 'Ver página'}</a><button class="btn alt" data-act="mas" data-id="${s.id}" aria-label="Más opciones de ${esc(s.name)}">Más</button></span></li>`;
  }).join('') || '<li class="mut">Todavía no hay locales.</li>'}</ul></section><section class="pane"><h2>Códigos sin usar</h2><p class="mut">Cada código sirve una vez y crea un local nuevo.</p><ul class="list">${L.codes.map(k => `<li><span><b>${esc(k.code)}</b><br><small class="mut">${esc(k.note) || 'Sin nota'}</small></span><button class="btn alt" data-act="cp" data-t="${esc(k.code)}">Copiar</button></li>`).join('') || '<li class="mut">No hay códigos pendientes.</li>'}</ul></section></div>${respaldo()}`;
}
// Copia de los datos en un archivo. La fecha del último se recuerda en este dispositivo
function respaldo() {
  const u = store.get('respaldo'), d = u ? Math.floor((Date.now() - u) / 864e5) : null;
  return `<section class="pane" style="margin-top:20px"><h2>Respaldo</h2><p class="mut">Guarda una copia de todos los locales, reservas, clientes y sellos. Hazlo una vez por semana.</p><p>${u ? `Último en este dispositivo: <b>${dia(u)}</b>.${d >= 7 ? ' <span class="tag gold">Toca hacer uno nuevo</span>' : ''}` : 'Todavía no has hecho uno en este dispositivo.'}</p><button class="btn" data-act="bk">Descargar respaldo</button></section>`;
}
function interesados() {
  return `<div class="hd"><h1>Interesados</h1></div><section class="pane"><ul class="list">${leads.map(l => `<li><span><b>${esc(l.shop)}</b>, ${esc(l.name)}<br><small class="mut">${fphone(l.phone)}, ${new Date(l.created_at).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })}${l.note ? '. ' + esc(l.note) : ''}</small></span><span class="row tight" style="justify-content:flex-end"><a class="btn" href="${wa(l.phone, `Hola ${first(l.name)}, soy de Level App. Vi que te interesa la agenda para ${l.shop}. ¿Cuándo te acomoda una demostración de 10 minutos?`)}" target="_blank" rel="noopener">Escribir</a><button class="btn alt" data-act="ld" data-id="${l.id}">Quitar</button></span></li>`).join('') || '<li class="mut">Aquí llegan quienes llenan el formulario de tus páginas de venta.</li>'}</ul></section><p style="margin-top:16px">Tus páginas de venta: <a href="level" target="_blank" rel="noopener">Level App</a>, <a href="barberias" target="_blank" rel="noopener">Level Cutz</a> y <a href="glow/salones" target="_blank" rel="noopener">Level Glow</a>.</p>`;
}
// ───── Estadísticas. Son solo cuentas: ni nombres ni teléfonos de clientes, y los ingresos nada más que de los locales propios
const de = id => S?.shops.find(x => x.id === id), TZ = 'America/Santiago', dia = t => new Date(t).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ }), corto = d => new Date(d + 'T12:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'short' });
const barras = (l, f = n => n) => { const mx = Math.max(1, ...l.map(x => x[1])); return l.map(([n, v]) => `<div class="br"><span>${esc(n)}</span><i style="width:${v / mx * 100}%"></i><span class="num"><b>${f(v)}</b></span></div>`).join(''); };
const kp = l => `<div class="kp">${l.map(([v, t]) => `<div><div class="big num">${v}</div><span>${t}</span></div>`).join('')}</div>`;
// Sin reservas en el período anterior no hay con qué comparar
const cambio = (a, b) => !b ? '' : a === b ? ', igual que en los 30 anteriores' : `, ${Math.abs(a - b)} ${a > b ? 'más' : 'menos'} que en los 30 anteriores`;
// Un local activo de un cliente, con más de dos semanas y sin reservas nuevas, puede necesitar ayuda
const quieto = s => s.active && !s.mine && Date.now() - new Date(s.last || s.created) > 14 * 864e5;
// Ventas cobradas por transferencia o en efectivo
const MEDIO = { transferencia: 'Transferencia', efectivo: 'Efectivo', otro: 'Otro medio' }, hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ }), manual = () => S.hand.reduce((n, h) => n + h.amount, 0);
function porFuera() {
  return `<section class="pane" style="margin-top:20px"><h2>Ventas por fuera</h2><p class="mut">${S.hand.length ? `Has anotado <b class="num" style="color:var(--ink)">${money(manual())}</b> en ${plural(S.hand.length, 'venta', 'ventas')}.` : 'Anota aquí lo que te pagaron por transferencia o en efectivo, para que el total de tus estadísticas quede completo.'}</p><button class="btn" data-act="hv">${ico.plus} Anotar venta</button>${S.hand.length ? `<ul class="list" style="margin-top:14px">${S.hand.map(h => `<li><span><b>${esc(h.name)}</b>, ${money(h.amount)}<br><small class="mut">${MEDIO[h.method]}, ${corto(h.on)} ${h.on.slice(0, 4)}</small></span><button class="btn alt" data-act="hx" data-id="${h.id}" aria-label="Borrar la venta de ${esc(h.name)}">Borrar</button></li>`).join('')}</ul>` : ''}</section>`;
}
function anotar(biz = '') {
  modal('Anotar venta', `<form data-act="sv"><label for="h1">Local</label><select id="h1" name="b"><option value="">Otro o todavía sin página</option>${S.shops.map(s => `<option value="${s.id}"${s.id === biz ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select><div id="hn"><label for="h2">Nombre del cliente o local</label><input id="h2" name="n" maxlength="60"></div><div class="row"><div><label for="h3">Monto en pesos</label><input id="h3" name="a" type="number" inputmode="numeric" min="1" max="50000000" step="1" required></div><div><label for="h4">Cómo te pagó</label><select id="h4" name="m">${Object.entries(MEDIO).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div></div><label for="h5">Fecha del pago</label><input id="h5" name="d" type="date" required max="${hoy()}" value="${hoy()}"><div id="hu"><label for="h6">Pagado hasta (opcional)</label><input id="h6" name="u" type="date"><small class="mut">Así te aviso en “Por vencer” cuando le toque renovar.</small></div><button class="btn wide" style="margin-top:16px" type="submit">Guardar venta</button></form>`, {
    sv: (b, v) => run(b, async () => { await api('ag_admin_sale_add', { p_biz: v.b || null, p_name: v.n || '', p_amount: +v.a, p_method: v.m, p_on: v.d, p_until: v.b && v.u || null }); await datos(); closeModal(); toast('Venta anotada.'); })
  });
  const c = $('#h1'), f = () => { $('#hn').hidden = !!c.value; $('#h2').required = !c.value; $('#hu').hidden = !c.value; }; c.addEventListener('change', f); f();
}
function estadisticas() {
  const l = S.shops, su = k => l.reduce((n, s) => n + s[k], 0), mios = l.filter(s => s.mine).length, ini = S.months.findIndex(m => m.shops || m.appts || m.sold), M = S.months.slice(Math.max(0, ini)), mes = d => cap(new Date(d + 'T12:00').toLocaleDateString('es-CL', { month: 'long' }));
  return `<div class="hd"><h1>Estadísticas</h1></div>${kp([[l.length, `${l.length === 1 ? 'local' : 'locales'}: ${plural(mios, 'tuyo', 'tuyos')} y ${l.length - mios} de clientes`], [su('d30'), `reservas en 30 días${cambio(su('d30'), su('p30'))}`], [su('clients'), `clientes registrados, ${su('c30')} nuevos en 30 días`], [money(S.sales.total + manual()), `vendido: ${S.sales.n} en línea y ${S.hand.length} por fuera`]])}
  <div class="g2"><section class="pane"><h2>Cada local</h2><p class="mut">Ordenados por reservas en 30 días. Toca uno para ver el detalle.</p><ul class="list">${l.map(s => `<li><span><b>${esc(s.name)}</b>${s.active ? '' : ' <span class="tag bad">En pausa</span>'}${quieto(s) ? ' <span class="tag gold">Sin movimiento</span>' : ''}<br><small class="mut">${plural(s.d30, 'reserva', 'reservas')} en 30 días, ${plural(s.clients, 'cliente', 'clientes')}</small></span><button class="btn alt" data-act="est" data-id="${s.id}" aria-label="Ver detalle de ${esc(s.name)}">Ver</button></li>`).join('') || '<li class="mut">Cuando crees un local, aquí verás cómo va.</li>'}</ul></section>
  <div style="display:grid;gap:20px"><section class="pane"><h2>Reservas por mes</h2>${barras(M.map(m => [mes(m.m), m.appts]))}</section><section class="pane"><h2>Locales nuevos por mes</h2>${barras(M.map(m => [mes(m.m), m.shops]))}</section>${S.sales.n + S.hand.length ? `<section class="pane"><h2>Vendido por mes</h2>${barras(M.map(m => [mes(m.m), m.sold]), money)}</section>` : ''}</div></div>`;
}
function detalle(s) {
  const at = s.done + s.noshow, w = s.weeks.map((n, i) => { const d = new Date(Date.now() - (6 + 7 * (11 - i)) * 864e5); return [d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short', timeZone: TZ }), n, d]; }).filter(x => +x[2] + 7 * 864e5 > +new Date(s.created));
  modal(s.name, `<p class="mut">${s.rubro === 'belleza' ? 'Salón' : 'Barbería'} ${s.mine ? s.rubro === 'belleza' ? 'tuyo' : 'tuya' : 'de un cliente'}, desde el ${dia(s.created)}.${s.sold ? ` Te ha pagado ${money(s.sold)}.` : ''}${s.until ? ` Su plan llega hasta el ${corto(s.until)}.` : ''}</p>
  ${kp([[s.d30, `reservas en 30 días${cambio(s.d30, s.p30)}`], [s.clients, `clientes, ${s.c30} nuevos en 30 días`], ...(s.mine ? [[money(s.money), 'en servicios atendidos en 30 días']] : [])])}
  <h3>Reservas por semana</h3>${barras(w)}
  <h3 style="margin-top:18px">Últimos 30 días</h3><ul class="list"><li><span>Reservas hechas en línea</span><b>${s.online} de ${s.d30}</b></li><li><span>Horas atendidas</span><b>${s.done}</b></li><li><span>No vinieron</span><b>${s.noshow}${at ? ` (${Math.round(s.noshow / at * 100)}%)` : ''}</b></li><li><span>Canceladas</span><b>${s.cancelled}</b></li><li><span>Equipo</span><b>${plural(s.staff, 'persona', 'personas')}</b></li><li><span>Reservas en total</span><b>${s.total}</b></li><li><span>Última reserva</span><b>${s.last ? dia(s.last) : 'Ninguna'}</b></li></ul>
  ${!s.mine && s.phone ? `<a class="btn wide" style="margin-top:16px" href="${wa(s.phone, quieto(s) ? `Hola, soy de Level App. Vi que ${s.name} no ha recibido reservas nuevas hace un tiempo. ¿Te ayudo a moverla?` : `Hola, soy de Level App. ¿Cómo va todo con la agenda de ${s.name}?`)}" target="_blank" rel="noopener">Escribir al local</a>` : ''}`);
}
const link = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
function crear() {
  modal('Crear local', `<form data-act="sv"><label for="n1">¿Qué es?</label><select id="n1" name="t"><option value="barberia">Barbería</option><option value="todo">Salón de belleza completo</option><option value="unas">Salón de uñas</option><option value="pestanas">Pestañas y cejas</option><option value="cabello">Peluquería</option></select><label for="n2">Nombre del local</label><input id="n2" name="s" data-in="sl" required maxlength="60"><label for="n3">Link para reservar</label><input id="n3" name="l" required maxlength="40" autocapitalize="none" placeholder="el-filo"><small class="mut">Minúsculas, números y guiones. No se puede cambiar después.</small><label for="n4">Nombre de quien atiende</label><input id="n4" name="b" required maxlength="40"><small class="mut">Lo verán los clientes al reservar. Después puedes agregar al resto del equipo.</small><button class="btn wide" style="margin-top:16px" type="submit">Crear local</button></form>`, {
    sl: i => { $('#n3').value = link(i.value); },
    sv: (b, v) => run(b, async () => {
      const id = await api('ag_admin_create', { p_tipo: v.t, p_shop: v.s, p_slug: v.l, p_barber: v.b }), g = v.t !== 'barberia';
      if (g) await api('ag_save_brand', { p_biz: id, p_color: '#ead0c9', p_accent: '#8c4a52', p_logo: '' }).catch(() => { });
      await datos(); const u = `${base(g)}?b=${v.l}`;
      modal('Local creado', `<p><b>${esc(v.s)}</b> ya recibe reservas con servicios y horarios de ejemplo. Ábrelo para poner los reales, y cuando lo vendas toca Traspasar.</p><p class="mut" style="overflow-wrap:anywhere">${esc(u)}</p><div class="row"><a class="btn" href="${esc(u)}&panel=1#panel-guia">Configurar</a><button class="btn alt" data-act="cl">Copiar link</button><button class="btn alt" data-act="tr">Traspasar</button></div>${g ? '<p class="mut" style="margin-top:14px">La primera vez, Level Glow te pide entrar con este mismo correo.</p>' : ''}`, { cl: () => copy(u), tr: () => traspasar({ id, name: v.s }) });
    })
  });
}
const local = b => L.shops.find(s => s.id === b.dataset.id);
const acts = {
  ...actsVentas(datos), re: b => run(b, abrir), inst: () => instalar(APP), cp: b => copy(b.dataset.t),
  in: (b, v) => run(b, async () => { await auth.login(v.email.trim(), v.password); await abrir(); }),
  out: b => run(b, async () => { if (store.get('push-staff')) { await turnOff().catch(() => { }); store.set('push-staff', null); } await auth.logout(); login(); }),
  pon: b => { if (!canPush(['Toca el botón Compartir de Safari.', 'Elige “Agregar a inicio” y confirma.', 'Abre Level Admin desde el nuevo ícono y entra con tu correo.', 'Toca “Avisarme al celular”.'])) return; run(b, async () => { await turnOn('staff', {}); store.set('push-staff', true); pinta(); toast('Listo. Te enviamos una notificación de prueba.'); }); },
  ld: b => confirmBox('Quitar interesado', 'Se borra este contacto de la lista.', 'Quitar', async () => { await api('ag_lead_done', { p_id: b.dataset.id }); await datos(); }),
  code: () => modal('Código para un cliente', '<form data-act="sv"><label for="z1">¿Para quién es? (solo lo ves tú)</label><input id="z1" name="n" maxlength="60" placeholder="Barbería de Pedro"><button class="btn wide" style="margin-top:16px" type="submit">Crear código</button></form>', { sv: (b, v) => run(b, async () => { const k = await api('ag_admin_code', { p_note: v.n }); closeModal(); await datos(); copy(k); }) }),
  bk: () => confirmBox('Descargar respaldo', 'El archivo incluye nombres, teléfonos y correos de clientes. Guárdalo en un lugar privado y no lo compartas.', 'Descargar', async () => {
    const r = await api('ag_admin_backup'), n = r.data;
    download(`respaldo-level-app-${hoy()}.json`, new Blob([JSON.stringify(r)], { type: 'application/json' }));
    store.set('respaldo', Date.now()); pinta(); toast(`Respaldo descargado: ${plural(n.ag_businesses.length, 'local', 'locales')}, ${plural(n.ag_customers.length, 'cliente', 'clientes')} y ${plural(n.ag_appointments.length, 'reserva', 'reservas')}.`);
  }),
  mine: crear, hv: () => anotar(),
  hx: b => { const h = S.hand.find(x => x.id === b.dataset.id); confirmBox('Borrar venta', `Se borra el registro de ${h.name} por ${money(h.amount)}. No cambia nada en su página.`, 'Borrar', async () => { await api('ag_admin_sale_del', { p_id: h.id }); await datos(); }); }, est: b => detalle(de(b.dataset.id)),
  mas: b => { const s = local(b); modal(s.name, `<div class="row"><button class="btn" data-act="es">Estadísticas</button><button class="btn alt" data-act="hv">Anotar venta</button><button class="btn alt" data-act="cl">Copiar link</button><button class="btn alt" data-act="ac">${s.active ? 'Pausar' : 'Reactivar'}</button>${de(s.id)?.mine ? '' : '<button class="btn alt" data-act="rc">Recuperar acceso</button>'}<button class="btn alt" data-act="tr">Traspasar</button></div>`, { rc: x => run(x, () => recuperar(s)), es: () => detalle(de(s.id)), hv: () => anotar(s.id), cl: () => copy(`${base(glow(s))}?b=${s.slug}`), ac: x => pausar(x, s), tr: () => traspasar(s) }); }
};
function pausar(b, s) {
  const f = async on => { await api('ag_admin_active', { p_biz: s.id, p_on: on }); await datos(); toast(on ? 'Local reactivado.' : 'Local en pausa.'); };
  s.active ? confirmBox('Pausar ' + s.name, 'No recibirá reservas en línea. Sus datos y tarjetas se conservan.', 'Pausar', () => f(false)) : run(b, async () => { await f(true); closeModal(); });
}
// Un cliente que olvidó su contraseña: se crea un link de un solo uso y se envía por WhatsApp
async function recuperar(s) {
  const r = await acceso(s.id), u = `${base(glow(s))}#clave=${r.hash}`, t = `Hola, con este link defines una contraseña nueva para el panel de ${s.name}: ${u}\n\nSirve una vez y vence en una hora. No lo compartas.`;
  modal('Recuperar acceso', `<p>Link listo para la cuenta <b>${esc(r.email)}</b>. Sirve una vez y vence en una hora.</p><p class="note">Envíalo solo si el dueño te lo pidió. Quien tenga el link puede entrar a su panel.</p>${r.phone ? `<p class="mut">Contrató con el ${fphone(r.phone)}.</p>` : ''}<div class="row"><a class="btn" href="${wa(r.phone || '', t)}" target="_blank" rel="noopener">Enviar por WhatsApp</a><button class="btn alt" data-act="cp">Copiar mensaje</button></div>`, { cp: () => copy(t) });
}
function traspasar(s) {
  confirmBox('Traspasar ' + s.name, 'Se crea un código para el nuevo dueño. Cuando lo use, tendrá el control con su propio correo y contraseña, y el dueño actual dejará de ver la agenda y los clientes. Hasta entonces nada cambia.', 'Crear código', async () => {
    const k = await api('ag_transfer', { p_biz: s.id }), t = `Hola, ${s.name} ya es tuya en ${glow(s) ? 'Level Glow' : 'Level Cutz'}. Crea tu acceso en ${base(glow(s))}#crear con este código: ${k}. Sirve una vez y vence en 7 días.`;
    setTimeout(() => modal('Código para el nuevo dueño', `<p>Envíaselo solo a esa persona. Sirve una vez y vence en 7 días.</p><p class="big" style="font-size:34px">${esc(k)}</p><div class="row"><button class="btn" data-act="cp">Copiar mensaje</button><a class="btn alt" href="${wa('', t)}" target="_blank" rel="noopener">Enviar por WhatsApp</a></div>`, { cp: () => copy(t) }));
  });
}
addEventListener('hashchange', () => { $('#dlg').open && closeModal(); pinta(); scrollTo(0, 0); });
// Al volver a la app se actualiza sola, salvo que haya algo a medio escribir
document.addEventListener('visibilitychange', () => { if (!document.hidden && L && auth.in() && Date.now() - visto > 3e4 && !$('#dlg').open && !/^(INPUT|SELECT)$/.test(document.activeElement?.tagName)) datos(); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
abrir();
