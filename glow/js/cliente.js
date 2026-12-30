import { DEMO, EMBED, $, $$, esc, money, hm, durTxt, plural, addDays, fday, cap, nowIn, relDay, dow, DAYS, store, fphone, wa, baseUrl, toast, run, modal, closeModal, confirmBox, bind, download, ico, walletCard, bigQr, theme, pic, linkIn, copy, shrink, coverSrc, repite, combo, tipo, TONOS } from './util.js';
import { fiesta } from './vivo.js';
import { api, pay } from './api.js';
import { instalar, instalada } from './inicio.js';
import { canPush, turnOn, turnOff, renew } from './avisos.js';
import { puntaje, secciones, resena, regalo, esperaPago, actsPagina } from './extra.js';
import { refreshShop } from './main.js';
let B = null, shop, root;
const cardKey = () => 'card-' + shop.slug, apKey = () => 'appts-' + shop.slug;
const getCard = () => store.get(cardKey());

export async function cliente(el, h, sh) {
  root = el; shop = sh; theme(shop);
  if (h.startsWith('t-')) { store.set(cardKey(), h.slice(2)); h = 'tarjeta'; }
  if (h.startsWith('c-')) { const t = h.slice(2), l = store.get(apKey(), []); if (!l.includes(t)) store.set(apKey(), [...l, t]); shell('mis-horas'); await horas(); if (new URLSearchParams(location.search).has('pago')) { await waitPay(t); await horas(); } return manage(t); }
  if (h.startsWith('r-')) { shell('mis-horas'); await loadUser(); await horas(); return resena(h.slice(2), shop, opino); }
  if (h.startsWith('g-')) { const t = h.slice(2); shell('reservar', true); if (new URLSearchParams(location.search).has('pago')) await esperaPago(t, shop); return regalo(t, shop, V); }
  const v = ['mis-horas', 'tarjeta', 'perfil'].includes(h) ? h : 'reservar'; shell(v);
  const el0 = $('#v'); await loadUser(); if (!el0.isConnected) return;
  // Se puede mirar y elegir hora sin perfil: los datos se piden al final. Solo la tarjeta y el perfil lo necesitan
  if (!U && (v === 'tarjeta' || v === 'perfil')) return shop.active && shop.services.length && shop.barbers.length ? welcome() : V('<div class="empty"><h2>Reservas en pausa</h2><p>Por ahora este salón no recibe clientas nuevas en línea.</p></div>');
  face(); await (v === 'reservar' ? reservar() : v === 'tarjeta' ? tarjeta() : v === 'perfil' ? perfil() : horas());
}

