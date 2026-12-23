import { DEMO, EMBED, $, $$, esc, money, hm, durTxt, plural, addDays, fday, cap, nowIn, relDay, dow, DAYS, store, fphone, wa, baseUrl, toast, run, modal, closeModal, confirmBox, bind, download, ico, walletCard, bigQr, theme, pic, linkIn, copy } from './util.js';
import { api, pay } from './api.js';
let B = null, shop, root, installEvt;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
const cardKey = () => 'card-' + shop.slug, apKey = () => 'appts-' + shop.slug;
const getCard = () => store.get(cardKey());

export async function cliente(el, h, sh) {
  root = el; shop = sh; theme(shop);
  if (h.startsWith('t-')) { store.set(cardKey(), h.slice(2)); h = 'tarjeta'; }
  if (h.startsWith('c-')) { const t = h.slice(2), l = store.get(apKey(), []); if (!l.includes(t)) store.set(apKey(), [...l, t]); shell('mis-horas'); await horas(); if (new URLSearchParams(location.search).has('pago')) { await waitPay(t); await horas(); } return manage(t); }
  const v = ['mis-horas', 'tarjeta'].includes(h) ? h : 'reservar'; shell(v);
  await (v === 'reservar' ? reservar() : v === 'tarjeta' ? tarjeta() : horas());
}
function shell(v) {
  const n = nowIn(shop.tz), t = shop.hours.find(x => x.dow === dow(n.d));
  const open = !t ? 'Hoy cerrado' : n.m < t.from ? `Hoy abre a las ${hm(t.from)}` : n.m < t.to ? `Abierto hasta las ${hm(t.to)}` : 'Cerrado por hoy';
  const tab = (id, i, l) => `<a href="#${id}"${v === id ? ' aria-current="page"' : ''}>${ico[i]}<span>${l}</span></a>`;
  root.innerHTML = `<header class="top"><div class="in shop"><div class="brand">${pic(shop.logo, 'logo', shop.name)}<div><h1>${esc(shop.name)}</h1>${v === 'reservar' && shop.about ? `<p>${esc(shop.about)}</p>` : ''}
    <div class="facts"><button data-act="hrs" style="text-decoration:underline">${open}</button>${shop.address ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(shop.address)}" target="_blank" rel="noopener">${esc(shop.address)}</a>` : ''}${shop.phone ? `<a href="${wa(shop.phone, 'Hola, tengo una consulta')}" target="_blank" rel="noopener">WhatsApp ${fphone(shop.phone)}</a>` : ''}${shop.instagram ? `<a href="https://instagram.com/${esc(shop.instagram)}" target="_blank" rel="noopener">@${esc(shop.instagram)}</a>` : ''}</div></div></div>
    <nav class="tabs" aria-label="Secciones">${tab('reservar', 'cal', 'Reservar')}${tab('mis-horas', 'clock', 'Mis horas')}${shop.stamps_on ? tab('tarjeta', 'card', 'Mi tarjeta') : ''}</nav></div><div class="pole"></div></header>
    <main class="in cli" id="v"></main>
    <footer class="foot">${DEMO ? 'Datos de ejemplo, guardados solo en este navegador. ' : ''}<a href="#panel" style="display:inline-block;padding:10px">Panel de la barbería</a>${EMBED ? '' : '<a href="privacidad.html" style="display:inline-block;padding:10px">Privacidad</a><a href="barberias.html" style="display:inline-block;padding:10px">Quiero Level Cutz en mi barbería</a>'}</footer>`;
  bind(root, acts);
}
const V = h => $('#v').innerHTML = h;

/* ───── Reservar ───── */
async function reservar() {
  if (!shop.active) return V(`<div class="empty"><h2>Reservas en pausa</h2><p>Por ahora esta barbería no recibe reservas en línea.</p></div>`);
  if (!shop.services.length || !shop.barbers.length) return V(`<div class="empty"><h2>Todavía no hay horas</h2><p>La barbería está terminando de configurar su agenda.</p></div>`);
  if (B?.slug !== shop.slug) { const me = store.get('me', {}); B = { slug: shop.slug, s: null, b: null, d: null, m: null, days: {}, from: nowIn(shop.tz).d, n: 0, hrs: null, name: me.name || '', phone: me.phone || '', notes: '', ok: false }; }
  draw(); if (B.s) await loadDays(true);
}
const svc = () => shop.services.find(s => s.id === B.s);
function draw() {
  const s = svc(), bs = s ? shop.barbers.filter(b => !b.service_ids || b.service_ids.includes(s.id)) : [];
  V(`<div class="book"><div>
  <section class="step"><h2>¿Qué te haces?</h2><div class="svcs">${shop.services.map(x => `<button class="svc" data-act="svc" data-id="${x.id}" aria-pressed="${x.id === B.s}"><b>${esc(x.name)}</b><span class="big">${money(x.price)}</span><span>${durTxt(x.duration)}${x.description ? ', ' + esc(x.description[0].toLowerCase() + x.description.slice(1)) : ''}</span></button>`).join('')}</div></section>
  ${s ? `<section class="step" id="s2"><h2>¿Con quién?</h2><div class="chips"><button class="chip" data-act="bar" data-id="" aria-pressed="${!B.b}">Me da lo mismo<small>Más horas disponibles</small></button>${bs.map(b => `<button class="chip${b.photo ? ' ph' : ''}" data-act="bar" data-id="${b.id}" aria-pressed="${b.id === B.b}">${pic(b.photo, 'face')}<span>${esc(b.name)}<small>${esc(b.bio) || 'Barbero'}</small></span></button>`).join('')}</div></section>
  <section class="step" id="s3"><h2>¿Cuándo?</h2><div class="days" id="days"></div><div id="hrs"></div></section>
  <section class="step" id="s4" ${B.m == null ? 'hidden' : ''}><h2>Tus datos</h2><form data-act="book" id="fb"><div class="row"><div><label for="bn">Nombre</label><input id="bn" name="name" data-in="me" autocomplete="name" required minlength="2" maxlength="60" value="${esc(B.name)}"></div><div><label for="bp">Teléfono</label><input id="bp" name="phone" data-in="me" type="tel" inputmode="tel" autocomplete="tel" placeholder="9 1234 5678" required value="${esc(B.phone)}"></div></div>
    <label for="bo">Algo que debamos saber (opcional)</label><input id="bo" name="notes" data-in="me" maxlength="300" value="${esc(B.notes)}">
    ${shop.pay_local && online().length ? `<fieldset class="how"><legend>¿Cómo quieres pagar?</legend><label class="chk"><input type="radio" name="pay" value="local" checked><span>${shop.deposit ? `Abono de ${money(Math.min(shop.deposit, s.price))} ahora y el resto en el local` : 'En el local, el día de tu hora'}</span></label><label class="chk"><input type="radio" name="pay" value="now"><span>Todo ahora, con ${online().map(k => LOGO[k]).join(' o ')}</span></label></fieldset>` : ''}<label class="chk"><input type="checkbox" name="ok" data-act="ok" required ${B.ok ? 'checked' : ''}><span>Acepto que ${esc(shop.name)} guarde mi nombre y teléfono para gestionar mis horas${shop.stamps_on ? ' y mi tarjeta de sellos' : ''}.${EMBED ? '' : ' <a href="privacidad.html" target="_blank" rel="noopener">Ver privacidad</a>'}</span></label>
    <button class="btn wide" type="submit">Reservar hora</button></form></section>` : ''}</div>
  <aside class="ticket" id="tk" aria-live="polite"></aside></div><div class="bar" id="bar"></div>`);
  drawDays(); drawHrs(); drawTk();
}
function drawTk() {
  const s = svc(), b = shop.barbers.find(b => b.id === B.b), has = B.m != null, tk = $('#tk'); if (!tk) return;
  tk.innerHTML = `<div class="pole"></div><div class="tk"><h2>Tu turno</h2><div class="big t${has ? '' : ' no'}">${has ? hm(B.m) : '00:00'}</div><div class="on">${B.d && s ? cap(fday(B.d)) : 'Elige un servicio para ver las horas'}</div>
   <dl><div><dt>Servicio</dt><dd>${s ? esc(s.name) : 'Sin elegir'}</dd></div><div><dt>Barbero</dt><dd>${b ? esc(b.name) : 'Me da lo mismo'}</dd></div><div><dt>Dura</dt><dd>${s ? durTxt(s.duration) : '-'}</dd></div><div><dt>${shop.deposit || !shop.pay_local || online().length ? 'Total' : 'Pagas en el local'}</dt><dd>${s ? money(s.price) : '-'}</dd></div>${s && !shop.pay_local ? '<div><dt>Se paga</dt><dd>En línea, al reservar</dd></div>' : s && shop.deposit ? `<div><dt>Abono para confirmar</dt><dd>${money(Math.min(shop.deposit, s.price))}</dd></div>` : ''}</dl>
   ${shop.stamps_on && s?.gives_stamp ? `<p><small>Esta visita suma un sello a tu tarjeta.</small></p>` : ''}<button class="btn wide" data-act="next" ${s ? '' : 'disabled'}>${has ? 'Reservar hora' : 'Elige una hora'}</button></div>`;
  $('#bar').innerHTML = s ? `<div><div class="big">${has ? hm(B.m) + ', ' + fday(B.d, { weekday: 'short', day: 'numeric' }) : esc(s.name)}</div><small>${has ? esc(s.name) + ', ' : ''}${money(s.price)}, ${durTxt(s.duration)}</small></div><button class="btn" data-act="next">${has ? 'Reservar hora' : 'Elegir hora'}</button>` : `<small>Elige un servicio para ver las horas.</small>`;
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
const drawHrs = () => { const e = $('#hrs'); if (e) e.innerHTML = !B.n ? '' : !B.d ? `<div class="empty">No quedan horas en estos días. Prueba con otro barbero o mira más días.</div>` + waitLink() : !B.hrs ? '<p class="mut">Buscando horas…</p>' : hourGrid(B.hrs, B.m) + waitLink(); };
let tick = 0;
async function loadDays(keep) {
  const my = ++tick; if (!keep) { B.days = {}; B.n = 0; B.d = B.m = null; B.hrs = null; drawDays(); drawHrs(); }
  const want = keep && B.n ? B.n : 14; const got = {};
  for (let i = 0; i < want; i += 14) Object.assign(got, await api('ag_days', { p_slug: shop.slug, p_service: B.s, p_barber: B.b, p_from: addDays(B.from, i), p_n: 14 }));
  if (my !== tick) return; B.days = Object.fromEntries(Object.entries(got).sort()); B.n = want;
  if (!B.days[B.d]) { B.d = Object.keys(B.days).find(d => B.days[d]) || null; B.m = null; B.hrs = null; }
  drawDays(); if (B.d) await loadHrs(); else { drawHrs(); drawTk(); }
}
async function loadHrs() {
  const my = ++tick; drawHrs(); const l = await api('ag_slots', { p_slug: shop.slug, p_service: B.s, p_barber: B.b, p_d: B.d }); if (my !== tick) return;
  B.hrs = l; if (!l.includes(B.m)) { B.m = null; const s4 = $('#s4'); if (s4) s4.hidden = true; } drawHrs(); drawTk();
}
const go = id => $(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' });
function gcal(a) {
  const f = m => { const d = new Date(Date.UTC(...a.d.split('-').map((x, i) => i === 1 ? x - 1 : +x), 0, m)); return d.toISOString().replace(/[-:]|\.\d+Z/g, ''); };
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(a.service + ' en ' + shop.name)}&dates=${f(a.m)}/${f(a.m + a.dur)}&ctz=${shop.tz}&location=${encodeURIComponent(shop.address)}&details=${encodeURIComponent('Con ' + a.barber + '. Cambiar o cancelar: ' + baseUrl(shop.slug) + '#c-' + a.token)}`;
}
function ics(a) {
  const f = m => { const d = new Date(Date.UTC(...a.d.split('-').map((x, i) => i === 1 ? x - 1 : +x), 0, m)); return d.toISOString().replace(/[-:]|\.\d+Z/g, ''); }, t = s => String(s).replace(/([,;\\])/g, '\\$1');
  download('hora-barberia.ics', new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Level Cutz//Agenda//ES', 'BEGIN:VEVENT', 'UID:' + a.id, 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), `DTSTART:${f(a.m)}`, `DTEND:${f(a.m + a.dur)}`, 'SUMMARY:' + t(a.service + ' en ' + shop.name), 'LOCATION:' + t(shop.address), 'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:' + t('Tu hora en ' + shop.name), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')], { type: 'text/calendar' }));
}
const ticket = (a, seal) => `<div class="ticket"><div class="pole"></div><div class="tk"><h2>Tu turno</h2><div class="big t">${hm(a.m)}</div><div class="on">${cap(fday(a.d))}</div>${seal ? `<div class="seal">HORA<br>TOMADA</div>` : ''}<dl><div><dt>Servicio</dt><dd>${esc(a.service)}</dd></div><div><dt>Barbero</dt><dd>${esc(a.barber)}</dd></div>${a.deposit || a.paid_amount ? `<div><dt>Total</dt><dd>${money(a.price)}</dd></div><div><dt>${a.paid ? 'Pagado' : a.deposit >= a.price ? 'Pago en línea' : 'Abono'}</dt><dd>${a.paid ? money(a.paid_amount || a.deposit) : money(a.deposit) + ', pendiente'}</dd></div>${(a.paid ? left(a) : a.price - a.deposit) > 0 ? `<div><dt>Pagas en el local</dt><dd>${money(a.paid ? left(a) : a.price - a.deposit)}</dd></div>` : ''}` : `<div><dt>Pagas en el local</dt><dd>${money(a.price)}</dd></div>`}${shop.address ? `<div><dt>Dirección</dt><dd>${esc(shop.address)}</dd></div>` : ''}</dl>`;
const calBtns = a => `<div class="row"><a class="btn" href="${gcal(a)}" target="_blank" rel="noopener">Google Calendar</a>${EMBED ? '' : `<button class="btn alt" data-act="ics">Calendario del celular</button>`}</div>`;
let last, payNow = false;
// ── Pago de una reserva: en línea (Mercado Pago o Flow), por transferencia o en el local, según lo que active la barbería
const LOGO = { mp: 'Mercado Pago', flow: 'Flow' }, online = () => ['mp', 'flow'].filter(k => shop[k]);
const left = a => a.price - (a.paid_amount || 0), due = a => Math.max(0, a.deposit - (a.paid_amount || 0));
let full = false;
function payBox(a) {
  const on = online(), d = due(a), rest = left(a);
  if (a.paid && a.paid_amount) return `<div class="pane pay"><h2>Pagaste ${money(a.paid_amount)}</h2><p style="margin:0">${rest > 0 ? `Te queda pagar ${money(rest)} en el local.` : 'Tu hora está pagada completa.'}</p></div>`;
  if (a.status !== 'confirmed' || rest <= 0 || a.paid || (!on.length && !d)) return '';
  const part = d > 0 && d < rest, sum = on.length && (full || !d) ? rest : d || rest;
  return `<div class="pane pay" id="pb"><h2>${d ? (d >= rest ? `Paga ${money(rest)} para confirmar` : `Abona ${money(d)} para confirmar`) : 'Paga ahora si quieres'}</h2><p>${d ? (part ? 'El abono se descuenta del total.' : 'Esta barbería recibe el pago en línea.') : 'También puedes pagar en el local, el día de tu hora.'}</p>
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
  pay: b => b.dataset.k !== 'flow' ? run(b, () => startPay('mp')) : modal('Pagar con Flow', `<form data-act="go"><label for="pe">Correo para tu comprobante</label><input id="pe" name="e" type="email" autocomplete="email" required value="${esc(store.get('mail', ''))}"><p class="mut" style="margin-top:8px"><small>Flow lo pide para enviarte el comprobante. No lo guardamos en la barbería.</small></p><button class="btn wide" type="submit">Continuar a Flow</button></form>`, { go: (x, v) => run(x, () => { store.set('mail', v.e.trim()); return startPay('flow', v.e.trim()); }) })
};
// Al volver de la pasarela se consulta el pago hasta que aparezca confirmado
async function waitPay(t) {
  history.replaceState(null, '', location.pathname + '?b=' + shop.slug + '#c-' + t); toast('Revisando tu pago…');
  for (let i = 0; i < 5; i++) { try { if ((await pay({ action: 'check', token: t })).paid || (await api('ag_appt', { p_token: t }))?.paid) return toast('Pago recibido. Tu hora está confirmada.'); } catch { } await new Promise(r => setTimeout(r, 2500)); }
  toast('Todavía no vemos el pago. Si ya pagaste, se confirmará solo en unos minutos.', true);
}
async function booked(a, again) {
  if (a.deposit && !again) a = { ...await api('ag_appt', { p_token: a.token }) || a, card: a.card };
  last = a; const mine = getCard();
  V(`<div class="done">${ticket(a, true)}${calBtns(a)}</div></div>${due(a) || a.paid || payNow ? payBox(a) : ''}<div class="row"><a class="btn alt" href="#mis-horas">Ver mis horas</a>${shop.stamps_on && mine ? `<a class="btn gold" href="#tarjeta">Ver mi tarjeta</a>` : ''}</div>
  <p class="mut" style="margin-top:16px">Puedes cambiarla o cancelarla hasta ${plural(shop.cancel_hours, 'hora', 'horas')} antes en “Mis horas”.${shop.stamps_on && !mine ? ' Tu teléfono ya tiene una tarjeta de sellos: pide en la barbería que te reenvíen el link para verla en este celular.' : ''}</p></div>`); scrollTo(0, 0);
}

/* ───── Mis horas ───── */
async function horas() {
  V('<p class="mut">Buscando tus horas…</p>'); const tk = getCard();
  const [my, ...ex] = await Promise.all([tk ? api('ag_my', { p_card: tk }) : null, ...store.get(apKey(), []).slice(-15).map(t => api('ag_appt', { p_token: t }))]);
  const all = [...(my?.appts || [])]; ex.forEach(a => a && a.slug === shop.slug && !all.some(x => x.id === a.id) && all.push(a));
  const n = nowIn(shop.tz), k = a => a.d + hm(a.m), fut = a => a.status === 'confirmed' && k(a) >= n.d + hm(n.m);
  const next = all.filter(fut).sort((a, b) => k(a) < k(b) ? -1 : 1), old = all.filter(a => !fut(a)).sort((a, b) => k(a) < k(b) ? 1 : -1);
  const st = { done: 'Atendida', no_show: 'No asististe', cancelled: 'Cancelada', confirmed: 'Pasada' };
  const it = (a, off) => `<button class="hora${off ? ' off' : ''}" data-act="${off ? 'again' : 'man'}" data-t="${a.token}" data-s="${a.service_id}"><span class="big">${hm(a.m)}</span><span><b>${relDay(a.d, n.d)}</b><span>${esc(a.service)} con ${esc(a.barber)}${off ? ', ' + st[a.status].toLowerCase() : ''}</span></span>${off ? '' : ico.r}</button>`;
  V(`<div class="two"><section><h2 style="margin-bottom:12px">Próximas</h2>${next.map(a => it(a)).join('') || `<div class="empty"><p>No tienes horas agendadas.</p><a class="btn" href="#reservar">Reservar una hora</a></div>`}</section>
   <section><h2 style="margin-bottom:12px">Anteriores</h2>${old.map(a => it(a, 1)).join('') || '<p class="mut">Aquí verás tus visitas. Toca una para repetir el servicio.</p>'}</section></div>`);
}
let M;
async function manage(t) {
  full = false;
  const a = await api('ag_appt', { p_token: t }); if (!a) return toast('No encontramos esa reserva.', true); last = a;
  const ok = a.status === 'confirmed';
  modal(ok ? 'Tu hora' : 'Reserva cerrada', `<div class="done">${ticket(a)}${ok ? calBtns(a) : ''}</div></div></div>${payBox(a)}${ok ? `${a.sure ? '<p class="note">Confirmaste que vienes. Te esperamos.</p>' : '<button class="btn gold wide" style="margin-bottom:10px" data-act="sure">Confirmo que voy</button>'}<div class="row"><button class="btn alt" data-act="mv">Cambiar día u hora</button><button class="btn txt" style="color:var(--bad)" data-act="cx">Cancelar hora</button></div>` : '<p>Esta reserva ya fue atendida o cancelada.</p>'}`, {
    sure: b => run(b, async () => { await api('ag_confirm', { p_token: t }); toast('Asistencia confirmada.'); await manage(t); }), ...payActs, ics: () => ics(a), mv: b => run(b, () => mover(a)),
    cx: () => confirmBox('Cancelar hora', `Vas a liberar tu hora del ${fday(a.d)} a las ${hm(a.m)}.${a.paid_amount ? ` Pagaste ${money(a.paid_amount)}: la devolución la gestiona la barbería, escríbeles.` : ''}`, 'Cancelar hora', async () => { await api('ag_cancel', { p_token: t }); toast('Hora cancelada.'); setTimeout(horas); })
  });
}
async function mover(a) {
  M = { d: null, m: null, days: {}, h: [] }; const today = nowIn(shop.tz).d, q = { p_slug: shop.slug, p_service: a.service_id, p_barber: a.barber_id, p_token: a.token };
  M.days = Object.assign({}, ...await Promise.all([0, 14].map(i => api('ag_days', { ...q, p_from: addDays(today, i), p_n: 14 }))));
  const pick = async d => { M.d = d; M.m = null; M.h = await api('ag_slots', { ...q, p_d: d }); show(); };
  const show = () => { const x = $('#dlg .days')?.scrollLeft || 0; modal('Cambiar hora con ' + a.barber, `<p class="mut">Ahora: ${fday(a.d)}, ${hm(a.m)}.</p><div class="days">${dayStrip(M.days, M.d)}</div>${M.d ? hourGrid(M.h, M.m) : '<p>No quedan horas con este barbero.</p>'}<div style="margin-top:16px"><button class="btn wide" data-act="sv" ${M.m == null ? 'disabled' : ''}>${M.m == null ? 'Elige una hora' : `Cambiar a ${fday(M.d, { weekday: 'long', day: 'numeric' })}, ${hm(M.m)}`}</button></div>`,
    { day: b => run(b, () => pick(b.dataset.d)), hr: b => { M.m = +b.dataset.m; show(); }, sv: b => run(b, async () => { await api('ag_move', { p_token: a.token, p_d: M.d, p_m: M.m }); closeModal(); toast('Hora cambiada.'); await horas(); }) }); $('#dlg .days').scrollLeft = x; };
  const f = Object.keys(M.days).sort().find(d => M.days[d]); M.days = Object.fromEntries(Object.entries(M.days).sort()); f ? await pick(f) : show();
}

/* ───── Mi tarjeta ───── */
async function tarjeta() {
  if (!shop.stamps_on) { location.hash = 'reservar'; return; }
  const tk = getCard(); if (!tk) return join(); V('<p class="mut">Abriendo tu tarjeta…</p>');
  const c = await api('ag_my', { p_card: tk }); if (!c || c.slug !== shop.slug) { store.set(cardKey(), null); return join(); }
  if (!EMBED) history.replaceState(null, '', '#t-' + tk); // así el ícono en iPhone abre esta tarjeta
  const prev = store.get('seen-' + tk, c.stamps); store.set('seen-' + tk, c.stamps); const left = shop.stamps_need - c.stamps;
  V(`<div class="two"><div><div class="${c.stamps > prev ? 'stamped' : ''}">${walletCard(c, shop)}</div><p class="mut" style="margin:14px 4px">Muestra el código en caja. Si reservaste hora, el sello se suma solo cuando te atienden.</p>
   ${EMBED || matchMedia('(display-mode:standalone)').matches ? '' : `<button class="btn alt wide" data-act="inst">Guardar en la pantalla de inicio</button>`}</div>
   <div><section class="pane"><h2>${left > 0 ? (left === 1 ? 'Te falta 1 sello' : `Te faltan ${left} sellos`) : 'Tu premio está listo'}</h2><p>${left > 0 ? `Al completar ${shop.stamps_need} ganas: ${esc(shop.reward.toLowerCase())}.` : 'Avísale a tu barbero que quieres canjearlo.'}</p><a class="btn" href="#reservar">Reservar una hora</a></section>
   <section class="pane"><h2>Movimientos</h2><ul class="list">${c.events.map(e => `<li><span>${e.kind === 'stamp' ? 'Sello, ' : e.kind === 'redeem' ? 'Canje, ' : ''}${esc(e.label)}</span><time>${new Date(e.at).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' })}</time></li>`).join('') || '<li class="mut">Tu primer sello aparecerá aquí.</li>'}</ul></section>
   <p style="margin-top:10px"><button class="btn txt" data-act="forget">Usar otra tarjeta en este dispositivo</button></p></div></div>`);
}
function join() {
  const me = store.get('me', {});
  V(`<div class="two"><div>${walletCard({ name: 'Tu nombre', code: 'BB-000000', token: 'ejemplo', stamps: 0 }, shop)}</div><section class="pane"><h2>Crea tu tarjeta de sellos</h2><p>Cada visita suma un sello. Con ${shop.stamps_need} ganas: ${esc(shop.reward.toLowerCase())}.</p>
  <form data-act="join"><label for="jn">Nombre</label><input id="jn" name="name" autocomplete="name" required minlength="2" maxlength="60" value="${esc(me.name)}"><label for="jp">Teléfono</label><input id="jp" name="phone" type="tel" autocomplete="tel" placeholder="9 1234 5678" required value="${esc(me.phone)}">
  <label class="chk"><input type="checkbox" name="ok" required><span>Acepto que ${esc(shop.name)} guarde mi nombre y teléfono para mi tarjeta de sellos.</span></label><button class="btn wide" type="submit">Crear mi tarjeta</button></form>
  <p class="mut" style="margin-top:14px">¿Ya tienes tarjeta? Pide en la barbería que te reenvíen tu link por WhatsApp.</p></section></div>`);
}
const acts = {
  bigqr: bigQr, ...payActs, ics: () => ics(last),
  hrs: () => modal('Horario', `<ul class="list">${[1, 2, 3, 4, 5, 6, 0].map(w => { const h = shop.hours.find(x => x.dow === w); return `<li><span>${DAYS[w]}</span><span class="r">${h ? hm(h.from) + ' a ' + hm(h.to) : 'Cerrado'}</span></li>`; }).join('')}</ul>`),
  svc: b => run(null, async () => { const first = !B.s; B.s = b.dataset.id; if (B.b && !shop.barbers.find(x => x.id === B.b && (!x.service_ids || x.service_ids.includes(B.s)))) B.b = null; B.n = 0; B.days = {}; B.d = B.m = null; draw(); if (first && innerWidth < 900) go('#s2'); await loadDays(); }),
  bar: b => run(null, async () => { B.b = b.dataset.id || null; $$('[data-act=bar]').forEach(x => x.setAttribute('aria-pressed', (x.dataset.id || null) === B.b)); await loadDays(true); }),
  day: b => run(null, async () => { B.d = b.dataset.d; B.m = null; B.hrs = null; drawDays(); drawTk(); await loadHrs(); }),
  moreDays: b => run(b, async () => { Object.assign(B.days, await api('ag_days', { p_slug: shop.slug, p_service: B.s, p_barber: B.b, p_from: addDays(B.from, B.n), p_n: 14 })); B.days = Object.fromEntries(Object.entries(B.days).sort()); B.n += 14; drawDays(); if (!B.d) { B.d = Object.keys(B.days).find(d => B.days[d]) || null; drawDays(); if (B.d) await loadHrs(); } }),
  hr: b => { const first = B.m == null; B.m = +b.dataset.m; drawHrs(); drawTk(); $('#s4').hidden = false; if (first) go('#s4'); },
  me: i => { B[{ bn: 'name', bp: 'phone', bo: 'notes' }[i.id]] = i.value; store.set('me', { name: B.name, phone: B.phone }); },
  ok: i => { B.ok = i.checked; },
  wait: () => { const me = store.get('me', {}), t = nowIn(shop.tz).d; modal('Lista de espera', `<p>Si se libera una hora de ${esc(svc().name.toLowerCase())}, la barbería te escribe por WhatsApp.</p><form data-act="sv"><label for="wd">¿Qué día?</label><input id="wd" name="d" type="date" required min="${t}" max="${addDays(t, shop.max_days)}" value="${B.d || t}"><label for="wn">Nombre</label><input id="wn" name="n" autocomplete="name" required minlength="2" maxlength="60" value="${esc(me.name)}"><label for="wp">Teléfono</label><input id="wp" name="p" type="tel" autocomplete="tel" placeholder="9 1234 5678" required value="${esc(me.phone)}"><label class="chk"><input type="checkbox" required><span>Acepto que ${esc(shop.name)} use mi nombre y teléfono para avisarme.</span></label><button class="btn wide" type="submit">Entrar a la lista</button></form>`, { sv: (b, v) => run(b, async () => { await api('ag_wait', { p_slug: shop.slug, p_service: B.s, p_barber: B.b, p_d: v.d, p_name: v.n, p_phone: v.p, p_consent: true }); closeModal(); toast('Listo, estás en la lista de espera.'); }) }); },
  next: () => { if (B.m == null) return go('#s3'); const f = $('#fb'); if (!f.checkValidity()) { go('#s4'); return setTimeout(() => f.reportValidity(), 350); } f.requestSubmit(); },
  book: (btn, v) => run(btn, async () => {
    try {
      const a = await api('ag_book', { p_slug: shop.slug, p_service: B.s, p_barber: B.b, p_d: B.d, p_m: B.m, p_name: v.name, p_phone: v.phone, p_notes: v.notes, p_consent: true, p_card: getCard() });
      if (a.card) store.set(cardKey(), a.card); store.set(apKey(), [...store.get(apKey(), []), a.token].slice(-30)); B = null; payNow = v.pay === 'now'; full = payNow; await booked(a);
    } catch (e) { if (/Elige otra/.test(e.message)) { B.m = null; await loadDays(true); $('#s4').hidden = true; go('#s3'); } throw e; }
  }),
  join: (btn, v) => run(btn, async () => { const r = await api('ag_join', { p_slug: shop.slug, p_name: v.name, p_phone: v.phone, p_consent: true }); store.set(cardKey(), r.card); store.set('me', { name: v.name, phone: v.phone }); await tarjeta(); toast('Tarjeta creada.'); }),
  man: b => run(b, () => manage(b.dataset.t)),
  again: b => { if (!shop.services.some(s => s.id === b.dataset.s)) return toast('Ese servicio ya no está disponible.', true); B = null; location.hash = 'reservar'; setTimeout(() => $(`.svc[data-id="${CSS.escape(b.dataset.s)}"]`)?.click(), 80); },
  forget: () => confirmBox('Usar otra tarjeta', 'Esta tarjeta dejará de verse en este dispositivo. Para recuperarla, pide tu link en la barbería.', 'Quitar tarjeta', async () => { store.set(cardKey(), null); history.replaceState(null, '', '#tarjeta'); setTimeout(join); }),
  inst: async () => { if (installEvt) { installEvt.prompt(); installEvt = null; return; } const ios = /iPhone|iPad|iPod/.test(navigator.userAgent); modal('Guardar en la pantalla de inicio', ios ? '<p>En Safari, toca el botón Compartir y elige “Agregar a inicio”. La tarjeta quedará como una app más.</p>' : '<p>Abre el menú del navegador y elige “Agregar a la pantalla principal” o “Instalar app”.</p>'); }
};
