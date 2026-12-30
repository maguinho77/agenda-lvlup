// Level Admin: la app de quien administra la plataforma. Ventas, locales e interesados, sin entrar al panel de un local
import { $, esc, plural, store, fphone, wa, toast, run, modal, closeModal, confirmBox, bind, copy, ico, theme } from './util.js';
import { api, auth } from './api.js';
import { instalar, instalada } from './inicio.js';
import { canPush, turnOn, turnOff, renew } from './avisos.js';
import { cargaVentas, ventasHtml, actsVentas } from './ventas.js';
const app = $('#app'), APP = { name: 'Level Admin', icon: 'img/admin/icon-180.png' }, first = n => String(n).trim().split(/\s+/)[0];
const NAV = [['ventas', 'bars', 'Ventas'], ['locales', 'scissors', 'Locales'], ['interesados', 'people', 'Interesados']];
let me, view, L, G = [], leads = [], visto = 0;
const glow = s => G.includes(s.id), base = g => location.origin + (g ? '/glow/' : '/');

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
  try { [L, leads, G] = await Promise.all([api('ag_admin'), api('ag_leads_list'), api('ag_belleza'), cargaVentas()]); } catch (e) { if (!auth.in()) { toast(e.message, true); return login(); } if (L) return toast(e.message, true); return falla(e); }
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
  $('#v').innerHTML = (pasos ? `<div class="row tight" style="margin-bottom:16px">${pasos}</div>` : '') + { ventas: () => ventasHtml() || '<p class="load">No pudimos cargar las ventas. <button class="btn" data-act="re">Reintentar</button></p>', locales, interesados }[view]();
}
function locales() {
  return `<div class="hd"><h1>${plural(L.shops.length, 'local', 'locales')}</h1><div class="row tight"><button class="btn" data-act="mine">${ico.plus} Crear local</button><button class="btn alt" data-act="code">Código para un cliente</button></div></div><div class="g2"><section class="pane"><h2>Tus locales</h2><ul class="list">${L.shops.map(s => {
    const mio = me.shops.some(x => x.id === s.id), u = `${base(glow(s))}?b=${encodeURIComponent(s.slug)}`;
    return `<li><span><b>${esc(s.name)}</b>${s.active ? '' : ' <span class="tag bad">En pausa</span>'}<br><small class="mut">${glow(s) ? 'Salón' : 'Barbería'}, ${plural(s.month, 'reserva', 'reservas')} en 30 días</small></span><span class="row tight" style="justify-content:flex-end"><a class="btn alt" href="${esc(mio ? u + '&panel=1#panel-agenda' : u)}">${mio ? 'Abrir panel' : 'Ver página'}</a><button class="btn alt" data-act="mas" data-id="${s.id}" aria-label="Más opciones de ${esc(s.name)}">Más</button></span></li>`;
  }).join('') || '<li class="mut">Todavía no hay locales.</li>'}</ul></section><section class="pane"><h2>Códigos sin usar</h2><p class="mut">Cada código sirve una vez y crea un local nuevo.</p><ul class="list">${L.codes.map(k => `<li><span><b>${esc(k.code)}</b><br><small class="mut">${esc(k.note) || 'Sin nota'}</small></span><button class="btn alt" data-act="cp" data-t="${esc(k.code)}">Copiar</button></li>`).join('') || '<li class="mut">No hay códigos pendientes.</li>'}</ul></section></div>`;
}
function interesados() {
  return `<div class="hd"><h1>Interesados</h1></div><section class="pane"><ul class="list">${leads.map(l => `<li><span><b>${esc(l.shop)}</b>, ${esc(l.name)}<br><small class="mut">${fphone(l.phone)}, ${new Date(l.created_at).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })}${l.note ? '. ' + esc(l.note) : ''}</small></span><span class="row tight" style="justify-content:flex-end"><a class="btn" href="${wa(l.phone, `Hola ${first(l.name)}, soy de Level App. Vi que te interesa la agenda para ${l.shop}. ¿Cuándo te acomoda una demostración de 10 minutos?`)}" target="_blank" rel="noopener">Escribir</a><button class="btn alt" data-act="ld" data-id="${l.id}">Quitar</button></span></li>`).join('') || '<li class="mut">Aquí llegan quienes llenan el formulario de tus páginas de venta.</li>'}</ul></section><p style="margin-top:16px">Tus páginas de venta: <a href="level" target="_blank" rel="noopener">Level App</a>, <a href="barberias" target="_blank" rel="noopener">Level Cutz</a> y <a href="glow/salones" target="_blank" rel="noopener">Level Glow</a>.</p>`;
}
const local = b => L.shops.find(s => s.id === b.dataset.id);
const acts = {
  ...actsVentas(datos), re: b => run(b, abrir), inst: () => instalar(APP), cp: b => copy(b.dataset.t),
  in: (b, v) => run(b, async () => { await auth.login(v.email.trim(), v.password); await abrir(); }),
  out: b => run(b, async () => { if (store.get('push-staff')) { await turnOff().catch(() => { }); store.set('push-staff', null); } await auth.logout(); login(); }),
  pon: b => { if (!canPush(['Toca el botón Compartir de Safari.', 'Elige “Agregar a inicio” y confirma.', 'Abre Level Admin desde el nuevo ícono y entra con tu correo.', 'Toca “Avisarme al celular”.'])) return; run(b, async () => { await turnOn('staff', {}); store.set('push-staff', true); pinta(); toast('Listo. Te enviamos una notificación de prueba.'); }); },
  ld: b => confirmBox('Quitar interesado', 'Se borra este contacto de la lista.', 'Quitar', async () => { await api('ag_lead_done', { p_id: b.dataset.id }); await datos(); }),
  code: () => modal('Código para un cliente', '<form data-act="sv"><label for="z1">¿Para quién es? (solo lo ves tú)</label><input id="z1" name="n" maxlength="60" placeholder="Barbería de Pedro"><button class="btn wide" style="margin-top:16px" type="submit">Crear código</button></form>', { sv: (b, v) => run(b, async () => { const k = await api('ag_admin_code', { p_note: v.n }); closeModal(); await datos(); copy(k); }) }),
  mine: () => modal('Crear local', '<p>¿Qué quieres crear?</p><div class="row"><button class="btn" data-act="ba">Barbería</button><a class="btn alt" href="glow/#panel-plataforma">Salón de belleza</a></div><p class="mut" style="margin-top:14px">Los salones se crean en Level Glow. La primera vez te pide entrar con este mismo correo.</p>', { ba: b => run(b, async () => { const code = await api('ag_admin_code', { p_note: 'Creada por mí' }); try { sessionStorage.setItem('level-alta', JSON.stringify({ code })); } catch { } location.href = './#crear'; }) }),
  mas: b => { const s = local(b); modal(s.name, `<div class="row"><button class="btn alt" data-act="cl">Copiar link de reservas</button><button class="btn alt" data-act="ac">${s.active ? 'Pausar' : 'Reactivar'}</button><button class="btn alt" data-act="tr">Traspasar</button></div>`, { cl: () => { copy(`${base(glow(s))}?b=${s.slug}`); }, ac: x => pausar(x, s), tr: () => traspasar(s) }); }
};
function pausar(b, s) {
  const f = async on => { await api('ag_admin_active', { p_biz: s.id, p_on: on }); await datos(); toast(on ? 'Local reactivado.' : 'Local en pausa.'); };
  s.active ? confirmBox('Pausar ' + s.name, 'No recibirá reservas en línea. Sus datos y tarjetas se conservan.', 'Pausar', () => f(false)) : run(b, async () => { await f(true); closeModal(); });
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