/* ───── Perfil de la clienta ───── */
// U: el perfil de este salón. Con `guest`, el número ya tenía perfil en otro celular: puede reservar, pero no ver ni cambiar ese perfil
let U = null, ph = '';
const guestKey = () => 'guest-' + shop.slug, ini = u => esc(((u.first?.[0] || '') + (u.last?.[0] || '')).toUpperCase());
const avatar = (u, cls = '') => pic(u.photo, 'face ' + cls) || `<span class="face ${cls}" aria-hidden="true">${ini(u) || ico.user}</span>`;
async function loadUser() {
  const tk = getCard(); if (tk && U?.tk === tk) return;
  U = tk ? await api('ag_profile', { p_card: tk }) : null;
  if (U && U.slug === shop.slug) { U.tk = tk; store.set(guestKey(), null); if (noti()) renew('client', tk, pushKey(), { p_card: tk, p_promo: !!noti().promo }); return; }
  if (tk) store.set(cardKey(), null);
  U = store.get(guestKey()); if (U) U.guest = true;
}
const face = () => { const t = $('.tabs [href="#perfil"]'); if (t && U?.photo) t.innerHTML = avatar(U, 'mini') + '<span>Perfil</span>'; };
const photoBox = u => `<div class="pf" id="pf">${avatar({ ...u, photo: ph }, 'xl')}<div><label class="btn alt" for="pp">${ph ? 'Cambiar foto' : 'Agregar foto'}</label><input id="pp" class="vh" type="file" accept="image/*" data-act="ph">${ph ? '<button type="button" class="btn txt" data-act="phx">Quitar</button>' : ''}<small class="mut">Opcional. Ayuda a tu especialista a reconocerte.</small></div></div>`;
const fields = (u, corto) => `${corto ? '' : photoBox(u)}<div class="row"><div><label for="p1">Nombre</label><input id="p1" name="first" autocomplete="given-name" required minlength="2" maxlength="30" value="${esc(u.first)}"></div><div><label for="p2">Apellido</label><input id="p2" name="last" autocomplete="family-name" required minlength="2" maxlength="40" value="${esc(u.last)}"></div></div><label for="p3">WhatsApp</label><input id="p3" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="9 1234 5678" required value="${u.phone ? esc(/^56\d{9}$/.test(u.phone) ? fphone(u.phone) : u.phone) : ''}">`;
const consent = () => `<label class="chk"><input type="checkbox" name="ok" required><span>Acepto que ${esc(shop.name)} guarde estos datos para gestionar mis horas${shop.stamps_on ? ' y mi tarjeta de sellos' : ''}, y me escriba por WhatsApp sobre ellas.${EMBED ? '' : ' <a href="privacidad.html" target="_blank" rel="noopener">Ver privacidad</a>'}</span></label>`;
function welcome() {
  const me = store.get('me', {}), [f, ...l] = (me.name || '').split(' '); ph = '';
  V(`<section class="pane prof"><h2>Crea tu perfil</h2><p>Lo haces una sola vez. Después reservas sin volver a escribir tus datos${shop.stamps_on ? ' y juntas sellos en cada visita' : ''}.</p><form data-act="pnew">${fields({ first: me.first || f, last: me.last || l.join(' '), phone: me.phone })}${consent()}<button class="btn wide" type="submit">Crear mi perfil</button></form></section>`);
}
const askLink = () => shop.phone ? `<a class="btn alt wide" href="${wa(shop.phone, 'Hola, ya tengo un perfil y cambié de celular. ¿Me reenvían el link de mi tarjeta?')}" target="_blank" rel="noopener">Pedir mi link por WhatsApp</a>` : '<p class="note">Pide en el salón que te reenvíen tu link.</p>';
function taken(v, sigue) {
  const d = v.phone.replace(/\D/g, ''), tel = d.length === 9 ? '56' + d : d.length === 8 ? '569' + d : d;
  modal('Ese WhatsApp ya tiene perfil', `<p>${esc(fphone(tel))} ya está registrado en ${esc(shop.name)}. Por seguridad, no mostramos ese perfil en un celular nuevo.</p><p>Puedes reservar igual con ese número. Para recuperar ${shop.stamps_on ? 'tus sellos' : 'tu perfil'} aquí, abre el link que te envía el salón.</p>${askLink()}<div class="row" style="margin-top:10px"><button class="btn" data-act="go">Seguir y reservar</button><button class="btn txt" data-act="no">Corregir el número</button></div>`,
    { no: () => { closeModal(); $('#p3').focus(); }, go: () => { store.set(guestKey(), { first: v.first.trim(), last: v.last.trim(), name: (v.first.trim() + ' ' + v.last.trim()).replace(/\s+/g, ' '), phone: tel }); U = null; closeModal(); if (sigue) { U = { ...store.get(guestKey()), guest: true }; sigue(); } else cliente(root, location.hash.slice(1), shop); } });
}
// ── Notificaciones de la clienta
const pushKey = () => 'push-' + shop.slug, noti = () => store.get(pushKey());
const notiBox = always => { const n = noti(); if (EMBED || !U || U.guest || (n && !always)) return ''; return `<section class="pane noti" id="nb"><h2>${n ? 'Notificaciones activadas' : 'Recibe avisos en este celular'}</h2>${n ? `<p>Te avisamos cuando tu hora esté confirmada${shop.stamps_on ? ', una hora antes de venir y cuando sumes un sello' : ' y una hora antes de venir'}.</p>${shop.promo_days || n.promo ? `<label class="chk"><input type="checkbox" data-act="npr" ${n.promo ? 'checked' : ''}><span>Recordarme mi próxima visita${shop.promo_days ? ` cada ${shop.promo_days} días` : ''}</span></label>` : ''}<button class="btn txt" data-act="noff" style="padding:0">Apagar notificaciones</button>` : `<p>Te contamos cuando tu hora esté confirmada${shop.stamps_on ? ', una hora antes de venir y cuando sumes un sello' : ' y una hora antes de venir'}, aunque la app esté cerrada.</p><button class="btn" data-act="non">${ico.bell} Activar notificaciones</button>`}</section>`; };
const renoti = always => { const e = $('#nb'); if (e) e.outerHTML = notiBox(always) || ''; };
const notiActs = {
  non: () => {
    const tk = getCard();
    if (!canPush(['Toca el botón Compartir de Safari.', 'Elige “Agregar a inicio” y confirma.', `Abre ${shop.name} desde el nuevo ícono.`, 'Entra a Perfil y toca “Activar notificaciones”.'])) { if (!EMBED && !DEMO) history.replaceState(null, '', '#t-' + tk); return; } // en iPhone el ícono guarda esta dirección, con el perfil adentro
    const on = promo => b => run(b, async () => { await turnOn('client', { p_card: tk, p_promo: promo }); store.set(pushKey(), { promo }); closeModal(); renoti($('.prof')); toast('Listo. Te enviamos una notificación de prueba.'); });
    modal('Activar notificaciones', `<p>${esc(shop.name)} te avisará:</p><ul style="padding-left:20px;line-height:1.7"><li>Cuando tu hora esté confirmada.</li><li>Una hora antes de tu hora.</li>${shop.stamps_on ? '<li>Cuando sumes un sello en tu tarjeta.</li>' : ''}${shop.promo_days ? `<li>Cada ${shop.promo_days} días, un recordatorio para volver a regalonearte.</li>` : ''}</ul><p class="mut"><small>Puedes cambiarlo o apagarlo en Perfil.</small></p><button class="btn wide" data-act="a1">${shop.promo_days ? 'Activar todas' : 'Activar'}</button>${shop.promo_days ? '<button class="btn txt wide" data-act="a0">Activar sin el recordatorio de visita</button>' : ''}`, { a1: on(!!shop.promo_days), a0: on(false) });
  },
  npr: i => run(null, async () => { try { await turnOn('client', { p_card: getCard(), p_promo: i.checked }); store.set(pushKey(), { promo: i.checked }); toast('Guardado.'); } catch (e) { i.checked = !i.checked; throw e; } }),
  noff: b => run(b, async () => { await turnOff(shop.slug); store.set(pushKey(), null); renoti(true); toast('Notificaciones apagadas.'); })
};
function perfil() {
  ph = U.photo || '';
  const out = '<p style="margin-top:14px"><button class="btn txt" data-act="forget" style="padding:0">Cerrar mi perfil en este celular</button></p>';
  if (U.guest) return V(`<section class="pane prof"><h2>${esc(U.name)}</h2><p>Reservas con el WhatsApp ${esc(fphone(U.phone))}, que ya tenía un perfil. Para ver y editar ese perfil en este celular, abre el link que te envía el salón.</p>${askLink()}${out}</section>`);
  V(`<section class="pane prof"><h2>Tu perfil</h2><form data-act="psave">${fields(U)}${U.consent ? '' : consent()}<button class="btn wide" type="submit" style="margin-top:16px">Guardar cambios</button></form>${out}</section>${notiBox(true)}`);
}
const typed = () => ({ first: $('#p1').value, last: $('#p2').value }), repic = () => { $('#pf').outerHTML = photoBox(typed()); };
const opino = () => { refreshShop(); horas(); };
function shell(v, solo) {
  const n = nowIn(shop.tz), t = shop.hours.find(x => x.dow === dow(n.d));
  const open = !t ? 'Hoy cerrado' : n.m < t.from ? `Hoy abre a las ${hm(t.from)}` : n.m < t.to ? `Abierto hasta las ${hm(t.to)}` : 'Cerrado por hoy';
  const tab = (id, i, l) => `<a href="#${id}"${v === id ? ' aria-current="page"' : ''}>${ico[i]}<span>${l}</span></a>`;
  const cv = v === 'reservar' && !solo && coverSrc(shop);
  root.innerHTML = `<header class="top${cv ? ' con' : ''}">${cv ? `<img class="cover" src="${esc(cv)}" alt="" onerror="this.remove()">` : ''}<div class="in shop"><div class="brand">${pic(shop.logo, 'logo', shop.name)}<div><h1>${esc(shop.name)}</h1>${v === 'reservar' && shop.about ? `<p>${esc(shop.about)}</p>` : ''}
    <div class="facts"><button data-act="hrs" style="text-decoration:underline">${open}</button>${v === 'reservar' && !solo ? puntaje(shop) : ''}${shop.address ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(shop.address)}" target="_blank" rel="noopener">${esc(shop.address)}</a>` : ''}${shop.phone ? `<a href="${wa(shop.phone, 'Hola, tengo una consulta')}" target="_blank" rel="noopener">WhatsApp ${fphone(shop.phone)}</a>` : ''}${shop.instagram ? `<a href="https://instagram.com/${esc(shop.instagram)}" target="_blank" rel="noopener">@${esc(shop.instagram)}</a>` : ''}</div></div></div>
    <nav class="tabs" aria-label="Secciones">${tab('reservar', 'cal', 'Reservar')}${tab('mis-horas', 'clock', 'Mis horas')}${shop.stamps_on ? tab('tarjeta', 'card', 'Mi tarjeta') : ''}${tab('perfil', 'user', 'Perfil')}</nav></div></header>
    <main class="in cli" id="v"></main>
    <footer class="foot">${DEMO ? 'Datos de ejemplo, guardados solo en este navegador. ' : ''}<a href="#panel" style="display:inline-block;padding:10px">Panel del salón</a>${EMBED ? '' : '<a href="privacidad.html" style="display:inline-block;padding:10px">Privacidad</a><a href="salones.html" style="display:inline-block;padding:10px">Quiero Level Glow en mi salón</a>'}</footer>`;
  bind(root, acts);
}
const V = h => $('#v').innerHTML = h;

/* ───── Reservar ───── */
async function reservar() {
  if (!shop.active) return V(`<div class="empty"><h2>Reservas en pausa</h2><p>Por ahora este salón no recibe reservas en línea.</p></div>`);
  if (!shop.services.length || !shop.barbers.length) return V(`<div class="empty"><h2>Todavía no hay horas</h2><p>El salón está terminando de configurar su agenda.</p></div>`);
  if (B?.slug !== shop.slug) { B = { slug: shop.slug, s: [], b: null, d: null, m: null, days: {}, from: nowIn(shop.tz).d, n: 0, hrs: null, notes: '', ok: false }; }
  if (pre) { B.s = pre; pre = null; }
  draw(); if (B.s.length) await loadDays(true);
}
// B.s: los servicios elegidos, en el orden en que se tocaron. Una sola especialista los hace seguidos
let pre = null; const MAX = 5;
const does = (b, ids) => !b.service_ids || ids.every(i => b.service_ids.includes(i)), can = ids => shop.barbers.some(b => does(b, ids));
// Suma los servicios elegidos como si fueran uno; null si no hay ninguno
function svc() {
  const l = B.s.map(i => shop.services.find(s => s.id === i)).filter(Boolean), sum = k => l.reduce((n, s) => n + s[k], 0);
  return l.length ? { names: l.map(s => s.name), name: l.map(s => s.name).join(' + '), price: sum('price'), duration: sum('duration'), gives_stamp: l.some(s => s.gives_stamp) } : null;
}
const pide = () => ({ p_service: B.s[0], ...(B.s.length > 1 ? { p_extra: B.s.slice(1) } : {}) });
async function setSvc(ids) {
  B.s = ids; if (B.b && !shop.barbers.some(x => x.id === B.b && does(x, ids))) B.b = null;
  B.n = 0; B.days = {}; B.d = B.m = B.hrs = null; draw(); await loadDays();
}
// Fotos de trabajos: el servidor las guarda aparte y el celular las recuerda
const wsrc = w => w.src || w.photo || `/app/${shop.slug}/${w.id}.img`;
const gallery = () => shop.works?.length ? `<section class="step obras"><h2>Nuestros trabajos</h2><div>${shop.works.map(w => `<button data-act="wk" data-id="${w.id}" aria-label="Ver ${esc(w.caption) || 'foto de un trabajo'}"><img src="${esc(wsrc(w))}" alt="${esc(w.caption)}" loading="lazy" width="116" height="116"></button>`).join('')}</div></section>` : '';
function work(w) {
  const b = shop.barbers.find(b => b.id === w.barber_id);
  modal(w.caption || 'Nuestros trabajos', `<img class="wbig" src="${esc(wsrc(w))}" alt="${esc(w.caption)}"><p style="margin:12px 0">${b ? 'Hecho por ' + esc(b.name) : ''}</p><button class="btn wide" data-act="go">${b ? 'Reservar con ' + esc(b.name) : 'Reservar hora'}</button>`,
    { go: () => { closeModal(); if (b) { B.b = b.id; if (!does(b, B.s)) B.s = []; B.d = B.m = null; B.days = {}; draw(); if (B.s.length) run(null, () => loadDays(true)); } $('.svcs').previousElementSibling.scrollIntoView({ behavior: 'smooth' }); } });
}
// Elegir el tono al reservar: queda escrito en la hora para que la especialista lo tenga listo
const tonos = () => `<div class="tonos"><h2>¿Qué tono te tinca?</h2><p class="mut" id="tnn">${tonoTxt()}</p><div class="mano${B.tone ? ' pintada' : ''}" id="mano" style="--t:${tonoBg()}">${[0, 1, 2, 3, 4].map(i => `<i style="--i:${i}"></i>`).join('')}</div><div class="frascos" role="group" aria-label="Tonos">${TONOS.map(([n, c]) => `<button type="button" data-act="tn" data-k="${n}" aria-pressed="${B.tone === n}" aria-label="${n}"><i style="--t:${c === 'perla' ? 'var(--perla)' : `linear-gradient(${c},${c})`}"></i><small>${n}</small></button>`).join('')}</div></div>`;
const tonoBg = () => { const c = TONOS.find(t => t[0] === B.tone)?.[1]; return !c ? 'none' : c === 'perla' ? 'var(--perla)' : `linear-gradient(${c},${c})`; };
const tonoTxt = () => B.tone ? `${esc(B.tone)}. Se lo dejamos anotado a tu especialista.` : 'Es opcional. También puedes decidirlo allá.';
const pintaUnas = () => svc()?.names.some(n => tipo({ name: n }) === 'Uñas');
function draw() {
  const cats = [...new Set(shop.services.map(tipo))];
  const s = svc(), bs = s ? shop.barbers.filter(b => does(b, B.s)) : [];
  V(`<div class="book"><div>${gallery()}
  <section class="step"><h2>¿Qué te haces?</h2>${shop.services.length > 1 ? '<p class="mut">Puedes elegir más de un servicio para la misma hora.</p>' : ''}${cats.length > 1 ? `<div class="chips cats">${["", ...cats].map(k => `<button class="chip" data-act="cat" data-k="${k}" aria-pressed="${k === (B.k || "")}">${k || "Todos"}</button>`).join("")}</div>` : ""}<div class="svcs">${shop.services.filter(x => !B.k || tipo(x) === B.k).map(x => `<button class="svc${B.s.includes(x.id) || can([...B.s, x.id]) ? '' : ' no'}" data-act="svc" data-id="${x.id}" aria-pressed="${B.s.includes(x.id)}"><b>${esc(x.name)}</b><span class="big">${money(x.price)}</span><span>${durTxt(x.duration)}${x.description?.trim() ? ', ' + esc(x.description.trim()[0].toLowerCase() + x.description.trim().slice(1)) : ''}</span></button>${x.description?.trim().length > 110 && !B.s.includes(x.id) ? `<button class="vm" data-act="vm" aria-expanded="false" aria-label="Ver más de ${esc(x.name)}">Ver más</button>` : ''}`).join('')}</div></section>
  ${s ? `<section class="step" id="s2"><h2>¿Con quién?</h2><div class="chips"><button class="chip" data-act="bar" data-id="" aria-pressed="${!B.b}">Me da lo mismo<small>Más horas disponibles</small></button>${bs.map(b => `<button class="chip${b.photo ? ' ph' : ''}" data-act="bar" data-id="${b.id}" aria-pressed="${b.id === B.b}">${pic(b.photo, 'face')}<span>${esc(b.name)}<small>${esc(b.bio) || 'Especialista'}</small></span></button>`).join('')}</div></section>
  <section class="step" id="s3"><h2>¿Cuándo?</h2><div class="days" id="days"></div><div id="hrs"></div></section>
  <section class="step" id="s4" ${B.m == null ? 'hidden' : ''}>${pintaUnas() ? tonos() : ''}<h2>Tus datos</h2><form data-act="book" id="fb">${U ? `<div class="who">${avatar(U)}<span><b>${esc(U.name)}</b><small>${esc(fphone(U.phone))}</small></span><a href="#perfil">${U.guest ? 'Ver' : 'Editar'}</a></div>` : `<p class="mut">Los escribes una sola vez${shop.stamps_on ? ' y desde hoy juntas sellos' : ''}.</p>${fields(B.yo || { ...store.get('me', {}) }, true).replace(/<input /g, '<input data-in="yo" ')}`}
    <label for="bo">Algo que debamos saber (opcional)</label><input id="bo" name="notes" data-in="me" maxlength="300" value="${esc(B.notes)}">
    ${shop.pay_local && online().length ? `<fieldset class="how"><legend>¿Cómo quieres pagar?</legend><label class="chk"><input type="radio" name="pay" value="local" checked><span>${shop.deposit ? `Abono de ${money(Math.min(shop.deposit, s.price))} ahora y el resto en el local` : 'En el local, después de tu servicio'}</span></label><label class="chk"><input type="radio" name="pay" value="now"><span>El total ahora, con ${online().map(k => LOGO[k]).join(' o ')}</span></label></fieldset>` : ''}${U?.guest || U?.consent ? '' : `<label class="chk"><input type="checkbox" name="ok" data-act="ok" required ${B.ok ? 'checked' : ''}><span>Acepto que ${esc(shop.name)} guarde mi nombre y teléfono para gestionar mis horas${shop.stamps_on ? ' y mi tarjeta de sellos' : ''}.${EMBED ? '' : ' <a href="privacidad.html" target="_blank" rel="noopener">Ver privacidad</a>'}</span></label>`}
    <button class="btn wide" type="submit" style="margin-top:14px">Reservar hora</button></form></section>` : ''}${secciones(shop)}</div>
  <aside class="ticket" id="tk" aria-live="polite"></aside></div><div class="bar" id="bar"></div>`);
  drawDays(); drawHrs(); drawTk();
}
function drawTk() {
  const s = svc(), b = shop.barbers.find(b => b.id === B.b), has = B.m != null, tk = $('#tk'); if (!tk) return;
  tk.innerHTML = `<div class="pole"></div><div class="tk"><h2>Tu hora</h2><div class="big t${has ? '' : ' no'}">${has ? hm(B.m) : '00:00'}</div><div class="on">${B.d && s ? cap(fday(B.d)) : 'Elige un servicio para ver las horas'}</div>
   <dl><div><dt>${s?.names.length > 1 ? 'Servicios' : 'Servicio'}</dt><dd>${s ? s.names.map(esc).join('<br>') : 'Sin elegir'}</dd></div><div><dt>Especialista</dt><dd>${b ? esc(b.name) : 'Me da lo mismo'}</dd></div><div><dt>Dura</dt><dd>${s ? durTxt(s.duration) : '-'}</dd></div><div><dt>${shop.deposit || !shop.pay_local || online().length ? 'Total' : 'Pagas en el local'}</dt><dd>${s ? money(s.price) : '-'}</dd></div>${s && !shop.pay_local ? '<div><dt>Se paga</dt><dd>En línea, al reservar</dd></div>' : s && shop.deposit ? `<div><dt>Abono para confirmar</dt><dd>${money(Math.min(shop.deposit, s.price))}</dd></div>` : ''}</dl>
   ${shop.stamps_on && s?.gives_stamp ? `<p><small>Esta visita suma un sello a tu tarjeta.</small></p>` : ''}<button class="btn wide" data-act="next" ${s ? '' : 'disabled'}>${has ? 'Reservar hora' : 'Elige una hora'}</button></div>`;
  const corto = s && (s.names.length > 1 ? plural(s.names.length, 'servicio', 'servicios') : esc(s.name));
  $('#bar').innerHTML = s ? `<div><div class="big">${has ? hm(B.m) + ', ' + fday(B.d, { weekday: 'short', day: 'numeric' }) : corto}</div><small>${has ? corto + ', ' : ''}${money(s.price)}, ${durTxt(s.duration)}</small></div><button class="btn" data-act="next">${has ? 'Reservar hora' : 'Elegir hora'}</button>` : `<small>Elige un servicio para ver las horas.</small>`;
}
function dayStrip(days, sel, more) {
  const t = nowIn(shop.tz).d;
  return Object.entries(days).map(([d, n]) => `<button class="day" data-act="day" data-d="${d}" aria-pressed="${d === sel}" ${n ? '' : 'disabled'} aria-label="${fday(d)}, ${n ? plural(n, 'hora libre', 'horas libres') : 'sin horas'}">${d === t ? 'Hoy' : cap(fday(d, { weekday: 'short' }).replace('.', ''))}<span class="big">${+d.slice(8)}</span>${fday(d, { month: 'short' }).replace('.', '')}</button>`).join('') + (more ? `<button class="day more" data-act="moreDays">Ver más días</button>` : '');
}
function hourGrid(list, sel) {
  const P = [['Mañana', 0, 720], ['Tarde', 720, 1080], ['Noche', 1080, 1441]];
  return P.map(([l, a, b]) => { const x = list.filter(m => m >= a && m < b); return x.length ? `<div class="part"><span>${l}</span><div class="hrs">${x.map(m => `<button class="hr" data-act="hr" data-m="${m}" aria-pressed="${m === sel}">${hm(m)}</button>`).join('')}</div></div>` : ''; }).join('');
}
const waitLink = () => `<p style="margin-top:14px"><button class="btn txt" data-act="wait" style="padding:0">¿No te acomoda? Entra a la lista de espera</button></p>`;
const drawDays = () => { const e = $('#days'); if (e) { const x = e.scrollLeft; e.innerHTML = B.n ? dayStrip(B.days, B.d, B.n <= shop.max_days) : '<span class="mut">Buscando días…</span>'; e.scrollLeft = x; } };
const drawHrs = () => { const e = $('#hrs'); if (e) e.innerHTML = !B.n ? '' : !B.d ? `<div class="empty">No quedan horas en estos días. Prueba con otra especialista o mira más días.</div>` + waitLink() : !B.hrs ? '<p class="mut">Buscando horas…</p>' : hourGrid(B.hrs, B.m) + waitLink(); };
let tick = 0;
async function loadDays(keep) {
  const my = ++tick; if (!keep) { B.days = {}; B.n = 0; B.d = B.m = null; B.hrs = null; drawDays(); drawHrs(); }
  if (!B.s.length) return;
  const want = keep && B.n ? B.n : 14; const got = {};
  for (let i = 0; i < want; i += 14) Object.assign(got, await api('ag_days', { p_slug: shop.slug, ...pide(), p_barber: B.b, p_from: addDays(B.from, i), p_n: 14 }));
  if (my !== tick) return; B.days = Object.fromEntries(Object.entries(got).sort()); B.n = want;
  if (!B.days[B.d]) { B.d = Object.keys(B.days).find(d => B.days[d]) || null; B.m = null; B.hrs = null; }
  drawDays(); if (B.d) await loadHrs(); else { drawHrs(); drawTk(); }
}
async function loadHrs() {
  const my = ++tick; drawHrs(); const l = await api('ag_slots', { p_slug: shop.slug, ...pide(), p_barber: B.b, p_d: B.d }); if (my !== tick) return;
  B.hrs = l; if (!l.includes(B.m)) { B.m = null; const s4 = $('#s4'); if (s4) s4.hidden = true; } drawHrs(); drawTk();
}
const go = id => $(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' });
function gcal(a) {
  const f = m => { const d = new Date(Date.UTC(...a.d.split('-').map((x, i) => i === 1 ? x - 1 : +x), 0, m)); return d.toISOString().replace(/[-:]|\.\d+Z/g, ''); };
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(a.service + ' en ' + shop.name)}&dates=${f(a.m)}/${f(a.m + a.dur)}&ctz=${shop.tz}&location=${encodeURIComponent(shop.address)}&details=${encodeURIComponent('Con ' + a.barber + '. Cambiar o cancelar: ' + baseUrl(shop.slug) + '#c-' + a.token)}`;
}
function ics(a) {
  const f = m => { const d = new Date(Date.UTC(...a.d.split('-').map((x, i) => i === 1 ? x - 1 : +x), 0, m)); return d.toISOString().replace(/[-:]|\.\d+Z/g, ''); }, t = s => String(s).replace(/([,;\\])/g, '\\$1');
  download('hora-salon.ics', new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Level Glow//Agenda//ES', 'BEGIN:VEVENT', 'UID:' + a.id, 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), `DTSTART:${f(a.m)}`, `DTEND:${f(a.m + a.dur)}`, 'SUMMARY:' + t(a.service + ' en ' + shop.name), 'LOCATION:' + t(shop.address), 'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:' + t('Tu hora en ' + shop.name), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')], { type: 'text/calendar' }));
}
const ticket = (a, seal) => `<div class="ticket"><div class="pole"></div><div class="tk"><h2>Tu hora</h2><div class="big t">${hm(a.m)}</div><div class="on">${cap(fday(a.d))}</div>${seal ? `<div class="seal">Hora<br>reservada</div>` : ''}<dl><div><dt>Servicio</dt><dd>${esc(a.service)}</dd></div><div><dt>Especialista</dt><dd>${esc(a.barber)}</dd></div>${a.deposit || a.paid_amount ? `<div><dt>Total</dt><dd>${money(a.price)}</dd></div><div><dt>${a.paid ? 'Pagado' : a.deposit >= a.price ? 'Pago en línea' : 'Abono'}</dt><dd>${a.paid ? money(a.paid_amount || a.deposit) : money(a.deposit) + ', pendiente'}</dd></div>${(a.paid ? left(a) : a.price - a.deposit) > 0 ? `<div><dt>Pagas en el local</dt><dd>${money(a.paid ? left(a) : a.price - a.deposit)}</dd></div>` : ''}` : `<div><dt>Pagas en el local</dt><dd>${money(a.price)}</dd></div>`}${shop.address ? `<div><dt>Dirección</dt><dd>${esc(shop.address)}</dd></div>` : ''}</dl>`;
const calBtns = a => `<div class="row"><a class="btn" href="${gcal(a)}" target="_blank" rel="noopener">Google Calendar</a>${EMBED ? '' : `<button class="btn alt" data-act="ics">Calendario del celular</button>`}</div>`;
let last, payNow = false;
// ── Pago de una reserva: en línea (Mercado Pago o Flow), por transferencia o en el local, según lo que active el salón
const LOGO = { mp: 'Mercado Pago', flow: 'Flow' }, online = () => ['mp', 'flow'].filter(k => shop[k]);
const left = a => a.price - (a.paid_amount || 0), due = a => Math.max(0, a.deposit - (a.paid_amount || 0));
let full = false;
function payBox(a) {
  const on = online(), d = due(a), rest = left(a);
  if (a.paid && a.status === 'cancelled') return `<div class="pane pay"><h2>Pagaste ${money(a.paid_amount)}, pero esta hora ya no es tuya</h2><p>Escríbele al salón para elegir otra hora o pedir la devolución.</p>${shop.phone ? `<a class="btn alt" href="${wa(shop.phone, `Hola, pagué ${money(a.paid_amount)} por la hora del ${fday(a.d)} a las ${hm(a.m)}, pero ya no aparece reservada.`)}" target="_blank" rel="noopener">Escribir por WhatsApp</a>` : ''}</div>`;
  if (a.paid && a.paid_amount) return `<div class="pane pay"><h2>Pagaste ${money(a.paid_amount)}</h2><p style="margin:0">${rest > 0 ? `Te queda pagar ${money(rest)} en el local.` : 'Tu hora está pagada completa.'}</p></div>`;
  if (a.status !== 'confirmed' || rest <= 0 || a.paid || (!on.length && !d)) return '';
  const part = d > 0 && d < rest, sum = on.length && (full || !d) ? rest : d || rest;
  return `<div class="pane pay" id="pb"><h2>${d ? (d >= rest ? `Paga ${money(rest)} para confirmar` : `Abona ${money(d)} para confirmar`) : 'Paga ahora si quieres'}</h2><p>${d ? (part ? 'El abono se descuenta del total.' : 'Este salón recibe el pago en línea.') : 'También puedes pagar en el local, después de tu servicio.'}</p>${d && a.pay_by ? `<p class="note">Tienes hasta <b>${esc(a.pay_by)}</b>. Después, la hora se libera.</p>` : ''}
  ${part && on.length ? `<div class="chips" style="margin-bottom:12px"><button class="chip" data-act="pf" data-f="" aria-pressed="${!full}">Solo el abono<small>${money(d)}</small></button><button class="chip" data-act="pf" data-f="1" aria-pressed="${full}">Todo ahora<small>${money(rest)}</small></button></div>` : ''}
  ${on.length ? `<div class="row">${on.map(k => `<button class="btn gold" data-act="pay" data-k="${k}">Pagar ${money(sum)} con ${LOGO[k]}</button>`).join('')}</div>` : ''}
  ${d && a.pay_info ? `<p style="margin:14px 0 6px">${on.length ? 'O por transferencia:' : ''}</p><p class="note" style="white-space:pre-line;overflow-wrap:anywhere">${esc(a.pay_info)}</p><div class="row">${linkIn(a.pay_info) ? `<a class="btn alt" href="${esc(linkIn(a.pay_info))}" target="_blank" rel="noopener">Abrir link de pago</a>` : '<button class="btn alt" data-act="cpay">Copiar datos</button>'}${shop.phone ? `<a class="btn alt" href="${wa(shop.phone, `Hola, envío el comprobante de ${money(d)} por mi hora del ${fday(a.d)} a las ${hm(a.m)}.`)}" target="_blank" rel="noopener">Enviar comprobante</a>` : ''}</div>` : ''}</div>`;
}
const repay = () => { const e = $('#pb'); if (e) e.outerHTML = payBox(last); };
async function startPay(k, email) {
  const a = last, r = await pay({ action: 'start', token: a.token, provider: k, full: full || !due(a), email, site: location.origin + location.pathname.replace(/index\.html$/, '') });
  if (r.demo) { last = await api('ag_appt', { p_token: a.token }); if ($('#dlg').open) closeModal(); toast('Pago simulado: en la demostración no se cobra.'); return booked(last, true); }
  if (!/^https:\/\/([a-z0-9-]+\.)*(mercadopago\.(cl|com)|flow\.cl)\//.test(r.url)) throw new Error('No pudimos abrir el pago. Intenta de nuevo.');
  location.href = r.url;
}
const payActs = {
  pf: b => { full = !!b.dataset.f; repay(); }, cpay: () => copy(last.pay_info),
  pay: b => b.dataset.k !== 'flow' ? run(b, () => startPay('mp')) : modal('Pagar con Flow', `<form data-act="go"><label for="pe">Correo para tu comprobante</label><input id="pe" name="e" type="email" autocomplete="email" required value="${esc(store.get('mail', ''))}"><p class="mut" style="margin-top:8px"><small>Flow lo pide para enviarte el comprobante. No lo guardamos en el salón.</small></p><button class="btn wide" type="submit">Continuar a Flow</button></form>`, { go: (x, v) => run(x, () => { store.set('mail', v.e.trim()); return startPay('flow', v.e.trim()); }) })
};
// Al volver de la pasarela se consulta el pago hasta que aparezca confirmado
async function waitPay(t) {
  history.replaceState(null, '', location.pathname + '?b=' + shop.slug + '#c-' + t); toast('Revisando tu pago…');
  for (let i = 0; i < 5; i++) { try { const ok = (await pay({ action: 'check', token: t })).paid, a = await api('ag_appt', { p_token: t }); if (ok || a?.paid) return a?.status === 'cancelled' ? toast('Recibimos tu pago, pero la hora ya se había liberado.', true) : toast('Pago recibido. Tu hora está confirmada.'); } catch { } await new Promise(r => setTimeout(r, 2500)); }
  toast('Todavía no vemos el pago. Si ya pagaste, se confirmará solo en unos minutos.', true);
}
async function booked(a, again) {
  if (a.deposit && !again) a = { ...await api('ag_appt', { p_token: a.token }) || a, card: a.card };
  last = a; const mine = getCard(); if (!again) fiesta();
  V(`<div class="done">${ticket(a, true)}${calBtns(a)}</div></div>${payBox(a)}${notiBox()}<div class="row"><a class="btn alt" href="#mis-horas">Ver mis horas</a>${shop.stamps_on && mine ? `<a class="btn gold" href="#tarjeta">Ver mi tarjeta</a>` : ''}</div>
  <p class="mut" style="margin-top:16px">Puedes cambiarla o cancelarla hasta ${plural(shop.cancel_hours, 'hora', 'horas')} antes en “Mis horas”.${shop.stamps_on && !mine ? ' Tus sellos están en tu perfil anterior: pide en el salón que te reenvíen el link para verlos en este celular.' : ''}</p></div>`); scrollTo(0, 0);
}

/* ───── Mis horas ───── */
async function horas() {
  V('<p class="mut">Buscando tus horas…</p>'); const tk = getCard();
  const [my, ...ex] = await Promise.all([tk ? api('ag_my', { p_card: tk }) : null, ...store.get(apKey(), []).slice(-15).map(t => api('ag_appt', { p_token: t }))]);
  const all = [...(my?.appts || [])]; ex.forEach(a => a && a.slug === shop.slug && !all.some(x => x.id === a.id) && all.push(a));
  const n = nowIn(shop.tz), k = a => a.d + hm(a.m), fut = a => a.status === 'confirmed' && k(a) >= n.d + hm(n.m);
  const next = all.filter(fut).sort((a, b) => k(a) < k(b) ? -1 : 1), old = all.filter(a => !fut(a)).sort((a, b) => k(a) < k(b) ? 1 : -1);
  const st = { done: 'Atendida', no_show: 'No asististe', cancelled: 'Cancelada', confirmed: 'Pasada' };
  const it = (a, off) => `<button class="hora${off ? ' off' : ''}" data-act="${off ? 'again' : 'man'}" data-t="${a.token}" data-s="${a.service_ids || a.service_id}"><span class="big">${hm(a.m)}</span><span><b>${relDay(a.d, n.d)}</b><span>${esc(a.service)} con ${esc(a.barber)}${off ? ', ' + st[a.status].toLowerCase() : ''}</span></span>${off ? '' : ico.r}</button>${off && a.status === 'done' && shop.faq ? `<button class="btn txt rev" data-act="rev" data-t="${a.token}">${a.stars ? `${'★'.repeat(a.stars)} Editar mi reseña` : 'Dejar reseña'}</button>` : ''}`;
  V(`<div class="two"><section><h2 style="margin-bottom:12px">Próximas</h2>${next.map(a => it(a)).join('') || `<div class="empty"><p>No tienes horas agendadas.</p><a class="btn" href="#reservar">Reservar una hora</a></div>`}</section>
   <section><h2 style="margin-bottom:12px">Anteriores</h2>${old.map(a => it(a, 1)).join('') || '<p class="mut">Aquí verás tus visitas. Toca una para repetir el servicio.</p>'}</section></div>`);
}
let M;
async function manage(t) {
  full = false;
  const a = await api('ag_appt', { p_token: t }); if (!a) return toast('No encontramos esa reserva.', true); last = a;
  const ok = a.status === 'confirmed';
  modal(ok ? 'Tu hora' : 'Reserva cerrada', `<div class="done">${ticket(a)}${ok ? calBtns(a) : ''}</div></div></div>${payBox(a)}${ok ? `${a.sure ? '<p class="note">Confirmaste que vienes. Te esperamos.</p>' : '<button class="btn gold wide" style="margin-bottom:10px" data-act="sure">Confirmo que voy</button>'}<div class="row"><button class="btn alt" data-act="mv">Cambiar día u hora</button><button class="btn txt" style="color:var(--bad)" data-act="cx">Cancelar hora</button></div>` : a.released && !a.paid ? '<p>No recibimos el abono a tiempo y la hora se liberó. Si todavía la quieres, reserva de nuevo.</p><a class="btn wide" href="#reservar">Reservar otra hora</a>' : '<p>Esta reserva ya fue atendida o cancelada.</p>'}`, {
    sure: b => run(b, async () => { await api('ag_confirm', { p_token: t }); toast('Asistencia confirmada.'); await manage(t); }), ...payActs, ics: () => ics(a), mv: b => run(b, () => mover(a)),
    cx: () => confirmBox('Cancelar hora', `Vas a liberar tu hora del ${fday(a.d)} a las ${hm(a.m)}.${a.paid_amount ? ` Pagaste ${money(a.paid_amount)}: la devolución la gestiona el salón, escríbeles.` : ''}`, 'Cancelar hora', async () => { await api('ag_cancel', { p_token: t }); toast('Hora cancelada.'); setTimeout(horas); })
  });
}
async function mover(a) {
  M = { d: null, m: null, days: {}, h: [] }; const today = nowIn(shop.tz).d, q = { p_slug: shop.slug, p_service: a.service_id, p_barber: a.barber_id, p_token: a.token };
  M.days = Object.assign({}, ...await Promise.all([0, 14].map(i => api('ag_days', { ...q, p_from: addDays(today, i), p_n: 14 }))));
  const pick = async d => { M.d = d; M.m = null; M.h = await api('ag_slots', { ...q, p_d: d }); show(); };
  const show = () => { const x = $('#dlg .days')?.scrollLeft || 0; modal('Cambiar hora con ' + a.barber, `<p class="mut">Ahora: ${fday(a.d)}, ${hm(a.m)}.</p><div class="days">${dayStrip(M.days, M.d)}</div>${M.d ? hourGrid(M.h, M.m) : '<p>No quedan horas con esta especialista.</p>'}<div style="margin-top:16px"><button class="btn wide" data-act="sv" ${M.m == null ? 'disabled' : ''}>${M.m == null ? 'Elige una hora' : `Cambiar a ${fday(M.d, { weekday: 'long', day: 'numeric' })}, ${hm(M.m)}`}</button></div>`,
    { day: b => run(b, () => pick(b.dataset.d)), hr: b => { M.m = +b.dataset.m; show(); }, sv: b => run(b, async () => { await api('ag_move', { p_token: a.token, p_d: M.d, p_m: M.m }); closeModal(); toast('Hora cambiada.'); await horas(); }) }); $('#dlg .days').scrollLeft = x; };
  const f = Object.keys(M.days).sort().find(d => M.days[d]); M.days = Object.fromEntries(Object.entries(M.days).sort()); f ? await pick(f) : show();
}

/* ───── Mi tarjeta ───── */
async function tarjeta() {
  if (!shop.stamps_on) { location.hash = 'reservar'; return; }
  if (U.guest) return perfil(); const tk = getCard(); V('<p class="mut">Abriendo tu tarjeta…</p>');
  const c = await api('ag_my', { p_card: tk }); if (!c || c.slug !== shop.slug) { store.set(cardKey(), null); U = null; return welcome(); }
  if (!EMBED) history.replaceState(null, '', '#t-' + tk); // así el ícono en iPhone abre esta tarjeta
  const prev = store.get('seen-' + tk, c.stamps); store.set('seen-' + tk, c.stamps); const left = shop.stamps_need - c.stamps;
  V(`<div class="two"><div><div class="${c.stamps > prev ? 'stamped' : ''}">${walletCard(c, shop)}</div><p class="mut" style="margin:14px 4px">Muestra el código en caja. Si reservaste hora, el sello se suma solo cuando te atienden.</p>
   ${instalada() ? '' : `<button class="btn alt wide" data-act="inst">Guardar en inicio</button>`}</div>
   <div>${notiBox()}<section class="pane"><h2>${left > 0 ? (left === 1 ? 'Te falta 1 sello' : `Te faltan ${left} sellos`) : 'Tu premio está listo'}</h2><p>${left > 0 ? `Al completar ${shop.stamps_need} ganas: ${esc(shop.reward.toLowerCase())}.` : 'Avísale a tu especialista que quieres canjearlo.'}</p><a class="btn" href="#reservar">Reservar una hora</a></section>
   <section class="pane"><h2>Movimientos</h2><ul class="list">${c.events.map(e => `<li><span>${e.kind === 'stamp' ? 'Sello, ' : e.kind === 'redeem' ? 'Canje, ' : ''}${esc(e.label)}</span><time>${new Date(e.at).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' })}</time></li>`).join('') || '<li class="mut">Tu primer sello aparecerá aquí.</li>'}</ul></section></div></div>`);
}
async function reserva(v) {
    try {
      const a = await api('ag_book', { p_slug: shop.slug, ...pide(), p_barber: B.b, p_d: B.d, p_m: B.m, p_name: U.name, p_phone: U.phone, p_notes: [B.tone && pintaUnas() && 'Tono: ' + B.tone, v.notes].filter(Boolean).join('. ').slice(0, 300), p_consent: true, p_card: getCard() });
      if (a.card) store.set(cardKey(), a.card); store.set(apKey(), [...store.get(apKey(), []), a.token].slice(-30)); B = null; payNow = v.pay === 'now'; full = payNow; await booked(a);
    } catch (e) { if (/Elige otra/.test(e.message)) { B.m = null; draw(); await loadDays(true); $('#s4').hidden = true; go('#s3'); } throw e; }
}
const acts = {
  bigqr: bigQr, ...actsPagina(() => shop), rev: b => run(b, () => resena(b.dataset.t, shop, opino)), yo: i => { (B.yo ??= {})[i.name] = i.value; }, ...payActs, ...notiActs, ics: () => ics(last),
  hrs: () => modal('Horario', `<ul class="list">${[1, 2, 3, 4, 5, 6, 0].map(w => { const h = shop.hours.find(x => x.dow === w); return `<li><span>${DAYS[w]}</span><span class="r">${h ? hm(h.from) + ' a ' + hm(h.to) : 'Cerrado'}</span></li>`; }).join('')}</ul>`),
  tn: b => { B.tone = B.tone === b.dataset.k ? '' : b.dataset.k; $$('.frascos button').forEach(x => x.setAttribute('aria-pressed', x.dataset.k === B.tone)); const m = $('#mano'); m.classList.remove('pintada'); void m.offsetWidth; m.style.setProperty('--t', tonoBg()); if (B.tone) m.classList.add('pintada'); $('#tnn').innerHTML = tonoTxt(); },
  cat: b => { B.k = b.dataset.k; draw(); $(`[data-act=cat][data-k="${B.k}"]`)?.focus({ preventScroll: true }); },
  wk: b => work(shop.works.find(w => w.id === b.dataset.id)),
  vm: b => { const on = b.previousElementSibling.classList.toggle('ab'); b.textContent = on ? 'Ver menos' : 'Ver más'; b.setAttribute('aria-expanded', on); },
  svc: b => run(null, async () => {
    const id = b.dataset.id, on = B.s.includes(id), de = i => shop.services.find(s => s.id === i), dup = on ? [] : B.s.filter(i => de(i) && repite(de(i), de(id)));
    let ids = on ? B.s.filter(x => x !== id) : [...B.s.filter(i => !dup.includes(i)), id];
    const k = !on && combo(shop.services, ids), con = k && [...ids.filter(i => !k.usa.some(s => s.id === i)), k.c.id];
    if (con && can(con)) { ids = con; toast(`Te dejamos ${k.c.name}: es lo mismo y pagas ${money(k.ahorro)} menos.`); }
    if (ids.length > MAX) return toast(`Puedes elegir hasta ${MAX} servicios por hora.`, true);
    if (!on && ids.length > 1 && !can(ids)) {
      const x = shop.services.find(s => s.id === id);
      return modal('No se pueden juntar', `<p>Ninguna especialista hace ${esc(x.name)} junto con lo que ya elegiste. Puedes reservar una hora para cada cosa.</p><button class="btn wide" data-act="sw">Cambiar a ${esc(x.name)}</button><button class="btn txt wide" data-act="no">Seguir con lo que elegí</button>`, { no: closeModal, sw: () => { closeModal(); run(null, () => setSvc([id])); } });
    }
    if (dup.length && !(con && ids === con)) toast(`Cambiamos ${dup.map(i => de(i).name).join(' y ')} por ${de(id).name}, para no repetir.`);
    const p = setSvc(ids); $(`.svc[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); await p;
    if (!on && B.s.length === 1 && B.m == null) go(B.b || shop.barbers.length < 2 ? '#s3' : '#s2'); // con el primer servicio, baja sola a elegir persona y hora
  }),
  bar: b => run(null, async () => { B.b = b.dataset.id || null; $$('[data-act=bar]').forEach(x => x.setAttribute('aria-pressed', (x.dataset.id || null) === B.b)); await loadDays(true); }),
  day: b => run(null, async () => { B.d = b.dataset.d; B.m = null; B.hrs = null; drawDays(); drawTk(); await loadHrs(); }),
  moreDays: b => run(b, async () => { Object.assign(B.days, await api('ag_days', { p_slug: shop.slug, ...pide(), p_barber: B.b, p_from: addDays(B.from, B.n), p_n: 14 })); B.days = Object.fromEntries(Object.entries(B.days).sort()); B.n += 14; drawDays(); if (!B.d) { B.d = Object.keys(B.days).find(d => B.days[d]) || null; drawDays(); if (B.d) await loadHrs(); } }),
  hr: b => { const first = B.m == null; B.m = +b.dataset.m; drawHrs(); drawTk(); $('#s4').hidden = false; if (first) go('#s4'); },
  me: i => { B.notes = i.value; },
  ok: i => { B.ok = i.checked; },
  wait: () => { const t = nowIn(shop.tz).d; modal('Lista de espera', `<p>Si se libera una hora de ${esc(svc().name.toLowerCase())}, el salón te escribe por WhatsApp.</p><form data-act="sv"><label for="wd">¿Qué día?</label><input id="wd" name="d" type="date" required min="${t}" max="${addDays(t, shop.max_days)}" value="${B.d || t}">${U ? `<p class="note" style="margin-top:12px">Te avisarán a ${esc(U.name)}, ${esc(fphone(U.phone))}.</p>` : `<label for="wn">Nombre</label><input id="wn" name="n" autocomplete="name" required minlength="2" maxlength="60"><label for="wp">WhatsApp</label><input id="wp" name="p" type="tel" inputmode="tel" autocomplete="tel" required placeholder="9 1234 5678">`}<label class="chk"><input type="checkbox" required><span>Acepto que ${esc(shop.name)} use mi nombre y teléfono para avisarme.</span></label><button class="btn wide" type="submit">Entrar a la lista</button></form>`, { sv: (b, v) => run(b, async () => { await api('ag_wait', { p_slug: shop.slug, ...pide(), p_barber: B.b, p_d: v.d, p_name: U?.name || v.n, p_phone: U?.phone || v.p, p_consent: true }); closeModal(); toast('Listo, estás en la lista de espera.'); }) }); },
  next: () => { if (B.m == null) return go(innerWidth < 900 && !B.b ? '#s2' : '#s3'); const f = $('#fb'); if (!f.checkValidity()) { go('#s4'); return setTimeout(() => f.reportValidity(), 350); } f.requestSubmit(); },
  book: (btn, v) => run(btn, async () => {
    // Primera vez: el perfil se crea aquí mismo, junto con la reserva
    if (!U) {
      const r = await api('ag_profile_create', { p_slug: shop.slug, p_first: v.first, p_last: v.last, p_phone: v.phone, p_photo: '', p_consent: true });
      store.set('me', { first: v.first.trim(), last: v.last.trim(), phone: v.phone }); if (r.exists) return taken(v, () => run(null, () => reserva(v)));
      store.set(cardKey(), r.card); await loadUser(); face();
    }
    await reserva(v);
  }),
  ph: i => run(i, async () => { if (!i.files[0]) return; ph = await shrink(i.files[0], 256, 40000, true); repic(); }), phx: () => { ph = ''; repic(); },
  pnew: (btn, v) => run(btn, async () => {
    const r = await api('ag_profile_create', { p_slug: shop.slug, p_first: v.first, p_last: v.last, p_phone: v.phone, p_photo: ph, p_consent: true });
    store.set('me', { first: v.first.trim(), last: v.last.trim(), phone: v.phone }); if (r.exists) return taken(v);
    store.set(cardKey(), r.card); U = null; await cliente(root, location.hash.slice(1), shop); scrollTo(0, 0); toast('Perfil creado. Ya puedes reservar.');
  }),
  psave: (btn, v) => run(btn, async () => { await api('ag_profile_save', { p_card: getCard(), p_first: v.first, p_last: v.last, p_phone: v.phone, p_photo: ph, p_consent: true }); U = null; await cliente(root, 'perfil', shop); toast('Perfil guardado.'); }),
  man: b => run(b, () => manage(b.dataset.t)),
  again: b => {
    const all = b.dataset.s.split(','), ok = all.filter(i => shop.services.some(s => s.id === i));
    if (!ok.length) return toast('Ese servicio ya no está disponible.', true);
    pre = can(ok) ? ok : ok.slice(0, 1); if (pre.length < all.length) toast('No todos esos servicios se pueden reservar juntos ahora. Revisa lo que quedó elegido.', true);
    B = null; location.hash = 'reservar';
  },
  forget: () => confirmBox('Cerrar mi perfil', 'Tu perfil, tus horas y tus sellos no se borran, pero dejarán de verse en este celular. Para volver a entrar necesitas el link que te envía el salón.', 'Cerrar mi perfil', async () => { if (noti()) { await turnOff(shop.slug).catch(() => { }); store.set(pushKey(), null); } [cardKey(), guestKey(), apKey(), 'me'].forEach(k => store.set(k, null)); U = B = null; setTimeout(() => { history.replaceState(null, '', '#reservar'); cliente(root, 'reservar', shop); }); }),
  inst: () => instalar(shop),
};
