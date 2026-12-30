// Motor de demostración: imita las funciones de la base de datos con datos de ejemplo guardados en este navegador.
import { store, nowIn, addDays, dow, CERAMICA, NAIL } from './util.js';
const K = NAIL ? 'demo-nailspot2' : 'demo', SLUG = NAIL ? 'nailspot' : 'casa-petalo';
const abs = (d, m) => { const [y, a, b] = d.split('-'); return Date.UTC(y, a - 1, b) / 6e4 + m; };
const now = () => { const n = nowIn(); return abs(n.d, n.m); };
const rid = () => crypto.randomUUID?.() || 'x' + Math.random().toString(36).slice(2) + Date.now().toString(36);
const fail = t => { throw new Error(t); };
const phone = p => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 8) d = '569' + d; else if (d.length === 9 && d[0] === '9') d = '56' + d; if (d.length < 10 || d.length > 15) fail('Revisa el teléfono: escribe 9 dígitos, por ejemplo 9 1234 5678.'); return d; };
let S, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const save = () => store.set(K, S);
const WORKS = () => (NAIL ? [['Francesa clásica', 'b1', 'nail-francesa'], ['Rojo cereza', 'b2', 'nail-cereza'], ['Cromo perla', 'b1', 'nail-perla'], ['Nude con línea dorada', 'b3', 'nail-dorada'], ['Espresso', 'b2', 'nail-espresso']] : [['Francesa clásica', 'b1', 'nail-francesa'], ['Rojo cereza', 'b1', 'nail-cereza'], ['Cromo perla', 'b1', 'nail-perla'], ['Espresso', 'b1', 'nail-espresso']]).map(([caption, barber_id, n], i) => ({ id: 'w' + i, caption, barber_id, src: `img/trabajos/${n || i + 1}.webp` }));
function start() {
  const today = nowIn().d, wk = (f, t, off = [0]) => [1, 2, 3, 4, 5, 6, 0].filter(d => !off.includes(d)).flatMap(d => [{ dow: d, from: f, to: 840 }, { dow: d, from: 900, to: d === 6 ? 1080 : t }]);
  S = store.get(K); if (S && S.biz.mp_on === undefined) Object.assign(S.biz, { mp_on: true, flow_on: true, pay_local: true });
  if (S && S.biz.hold_on == null) Object.assign(S.biz, { hold_on: false, hold_online: 60, hold_transfer: 1440 });
  if (S) { S.works ??= WORKS(); if (S.works.some(w => /trabajos\/\d/.test(w.src))) S.works = WORKS(); S.biz.cover_v ??= ''; S.biz.market_on ??= false; S.biz.comuna ??= ''; S.biz.guide ??= ['local', 'serv', 'equipo']; }
  if (['#f6d3dc', '#ff94bb'].includes(S?.biz.color)) Object.assign(S.biz, { color: '#f9cfdc', accent: '#a63a6d' });
  if (S && !S.biz.color) Object.assign(S.biz, { color: '#f9cfdc', accent: '#a63a6d' });
  if (!S) {
    const sv = (id, name, description, price, duration, sort) => ({ id, name, description, price, duration, sort, gives_stamp: true, active: true });
    S = {
      biz: { id: 'z', cover_v: '', market_on: false, comuna: '', slug: 'casa-petalo', name: 'Casa Pétalo', about: 'Uñas, pestañas, cejas y cabello, con hora y sin apuro.', address: 'Av. Italia 1450, Providencia', phone: '56912345678', instagram: 'casapetalo.cl', tz: 'America/Santiago', slot_step: 30, min_notice: 60, max_days: 30, cancel_hours: 2, stamps_on: true, stamps_need: 10, reward: 'Esmaltado permanente gratis', active: true, color: '#f9cfdc', accent: '#a63a6d', mp_on: true, flow_on: true, pay_local: true, hold_on: false, hold_online: 60, hold_transfer: 1440, guide: ['local', 'serv', 'equipo'] },
      services: [sv('s1', 'Esmaltado permanente', 'Manicure, cutícula y color a elección', 16000, 60, 1), sv('s2', 'Kapping gel', 'Refuerza tu uña natural', 22000, 90, 2), sv('s3', 'Pedicure spa', 'Exfoliación, masaje y esmaltado', 20000, 60, 3), sv('s4', 'Pestañas pelo a pelo', 'Set completo, efecto natural', 28000, 120, 4), sv('s5', 'Lifting de pestañas', 'Curva y tinte, dura hasta 8 semanas', 20000, 60, 5), sv('s6', 'Perfilado de cejas', 'Diseño con hilo o cera', 9000, 30, 6), sv('s7', 'Corte y brushing', 'Lavado, corte y peinado', 18000, 60, 7), sv('s8', 'Balayage', 'Incluye matiz e hidratación', 75000, 180, 8), sv('s9', 'Hidratación de cabello', 'Mascarilla y sellado', 24000, 60, 9)],
      barbers: [{ id: 'b1', name: 'Cami', bio: 'Uñas y nail art', service_ids: ['s1', 's2', 's3'], active: true, sort: 1, commission: 50, hours: wk(600, 1200) }, { id: 'b2', name: 'Fran', bio: 'Pestañas y cejas', service_ids: ['s4', 's5', 's6'], active: true, sort: 2, commission: 45, hours: wk(600, 1140, [0, 1]) }, { id: 'b3', name: 'Javi', bio: 'Color y peinado', service_ids: ['s7', 's8', 's9'], active: true, sort: 3, commission: 45, hours: wk(660, 1200, [0, 3]) }],
      customers: [['Antonia Rojas', 7, 'BB-K7QX21'], ['Daniela Fuentes', 3, 'BB-P3ZA58'], ['Trinidad Araya', 10, 'BB-M4RT07'], ['Isidora Soto', 5, 'BB-X8LD33'], ['Josefa Vera', 1, 'BB-C2HN64'], ['Ignacia Pino', 9, 'BB-V6QS19'], ['Florencia Morales', 2, 'BB-J5WE80'], ['Fernanda Castro', 6, 'BB-T1BK42'], ['Martina Silva', 4, 'BB-R9GY75'], ['Andrea Muñoz', 8, 'BB-H3FU26'],
        ...['Catalina', 'Valentina', 'Sofía', 'Gabriela', 'Emilia', 'Rocío', 'Paula', 'Constanza'].flatMap((n, i) => ['Reyes', 'Lagos', 'Contreras', 'Medina', 'Bravo', 'Carrasco', 'Tapia'].map((a, j) => [n + ' ' + a, (i * 3 + j) % 9, 'BB-' + (46656 * 36 + i * 7919 + j * 104729).toString(36).toUpperCase().padStart(6, 'D')]))]
        .map(([name, stamps, code], i) => ({ id: 'c' + i, name, stamps, code, token: 'demo' + i + 'a1b2c3d4e5f60718293a4b5c6d7e', phone: '569000000' + String(i).padStart(2, '0'), notes: i === 0 ? 'Uñas almendradas, tonos nude. Prefiere la mañana.' : '' })),
      works: WORKS(), waits: [{ id: 'w1', d: addDays(today, 1), name: 'Camila Rivas', phone: '56900000090', service: 'Kapping gel', barber: 'Cami' }, { id: 'w2', d: addDays(today, 3), name: 'Renata Salas', phone: '56900000091', service: 'Balayage', barber: null }], appts: [], blocks: [], events: [], codes: [], last: addDays(today, -29)
    };
    if (NAIL) { // salón de presentación, solo uñas: /glow/?demo=nailspot
      Object.assign(S.biz, { slug: SLUG, name: 'NailSpot', about: 'Manicure y nail art, con hora.', address: 'Valparaíso', phone: '', instagram: '', color: CERAMICA[0], accent: CERAMICA[1], guide: ['local', 'marca', 'serv', 'equipo', 'avisos', 'link'] });
      S.services = [sv('s1', 'Esmaltado permanente', 'Manicure, cutícula y color a elección', 16000, 60, 1), sv('s2', 'Kapping gel', 'Refuerza tu uña natural', 22000, 90, 2), sv('s3', 'Uñas soft gel', 'Largo y forma a tu gusto', 28000, 120, 3), sv('s4', 'Diseño nail art', 'Se suma a cualquier servicio de uñas', 8000, 30, 4), sv('s5', 'Pedicure spa', 'Exfoliación, masaje y esmaltado', 20000, 60, 5), sv('s6', 'Retiro de esmaltado', 'Sin dañar tu uña', 6000, 30, 6)];
      S.barbers.forEach((b, i) => Object.assign(b, { service_ids: null, bio: ['Francesas y nail art', 'Soft gel y kapping', 'Pedicure y esmaltado'][i] }));
      S.waits[1].service = 'Uñas soft gel';
    }
    S.events = (NAIL ? [[0, 9, 'Kapping gel'], [0, 30, 'Esmaltado permanente'], [0, 52, 'Uñas soft gel'], [1, 5, 'Pedicure spa']] : [[0, 9, 'Kapping gel'], [0, 30, 'Esmaltado permanente'], [0, 52, 'Lifting de pestañas'], [1, 5, 'Balayage']]).map(([c, d, l], i) => ({ id: i + 1, c: 'c' + c, kind: 'stamp', qty: 1, label: l, at: Date.now() - d * 864e5 }));
    store.set('card-' + SLUG, S.customers[0].token);
  }
  const to = addDays(today, 6); // rellena la agenda de ejemplo hasta la próxima semana
  for (let d = S.last; d <= to; d = addDays(d, 1)) S.barbers.slice(0, 3).forEach(b => {
    if (!'b1b2b3'.includes(b.id)) return;
    b.hours.filter(h => h.dow === dow(d)).forEach(h => {
      for (let m = h.from; m < h.to; m += 30) {
        const busy = d <= today ? .42 : .3; if (rnd() > busy) continue; const l = S.services.filter(x => !b.service_ids || b.service_ids.includes(x.id)), s = l[Math.floor(rnd() * l.length)]; if (!s || m + s.duration > h.to) continue;
        const past = abs(d, m + s.duration) < now(), c = [1, 1, 1, 1].map(() => S.customers[Math.floor(rnd() * S.customers.length)]).find(c => !S.appts.some(a => a.customer_id === c.id && Math.abs(abs(a.d, 0) - abs(d, 0)) < 8640)); if (!c || (d > today && c.id === 'c0')) continue;
        put({ barber_id: b.id, s, c, d, m, status: past ? (rnd() < .07 ? 'no_show' : 'done') : 'confirmed', source: rnd() < .7 ? 'web' : 'panel' }, true); m += s.duration - 30;
      }
    });
  });
  if (S.last <= to) S.last = addDays(to, 1); save();
}
const clash = (b, d, m, dur, skip) => S.appts.some(a => a.barber_id === b && a.id !== skip && /confirmed|done/.test(a.status) && abs(a.d, a.m) < abs(d, m + dur) && abs(a.d, a.m + a.dur) > abs(d, m));
// Varios servicios se suman como si fueran uno, igual que ag__svcs en la base
function svcs(id, extra) {
  const ids = [id, ...(extra || [])], l = ids.map(i => S.services.find(s => s.id === i && s.active)), sum = k => l.reduce((n, s) => n + s[k], 0);
  return l.every(Boolean) && new Set(ids).size === ids.length && ids.length <= 5 ? { id, ids, name: l.map(s => s.name).join(' + '), price: sum('price'), duration: sum('duration') } : null;
}
function put({ barber_id, s, c, d, m, status = 'confirmed', notes = '', source = 'web' }, quiet) {
  if (clash(barber_id, d, m, s.duration)) { if (quiet) return; fail('Se topa con otra hora de esa especialista.'); }
  const a = { id: rid(), token: rid(), barber_id, service_id: s.id, service_ids: s.ids || [s.id], service: s.name, price: s.price, customer_id: c.id, d, m, dur: s.duration, status, notes, source, paid_amount: 0, deposit: source === 'web' && !quiet ? (S.biz.pay_local === false ? s.price : Math.min(s.price, S.biz.deposit || 0)) : 0, paid: false, made: quiet ? 0 : Date.now(), sure: !!quiet && status === 'confirmed' && rnd() < .4 }; S.appts.push(a); return a;
}
const J = a => ({ ...a, barber: S.barbers.find(b => b.id === a.barber_id)?.name });
function free(sid, bid, d, skip, extra = S.appts.find(a => a.id === skip)?.service_ids?.slice(1)) {
  const s = svcs(sid, extra), z = S.biz; if (!s || !z.active || d > addDays(nowIn().d, z.max_days)) return [];
  const out = [];
  S.barbers.filter(b => b.active && (!bid || b.id === bid) && (!b.service_ids || s.ids.every(i => b.service_ids.includes(i)))).forEach(b => b.hours.filter(h => h.dow === dow(d)).forEach(h => {
    for (let m = h.from; m + s.duration <= h.to; m += z.slot_step) {
      if (abs(d, m) < now() + z.min_notice || clash(b.id, d, m, s.duration, skip)) continue;
      if (S.blocks.some(k => (!k.barber_id || k.barber_id === b.id) && abs(k.d, k.m) < abs(d, m + s.duration) && abs(k.d, k.m + k.dur) > abs(d, m))) continue;
      out.push({ m, b: b.id });
    }
  }));
  return out;
}
function customer(name, ph) {
  name = String(name || '').trim(); if (name.length < 2) fail('Escribe tu nombre.'); ph = phone(ph);
  let c = S.customers.find(x => x.phone === ph); if (c) return [c, false];
  c = { id: rid(), name, phone: ph, stamps: 0, notes: '', code: 'BB-' + Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, '7'), token: rid().replace(/-/g, '') }; S.customers.push(c); return [c, true];
}
const ev = (c, kind, qty, label, x = {}) => { S.events.push({ id: (S.events.at(-1)?.id || 0) + 1, c: c.id, kind, qty, label, at: Date.now(), ...x }); c.stamps += qty; };
const live = e => !S.events.some(v => v.voids === e.id);
const voidEv = e => { const c = C(e.c); if (e.kind === 'stamp' && c.stamps < 1) fail('Ese sello ya se usó en un canje. Deshaz primero el canje.'); ev(c, 'void', -e.qty, 'Anulado: ' + e.label, { voids: e.id, appt: e.appt }); };
const C = id => S.customers.find(c => c.id === id) || fail('No encontramos esa clienta.');
const byTok = t => S.appts.find(a => a.token === t);
const mine2 = t => byTok(t) || fail('No encontramos esa reserva.');
const mine = t => { const a = byTok(t) || fail('No encontramos esa reserva.'); if (a.status !== 'confirmed') fail('Esta reserva ya no se puede cambiar.'); if (abs(a.d, a.m) < now() + S.biz.cancel_hours * 60) fail(`Faltan menos de ${S.biz.cancel_hours} horas. Llama al salón para cambiarla.`); return a; };
const upsert = (list, p, def) => { if (p.id) Object.assign(list.find(x => x.id === p.id), p); else list.push({ ...def, ...p, id: rid(), sort: list.length + 1 }); };
const F = {
  ag_shop: ({ p_slug }) => p_slug !== S.biz.slug ? null : { ...S.biz, works: S.works, rating: rating(), reviews: S.reviews.filter(r => r.body && !r.hidden).slice(0, 4), gift: S.biz.gift_on ? { amounts: S.biz.gift_amounts, months: S.biz.gift_months } : null, promo_days: S.biz.promo_on === false ? null : S.biz.promo_days || 21, mp: S.biz.mp_on, flow: S.biz.flow_on, pay_local: S.biz.pay_local !== false, services: S.services.filter(s => s.active), barbers: S.barbers.filter(b => b.active), hours: [0, 1, 2, 3, 4, 5, 6].map(w => { const h = S.barbers.filter(b => b.active).flatMap(b => b.hours.filter(h => h.dow === w)); return h.length && { dow: w, from: Math.min(...h.map(x => x.from)), to: Math.max(...h.map(x => x.to)) }; }).filter(Boolean) },
  ag_days: ({ p_service, p_extra, p_barber, p_from, p_n, p_token }) => Object.fromEntries(Array.from({ length: p_n }, (_, i) => addDays(p_from, i)).map(d => [d, new Set(free(p_service, p_barber, d, byTok(p_token)?.id, p_extra).map(x => x.m)).size])),
  ag_slots: ({ p_service, p_extra, p_barber, p_d, p_token }) => [...new Set(free(p_service, p_barber, p_d, byTok(p_token)?.id, p_extra).map(x => x.m))].sort((a, b) => a - b),
  ag_book: p => {
    if (!p.p_consent) fail('Falta aceptar el uso de tu nombre y teléfono para la reserva.');
    const load = b => S.appts.filter(a => a.barber_id === b && a.d === p.p_d).length, f = free(p.p_service, p.p_barber, p.p_d, null, p.p_extra).filter(x => x.m === p.p_m).sort((a, b) => load(a.b) - load(b.b))[0];
    if (!f) fail('Esa hora ya no está disponible. Elige otra.'); const [c, isNew] = customer(p.p_name, p.p_phone);
    if (S.appts.filter(a => a.customer_id === c.id && a.status === 'confirmed' && abs(a.d, a.m) > now()).length >= 3) fail('Ya tienes 3 horas agendadas con este teléfono. Cancela una para reservar otra.');
    const a = put({ barber_id: f.b, s: svcs(p.p_service, p.p_extra), c, d: p.p_d, m: p.p_m, notes: p.p_notes }); return { ...J(a), card: isNew || c.token === p.p_card ? c.token : null };
  },
  ag_join: p => { if (!p.p_consent) fail('Falta aceptar el uso de tu nombre y teléfono.'); const [c, n] = customer(p.p_name, p.p_phone); if (!n) fail('Ese teléfono ya tiene tarjeta. Pide en el salón que te reenvíen tu link.'); return { card: c.token }; },
  ag_profile_create: p => { if (!p.p_consent) fail('Falta aceptar el uso de tus datos.'); const [c, n] = customer(`${p.p_first} ${p.p_last}`.replace(/\s+/g, ' ').trim(), p.p_phone); if (!n) return { exists: true }; Object.assign(c, { last_name: p.p_last.trim(), photo: p.p_photo }); return { card: c.token }; },
  ag_profile: ({ p_card }) => { const c = S.customers.find(x => x.token === p_card); if (!c) return null; const l = c.last_name && c.name.endsWith(' ' + c.last_name) ? c.last_name : c.name.split(' ').slice(1).join(' '); return { slug: S.biz.slug, name: c.name, first: l ? c.name.slice(0, -l.length - 1) : c.name, last: l, phone: c.phone, photo: c.photo || '', consent: true }; },
  ag_profile_save: p => { const c = S.customers.find(x => x.token === p.p_card) || fail('No encontramos tu perfil.'), t = phone(p.p_phone); if (S.customers.some(x => x !== c && x.phone === t)) fail('Ese WhatsApp ya tiene otro perfil en este salón.'); Object.assign(c, { name: `${p.p_first} ${p.p_last}`.replace(/\s+/g, ' ').trim(), last_name: p.p_last.trim(), phone: t, photo: p.p_photo }); },
  ag_customer_photo: ({ p_id, p_clear }) => { const c = C(p_id); if (p_clear) c.photo = ''; return c.photo || ''; },
  ag_my: ({ p_card }) => { const c = S.customers.find(x => x.token === p_card); return c ? { ...c, slug: S.biz.slug, appts: S.appts.filter(a => a.customer_id === c.id).map(a => ({ ...J(a), stars: stars(a) })).sort((a, b) => abs(b.d, b.m) - abs(a.d, a.m)).slice(0, 30), events: S.events.filter(e => e.c === c.id).sort((a, b) => b.at - a.at).slice(0, 30) } : null; },
  ag_appt: ({ p_token }) => { const a = byTok(p_token); return a ? { ...J(a), slug: S.biz.slug, stars: stars(a), said: S.reviews.find(r => r.appt === a.id)?.body || '', pay_info: a.deposit && !a.paid && a.status === 'confirmed' ? S.biz.pay_info || '' : '' } : null; },
  ag_confirm: ({ p_token }) => { const a = byTok(p_token); if (a?.status !== 'confirmed' || abs(a.d, a.m) < now()) fail('Esta reserva ya no se puede confirmar.'); a.sure = true; },
  ag_wait: p => { if (p.p_d < nowIn().d || p.p_d > addDays(nowIn().d, S.biz.max_days)) fail(`Elige un día dentro de los próximos ${S.biz.max_days} días.`); const ph = phone(p.p_phone); S.waits ??= []; if (!S.waits.some(w => w.d === p.p_d && w.phone === ph)) S.waits.push({ id: rid(), d: p.p_d, name: p.p_name.trim(), phone: ph, service: svcs(p.p_service, p.p_extra).name, barber: S.barbers.find(b => b.id === p.p_barber)?.name || null }); },
  ag_lead: p => { if (!p.p_consent) fail('Falta aceptar que te contactemos.'); if (p.p_name.trim().length < 2 || p.p_shop.trim().length < 2) fail('Escribe tu nombre y el de tu salón.'); (S.leads ??= []).push({ id: rid(), name: p.p_name.trim(), shop: p.p_shop.trim(), phone: phone(p.p_phone), note: p.p_note || '', created_at: new Date().toISOString() }); },
  ag_waits: () => (S.waits || []).filter(w => w.d >= nowIn().d).sort((a, b) => a.d < b.d ? -1 : 1), ag_wait_done: ({ p_id }) => { S.waits = S.waits.filter(w => w.id !== p_id); },
  ag_save_brand: p => { Object.assign(S.biz, { color: p.p_color, accent: p.p_accent, logo: p.p_logo }); }, ag_save_photo: ({ p_barber, p_photo }) => { S.barbers.find(b => b.id === p_barber).photo = p_photo; },
  ag_paid: ({ p_id, p_on }) => { const a = S.appts.find(a => a.id === p_id); if (a.provider) fail('Este pago se confirmó en línea y no se puede cambiar a mano.'); a.paid = p_on; a.paid_amount = p_on ? a.deposit : 0; },
  ag_demo_pay: b => { if (b.action !== 'start') return { ok: true, paid: false }; const gf = S.gifts.find(g => g.token === b.token); if (gf) { gOn(gf); gf.provider = b.provider; return { demo: true }; } const a = mine2(b.token); a.paid_amount = b.full ? a.price : a.deposit; a.paid = true; a.provider = b.provider; return { demo: true }; },
  ag_save_gateway: p => { if (p.p_on && String(p.p_key || '').trim().length < 10) fail(p.p_provider === 'mp' ? 'Pega el Access Token de Mercado Pago.' : 'Pega la API Key de Flow.'); S.biz[p.p_provider + '_on'] = p.p_on; if (!S.biz.mp_on && !S.biz.flow_on) S.biz.pay_local = true; },
  ag_save_hold: ({ p_on }) => { S.biz.hold_on = p_on; },
  ag_save_paylocal: ({ p_on }) => { if (!p_on && !S.biz.mp_on && !S.biz.flow_on) fail('Conecta Mercado Pago o Flow antes de quitar el pago en el local.'); S.biz.pay_local = p_on; },
  ag_save_pay: p => { if (p.p_deposit > 0 && p.p_info.trim().length < 5 && !S.biz.mp_on && !S.biz.flow_on) fail('Conecta una forma de pago en línea o escribe tus datos de transferencia.'); Object.assign(S.biz, { deposit: p.p_deposit, pay_info: p.p_info.trim(), review_url: p.p_review.trim() }); },
  ag_save_market: ({ p_on, p_comuna }) => { const c = (p_comuna || '').trim(); if (p_on && c.length < 3) fail('Escribe tu comuna para que te encuentren.'); S.biz.market_on = p_on; S.biz.comuna = c; },
  ag_save_cover: ({ p_photo: v }) => { S.biz.cover_v = v.length > 1 ? 'demo' : v; S.biz.cover = v.length > 1 ? v : ''; }, ag_cover: () => S.biz.cover || null,
  ag_work_list: () => S.works, ag_work_add: p => { if (S.works.length >= 12) fail('Ya tienes 12 fotos. Quita una para subir otra.'); S.works.unshift({ id: rid(), photo: p.p_photo, caption: p.p_caption.trim(), barber_id: p.p_barber }); }, ag_work_delete: ({ p_id }) => { S.works = S.works.filter(w => w.id !== p_id); },
  ag_guide: ({ p_step }) => { if (!S.biz.guide.includes(p_step)) S.biz.guide.push(p_step); },
  ag_transfer: () => rid().slice(0, 12).toUpperCase(), ag_leads_list: () => [...(S.leads || [])].reverse(), ag_lead_done: ({ p_id }) => { S.leads = S.leads.filter(l => l.id !== p_id); }, ag_commission: ({ p_barber, p_pct }) => { S.barbers.find(b => b.id === p_barber).commission = p_pct; },
  ag_news: ({ p_since }) => { const w = a => ({ ...J(a), name: C(a.customer_id).name }), isNew = a => a.source === 'web' && a.made > p_since; return { at: Date.now(), items: p_since ? S.appts.filter(a => isNew(a) && a.status === 'confirmed').map(w) : [],
    changes: p_since ? S.appts.filter(a => a.changed > p_since && (a.change === 'cancel' ? a.status === 'cancelled' : a.status === 'confirmed' && !isNew(a))).map(a => ({ ...w(a), change: a.change, from_d: a.from_d })) : [] }; },
  ag_cancel: ({ p_token }) => { Object.assign(mine(p_token), { status: 'cancelled', change: 'cancel', changed: Date.now() }); },
  ag_move: ({ p_token, p_d, p_m }) => { const a = mine(p_token); if (!free(a.service_id, a.barber_id, p_d, a.id).some(x => x.m === p_m)) fail('Esa hora ya no está disponible. Elige otra.'); if (a.d === p_d && a.m === p_m) return J(a); Object.assign(a, { change: 'move', changed: Date.now(), from_d: a.d, d: p_d, m: p_m, sure: false }); return J(a); },
  ag_belleza: () => ['z'],
  ag_me: () => ({ platform: true, shops: [{ id: 'z', slug: S.biz.slug, name: S.biz.name, role: 'owner', barber_id: 'b1' }] }),
  ag_save_promo: p => { if (p.p_text.trim().length < 5) fail('Revisa el mensaje (5 a 160 letras) y los días (3 a 90).'); Object.assign(S.biz, { promo_on: p.p_on, promo_days: p.p_days, promo_text: p.p_text.trim(), promo_until: p.p_until }); },
  ag_panel: () => ({ promo_on: true, promo_days: 21, promo_text: '¿Lista para un cambio de color? Reserva tu próxima visita en un minuto.', promo_until: '2027-03-20', ...S.biz, role: 'owner', services: S.services, barbers: S.barbers.map(b => ({ ...b, has_user: b.id === 'b1', invite: S.codes.find(k => k.b === b.id)?.code })) }),
  ag_agenda: ({ p_from, p_to }) => ({ appts: S.appts.filter(a => a.d >= p_from && a.d <= p_to).sort((a, b) => abs(a.d, a.m) - abs(b.d, b.m)).map(a => { const c = S.customers.find(c => c.id === a.customer_id); return { ...J(a), name: c.name, phone: c.phone, stamps: c.stamps }; }), blocks: S.blocks.filter(k => abs(k.d, k.m) < abs(p_to, 1440) && abs(k.d, k.m + k.dur) > abs(p_from, 0)) }),
  ag_staff_services: ({ p_id, p_services }) => { const a = S.appts.find(a => a.id === p_id), s = svcs(p_services[0], p_services.slice(1)) || fail('Elige un servicio.'); if (a.status !== 'confirmed') fail('Solo se cambian horas confirmadas.'); if (clash(a.barber_id, a.d, a.m, s.duration, a.id)) fail('No alcanza el tiempo: se topa con la hora siguiente. Mueve la hora o quita un servicio.'); if (!a.paid && a.deposit) a.deposit = a.deposit >= a.price ? s.price : Math.min(a.deposit, s.price); Object.assign(a, { service_id: s.id, service_ids: s.ids, service: s.name, price: s.price, dur: s.duration }); return J(a); },
  ag_staff_book: p => { const s = svcs(p.p_service, p.p_extra) || fail('Elige un servicio.'); const [c] = customer(p.p_name, p.p_phone); return J(put({ barber_id: p.p_barber, s, c, d: p.p_d, m: p.p_m, notes: p.p_notes, source: 'panel' })); },
  ag_staff_move: p => { const a = S.appts.find(a => a.id === p.p_id); if (clash(p.p_barber, p.p_d, p.p_m, a.dur, a.id)) fail('Se topa con otra hora de esa especialista.'); Object.assign(a, { barber_id: p.p_barber, d: p.p_d, m: p.p_m, sure: false }); },
  ag_status: ({ p_id, p_status }) => {
    const a = S.appts.find(a => a.id === p_id), c = C(a.customer_id); if (/confirmed|done/.test(p_status) && clash(a.barber_id, a.d, a.m, a.dur, a.id)) fail('Esa hora ya la ocupa otra clienta.');
    const e = S.events.find(e => e.appt === p_id && e.kind === 'stamp' && live(e)); if (p_status !== 'done' && e) voidEv(e); a.status = p_status;
    if (p_status === 'done' && !e && S.biz.stamps_on && S.services.some(s => (a.service_ids || [a.service_id]).includes(s.id) && s.gives_stamp)) ev(c, 'stamp', 1, a.service, { appt: p_id }); return { stamps: c.stamps };
  },
  ag_customers_list: () => S.customers.map(c => { const v = S.appts.filter(a => a.customer_id === c.id), ok = v.filter(a => a.status === 'done'); return { ...c, photo: !!c.photo, visits: ok.length, spent: ok.reduce((n, a) => n + a.price, 0), last: ok.map(a => a.d).sort().at(-1) || null, noshow: v.filter(a => a.status === 'no_show').length }; }).sort((a, b) => a.name.localeCompare(b.name)),
  ag_customer_save: p => { const ph = phone(p.p_phone); if (S.customers.some(c => c.phone === ph && c.id !== p.p_id)) fail('Ya hay una clienta con ese teléfono.'); if (p.p_id) Object.assign(C(p.p_id), { name: p.p_name.trim(), phone: ph, notes: p.p_notes }); else customer(p.p_name, ph)[0].notes = p.p_notes || ''; },
  ag_customer_delete: ({ p_id }) => { S.customers = S.customers.filter(c => c.id !== p_id); S.appts = S.appts.filter(a => a.customer_id !== p_id); S.events = S.events.filter(e => e.c !== p_id); },
  ag_stamp: p => { const c = C(p.p_customer); if (S.events.some(e => e.c === c.id && e.kind === 'stamp' && live(e) && e.at > Date.now() - 18e5)) fail('Ya recibió un sello hace menos de 30 minutos.'); ev(c, 'stamp', 1, p.p_label); return { stamps: c.stamps }; },
  ag_redeem: p => { const c = C(p.p_customer), n = S.biz.stamps_need; if (c.stamps < n) fail(`Le faltan ${n - c.stamps} sellos para el premio.`); ev(c, 'redeem', -n, S.biz.reward); return { stamps: c.stamps }; },
  ag_undo: p => { const e = S.events.filter(e => e.c === p.p_customer && e.kind !== 'void' && e.at > Date.now() - 864e5 && live(e)).at(-1) || fail('No hay movimientos de las últimas 24 horas para deshacer.'); voidEv(e); return { stamps: C(p.p_customer).stamps }; },
  ag_block: p => { const dur = abs(p.p_d2, p.p_m2) - abs(p.p_d, p.p_m); if (dur <= 0) fail('El término debe ser después del inicio.'); S.blocks.push({ id: rid(), barber_id: p.p_barber, d: p.p_d, m: p.p_m, dur, reason: p.p_reason }); },
  ag_unblock: ({ p_id }) => { S.blocks = S.blocks.filter(k => k.id !== p_id); },
  ag_save_business: ({ p }) => { if (p.phone) p.phone = phone(p.phone); Object.assign(S.biz, p); },
  ag_save_service: ({ p }) => upsert(S.services, p, { active: true }), ag_save_barber: ({ p }) => upsert(S.barbers, p, { active: true, hours: [] }),
  ag_invite: ({ p_barber }) => { S.codes = S.codes.filter(k => k.b !== p_barber); S.codes.push({ b: p_barber, code: rid().slice(0, 12).toUpperCase() }); },
  ag_revoke: () => { }, ag_admin: () => ({ shops: [{ id: 'z', name: S.biz.name, slug: S.biz.slug, active: S.biz.active, created: Date.now() - 40 * 864e5, month: S.appts.length }], codes: S.codes.filter(k => k.shop) }),
  ag_admin_code: ({ p_note }) => { const code = rid().slice(0, 12).toUpperCase(); S.codes.push({ shop: 1, code, note: p_note }); return code; }, ag_admin_active: ({ p_on }) => { S.biz.active = p_on; }
};
// Reseñas, preguntas y gift cards de ejemplo
function extras() {
  S.biz.faq ??= [{ q: '¿Cómo puedo pagar?', a: 'En el local con efectivo, transferencia o tarjeta. También puedes pagar al reservar.' }, { q: '¿Qué pasa si llego tarde?', a: 'Te esperamos 10 minutos. Después, es posible que tengamos que cambiar tu hora.' }]; S.biz.gift_on ??= true; S.biz.gift_amounts ??= [15000, 25000, 40000]; S.biz.gift_months ??= 0; S.gifts ??= [];
  S.reviews ??= [['Antonia R.', 'Esmaltado permanente', 5, 'Me encantó el tono y duró tres semanas perfecto.', '¡Gracias, Antonia! Te esperamos para el próximo.'],['Isidora S.', 'Kapping gel', 5, 'Puntuales y muy prolijas. Reservar por aquí fue rapidísimo.', ''],['Trinidad A.', 'Pedicure spa', 4, 'Quedé feliz con el resultado. El lugar es chico pero acogedor.', ''],['Josefa V.', 'Esmaltado permanente', 5, '', '']].map(([name, service, stars, body, reply], i) => ({ id: 'r' + i, name, service, stars, body, reply, hidden: false, at: new Date(Date.now() - (3 + i * 6) * 864e5).toISOString() }));
}
const rating = () => ({ n: S.reviews.length, avg: Math.round(S.reviews.reduce((n, r) => n + r.stars, 0) / (S.reviews.length || 1) * 10) / 10 }), pub = r => r.hidden ? { ...r, body: '', reply: '' } : r, stars = a => S.reviews.find(r => r.appt === a.id)?.stars || null;
const gj = g => ({ ...g, slug: S.biz.slug, expired: !!g.expires && g.expires < nowIn().d }), gId = id => S.gifts.find(g => g.id === id);
const gNew = (p, x) => { if ((p.p_from || '').trim().length < 2 || (p.p_to || '').trim().length < 2) fail('Escribe quién la regala y para quién es.'); const g = { id: rid(), token: rid().replace(/-/g, ''), code: 'G' + Array.from({ length: 9 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join(''), amount: p.p_amount, balance: p.p_amount, from: p.p_from.trim(), to: p.p_to.trim(), message: (p.p_message || '').trim(), phone: p.p_phone ? phone(p.p_phone) : '', status: 'pending', months: S.biz.gift_months, at: new Date().toISOString(), uses: [], ...x }; S.gifts.unshift(g); return g; };
const gOn = g => { g.status = 'active'; if (g.months) g.expires = addDays(nowIn().d, Math.round(g.months * 30.4)); };
Object.assign(F, {
  ag_review_save: p => { const a = byTok(p.p_token) || fail('No encontramos esa visita.'), old = S.reviews.find(r => r.appt === a.id), c = C(a.customer_id).name.split(' '); if (a.status !== 'done') fail('Podrás dejar tu reseña cuando te hayan atendido.'); const x = { stars: p.p_stars, body: p.p_body.trim() }; old ? Object.assign(old, x) : S.reviews.unshift({ id: rid(), appt: a.id, name: c[0] + (c[1] ? ' ' + c[1][0] + '.' : ''), service: a.service, reply: '', hidden: false, at: new Date().toISOString(), ...x }); },
  ag_reviews_all: () => S.reviews.map(pub), ag_reviews_list: () => S.reviews, ag_review_reply: p => { S.reviews.find(r => r.id === p.p_id).reply = p.p_reply.trim(); }, ag_review_hide: p => { S.reviews.find(r => r.id === p.p_id).hidden = p.p_on; },
  ag_save_faq: p => { S.biz.faq = p.p_faq.map(f => ({ q: f.q.trim(), a: f.a.trim() })); },
  ag_save_gift: p => { if (!p.p_amounts.length || p.p_amounts.length > 6 || p.p_amounts.some(n => n < 1000 || n > 500000)) fail('Escribe de 1 a 6 montos, entre $1.000 y $500.000.'); Object.assign(S.biz, { gift_on: p.p_on, gift_amounts: [...new Set(p.p_amounts)].sort((a, b) => a - b), gift_months: p.p_months }); },
  ag_gift_buy: p => { if (!p.p_consent) fail('Falta aceptar el uso de tus datos.'); return gj(gNew(p)); }, ag_gift: ({ p_token }) => { const g = S.gifts.find(g => g.token === p_token); return g ? { ...gj(g), code: g.status === 'active' ? g.code : null, pay_info: g.status === 'pending' ? S.biz.pay_info || '' : '' } : null; },
  ag_gifts_list: () => S.gifts.map(gj), ag_gift_new: p => { const g = gNew(p, { phone: p.p_phone ? phone(p.p_phone) : '' }); gOn(g); return gj(g); }, ag_gift_paid: ({ p_id }) => gOn(gId(p_id)), ag_gift_void: ({ p_id }) => { gId(p_id).status = 'void'; },
  ag_gift_find: p => { const g = S.gifts.find(g => g.code === String(p.p_code).toUpperCase().replace(/[^A-Z0-9]/g, '')) || fail('No encontramos ese código en este local.'); if (g.status === 'pending') fail('Esta gift card todavía no está pagada.'); if (g.status === 'void') fail('Esta gift card está anulada.'); return gj(g); },
  ag_gift_use: p => { const g = gId(p.p_id); if (p.p_amount > g.balance) fail('Solo le quedan $' + g.balance.toLocaleString('es-CL') + '.'); g.balance -= p.p_amount; g.uses.unshift({ amount: p.p_amount, at: new Date().toISOString(), undone: false }); return gj(g); },
  ag_gift_undo: ({ p_id }) => { const g = gId(p_id), u = g.uses.find(u => !u.undone) || fail('No hay descuentos de las últimas 24 horas para deshacer.'); u.undone = true; g.balance += u.amount; return gj(g); }
});
export async function demo(fn, args) { if (!S) start(); extras(); if (!F[fn]) fail('Esto no está disponible en la demostración.'); const r = F[fn](args); save(); return r === undefined ? null : structuredClone(r); }
export function resetDemo() { [K, 'card-' + SLUG, 'appts-' + SLUG, 'in'].forEach(k => { try { localStorage.removeItem('glow-' + k); } catch { } }); S = null; }
