export const CFG = window.CFG;
export const DEMO = CFG.demo || new URLSearchParams(location.search).has('demo');
export const NAIL = new URLSearchParams(location.search).get('demo') === 'nailspot'; // salón de presentación
export const EMBED = !!window.claude || !!CFG.embed;      // vista dentro de Claude: sin descargas ni instalación
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = n => '$' + Math.round(n).toLocaleString('es-CL');
export const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
export const unhm = s => { const [h, m] = s.split(':'); return +h * 60 + +m; };
export const durTxt = n => n < 60 ? n + ' min' : Math.floor(n / 60) + ' h' + (n % 60 ? ' ' + n % 60 + ' min' : '');
export const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
const D = d => new Date(d + 'T12:00:00');
export const iso = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
export const addDays = (d, n) => { const x = D(d); x.setDate(x.getDate() + n); return iso(x); };
export const dow = d => D(d).getDay();
export const fday = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => D(d).toLocaleDateString('es-CL', o);
export const cap = s => s[0].toUpperCase() + s.slice(1);
export const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export function nowIn(tz = 'America/Santiago') {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { d: `${p.year}-${p.month}-${p.day}`, m: +p.hour * 60 + +p.minute };
}
export const relDay = (d, today) => d === today ? 'Hoy' : d === addDays(today, 1) ? 'Mañana' : cap(fday(d, { weekday: 'long', day: 'numeric', month: 'short' }));
export const fphone = p => /^569\d{8}$/.test(p || '') ? `+56 9 ${p.slice(3, 7)} ${p.slice(7)}` : p ? '+' + p : '';
export const wa = (p, t) => `https://wa.me/${p || ''}?text=${encodeURIComponent(t)}`;
export const store = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem('glow-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('glow-' + k, JSON.stringify(v)); } catch { } }
};
export const linkIn = t => (String(t || '').match(/https:\/\/[^\s"<>]+/) || [''])[0];
export const baseUrl = slug => (DEMO ? 'https://tu-sitio.cl/' : location.origin + location.pathname) + '?b=' + slug;
export function qr(text) {
  const q = window.qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let p = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) p += `M${x} ${y}h1v1h-1z`;
  return `<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" role="img" aria-label="Código QR" shape-rendering="crispEdges"><path fill="#fff" d="M-2-2h${n + 4}v${n + 4}h-${n + 4}z"/><path fill="#3f1c2d" d="${p}"/></svg>`;
}
let tt;
export function toast(t, bad) { const e = $('#toast'); e.textContent = t; e.className = bad ? 'on bad' : 'on'; clearTimeout(tt); tt = setTimeout(() => e.className = '', 4200); }
// Ejecuta algo asíncrono con el botón ocupado y muestra el error en palabras
export async function run(btn, fn) {
  if (btn?.disabled) return; if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
  try { return await fn(); } catch (e) { toast(e.message || 'Algo falló. Intenta de nuevo.', true); }
  finally { if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); } }
}
export function modal(title, html, acts = {}) {
  const d = $('#dlg');
  d.innerHTML = `<header><h2>${esc(title)}</h2><button class="x" data-act="close" aria-label="Cerrar">${ico.x}</button></header><div class="mbody">${html}</div>`;
  bind(d, { close: () => d.close(), ...acts }); if (!d.open) d.showModal(); d.scrollTop = 0; return d;
}
export const closeModal = () => $('#dlg').close();
export function confirmBox(title, text, label, fn) {
  modal(title, `<p>${esc(text)}</p><div class="row"><button class="btn alt" data-act="close">Volver</button><button class="btn bad" data-act="yes">${esc(label)}</button></div>`,
    { yes: b => run(b, async () => { await fn(); closeModal(); }) });
}
// data-act="nombre" en cualquier botón, formulario o campo
export function bind(root, acts) {
  root.onclick = e => { const b = e.target.closest('[data-act]'); if (b && root.contains(b) && !/^(FORM|SELECT|INPUT)$/.test(b.tagName)) { acts[b.dataset.act]?.(b, e); } };
  root.onsubmit = e => { e.preventDefault(); const f = e.target; acts[f.dataset.act]?.(f.querySelector('[type=submit]'), Object.fromEntries(new FormData(f)), f); };
  root.onchange = e => { const b = e.target.closest('select[data-act],input[data-act]'); if (b) acts[b.dataset.act]?.(b, e); };
  root.oninput = e => { const b = e.target.closest('[data-in]'); if (b) acts[b.dataset.in]?.(b, e); };
}
export async function copy(t) { try { await navigator.clipboard.writeText(t); toast('Copiado.'); } catch { modal('Copia este texto', `<textarea rows="4" readonly>${esc(t)}</textarea>`); } }
export function download(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); }
const I = p => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
export const ico = {
  store: I('<path d="M4 10v10h16V10M3 9.500 5 4h14l2 5.500a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0M10 20v-5h4v5"/>'),
  star: I('<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1.100 5.900L12 16.900l-5.300 2.800 1.100-5.900L3.500 9.700l5.900-.8z"/>'), help: I('<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.600 2.200c-.8.400-1.100.9-1.100 1.800M12 16.800v.1"/>'),
  img: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-4 3 2 4-4 5 5"/></svg>', check: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg>',
  bell: I('<path d="M6 9a6 6 0 0 1 12 0c0 6 2.500 7.500 2.500 7.500h-17S6 15 6 9M10 20.500a2.200 2.200 0 0 0 4 0"/>'),
  user: I('<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.500 3.800-7 8-7s7.200 2.500 8 7"/>'),
  x: I('<path d="M6 6l12 12M18 6 6 18"/>'), scissors: I('<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>'),
  cal: I('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'), card: I('<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/>'),
  people: I('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.500-6s6 2 6.500 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2 .8 3.200 2.600 3.500 5.500"/>'), bars: I('<path d="M4 20V11M10 20V4M16 20v-7M21 20H3"/>'),
  gear: I('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'), clock: I('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  l: I('<path d="M15 5l-7 7 7 7"/>'), r: I('<path d="M9 5l7 7-7 7"/>'), plus: I('<path d="M12 5v14M5 12h14"/>'), scan: I('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>'),
  gift: I('<rect x="3" y="8" width="18" height="13" rx="1"/><path d="M12 8v13M3 12h18M12 8S10 3 7.500 4 8 8 12 8zm0 0s2-5 4.500-4-.5 4-4.500 4z"/>')
};
// Colores de cada salón, eligiendo solo textos que se leen bien sobre ellos
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), lum = h => { const [r, g, b] = rgb(h).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const con = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); }, on = h => con(h, '#f3efe2') >= con(h, '#3f1c2d') ? '#f3efe2' : '#3f1c2d';
// Con estos colores el fondo es de azulejos de cerámica (ver «Cerámica rosada» en app.css)
export const CERAMICA = ['#ead0c9', '#8c4a52'];
// Sin salón se usan los colores de Level Glow: rosa pétalo y frambuesa
export function theme(s) {
  document.documentElement.classList.toggle('bw', !s?.color); document.documentElement.classList.toggle('ceramica', s?.color === CERAMICA[0] && s?.accent === CERAMICA[1]);
  const ok = h => /^#[0-9a-f]{6}$/i.test(h || ''), c = ok(s?.color) ? s.color : '#f9cfdc', a = ok(s?.accent) ? s.accent : '#a63a6d', best = (l, bg, d) => l.find(h => con(h, bg) >= 4.5) || d, L = best([c, a], '#eef0ec', '#12211c'), K = best([a, c], '#13211c', '#e9efe9');
  const claro = on(c) !== '#f3efe2'; // sobre colores oscuros el perlado casi no se nota, para que la letra se lea
  document.documentElement.classList.toggle('oscuro', !claro);
  Object.entries({ card: c, brass: a, pa: claro ? '#ecdcf6' : c, pb: claro ? '#ffe6da' : c, brillo: claro ? '#ffffffd9' : '#ffffff2e', oncard: on(c), onbrass: on(a), namec: con(c, a) >= 3 ? a : on(c), tint: best([c, a], '#f3efe2', '#12211c'), accl: L, onaccl: on(L), accd: K, onaccd: on(K) }).forEach(([k, v]) => document.documentElement.style.setProperty('--' + k, v));
  $('meta[name=theme-color]')?.setAttribute('content', c);
}
// Banner de portada: la foto del local, el de Level o ninguno
export const coverSrc = s => s.cover_v === '-' ? '' : s.cover || (s.cover_v ? `/app/${s.slug}/c-${s.cover_v}.img` : 'img/fachada.webp');
export const pic = (src, cls, alt = '') => /^data:image\/(webp|png|jpeg);base64,/.test(src || '') ? `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}">` : '';
// Achica una imagen en el navegador hasta que quepa en `max` caracteres
export async function shrink(file, size, max, square) {
  const i = new Image(), u = URL.createObjectURL(file); i.src = u; try { await i.decode(); } catch { throw new Error('No pudimos leer esa imagen. Usa un archivo JPG o PNG.'); }
  for (let s = size; s >= 48; s = Math.round(s * .8)) {
    const k = square ? Math.min(i.naturalWidth, i.naturalHeight) : 0, f = Math.min(1, s / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
    c.width = square ? s : Math.max(1, Math.round(i.naturalWidth * f)); c.height = square ? s : Math.max(1, Math.round(i.naturalHeight * f)); const x = c.getContext('2d');
    square ? x.drawImage(i, (i.naturalWidth - k) / 2, (i.naturalHeight - k) / 2, k, k, 0, 0, s, s) : x.drawImage(i, 0, 0, c.width, c.height);
    const o = [c.toDataURL('image/webp', .86), ...(square ? [c.toDataURL('image/jpeg', .82)] : [])].sort((p, q) => p.length - q.length)[0]; if (o.length <= max) { URL.revokeObjectURL(u); return o; }
  }
  throw new Error('Usa una imagen más liviana.');
}
// Ícono cuadrado para la pantalla de inicio: recorta el borde vacío del logo y lo centra dejando aire para las esquinas redondeadas
export async function appIcon(src, color) {
  const i = new Image(); i.src = src; await i.decode();
  const S = 192, k = Math.min(1, 512 / Math.max(i.naturalWidth, i.naturalHeight)), w = Math.max(1, Math.round(i.naturalWidth * k)), h = Math.max(1, Math.round(i.naturalHeight * k));
  const a = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = a.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, at = (p, q) => d.subarray((q * w + p) * 4, (q * w + p) * 4 + 4), far = (m, n) => Math.max(...[0, 1, 2, 3].map(j => Math.abs(m[j] - n[j])));
  const C = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)], clear = C.some(c => c[3] < 128), flat = clear || C.every(c => far(c, C[0]) < 24);
  const o = Object.assign(document.createElement('canvas'), { width: S, height: S }), y = o.getContext('2d'); y.imageSmoothingQuality = 'high';
  y.fillStyle = clear || !flat ? color : `rgb(${C[0][0]},${C[0][1]},${C[0][2]})`; y.fillRect(0, 0, S, S);
  if (!flat) { const f = S / Math.min(w, h); y.drawImage(a, (S - w * f) / 2, (S - h * f) / 2, w * f, h * f); return o.toDataURL('image/png'); } // una foto llena todo el ícono
  let l = w, t = h, r = -1, b = -1;
  for (let q = 0; q < h; q++) for (let p = 0; p < w; p++) { const c = at(p, q); if (clear ? c[3] > 24 : far(c, C[0]) > 24) { if (p < l) l = p; if (p > r) r = p; if (q < t) t = q; if (q > b) b = q; } }
  if (r < 0) { l = t = 0; r = w - 1; b = h - 1; }
  const W = r - l + 1, H = b - t + 1, f = Math.min(S * .76 / Math.max(W, H), S * .9 / Math.hypot(W, H));
  y.drawImage(a, l, t, W, H, (S - W * f) / 2, (S - H * f) / 2, W * f, H * f); return o.toDataURL('image/png');
}
// Sin logo, el ícono lleva las iniciales del local con sus colores
export async function inicialesIcon(name, c, a) {
  c ||= '#f9cfdc'; a ||= '#a63a6d'; const w = name.split(/[\s&.,·-]+/).filter(x => x && !/^(by|de|del|la|las|el|los|y|and|the)$/i.test(x)), t = (w.length ? w : [name]).slice(0, 2).map(x => [...x][0]).join('').toUpperCase();
  const f = z => `400 ${z}px Italiana`; await document.fonts.load(f(80), t).catch(() => { });
  const S = 192, o = Object.assign(document.createElement('canvas'), { width: S, height: S }), y = o.getContext('2d'); y.fillStyle = c; y.fillRect(0, 0, S, S); y.fillStyle = con(c, a) >= 3 ? a : on(c); y.textAlign = 'center';
  let z = 112; y.font = f(z); const m = y.measureText(t).width; if (m > 124) y.font = f(z *= 124 / m); const q = y.measureText(t); y.fillText(t, S / 2 + (q.actualBoundingBoxLeft - q.actualBoundingBoxRight) / 2, S / 2 + (q.actualBoundingBoxAscent - q.actualBoundingBoxDescent) / 2); return o.toDataURL('image/png');
}
// La tarjeta wallet de fidelización: la misma en el celular de la clienta y en el panel
export function walletCard(c, shop) {
  const need = shop.stamps_need, n = Math.min(c.stamps, need), full = c.stamps >= need;
  return `<div class="card">
  <div class="chead"><div class="nm">${pic(shop.logo, 'logo')}<div><div class="big">${esc(shop.name)}</div><small>Tarjeta de fidelización</small></div></div><div class="cnt"><div class="big">${n}/${need}</div><small>sellos</small></div></div>
  <div class="stamps" style="--c:${need % 5 === 0 ? 5 : need % 4 === 0 ? 4 : need < 5 ? need : 6}">${Array.from({ length: need }, (_, i) => i < n ? `<div class="st on" style="--i:${i}"></div>` : `<div class="st${i === need - 1 ? ' gift' : ''}">${i === need - 1 ? ico.gift : ''}</div>`).join('')}</div>
  <div class="cfoot"><div><div class="who">${esc(c.name)}</div><div class="id">${esc(c.code)}</div><small>Premio: ${esc(shop.reward)}</small></div><button class="qrb" data-act="bigqr" data-q="${esc(c.token)}" aria-label="Agrandar código QR">${qr(c.token)}</button></div>
  ${full ? `<div class="reward">¡Tarjeta completa! Tienes ${esc(shop.reward.toLowerCase())} para canjear.</div>` : ''}</div>`;
}
// Uñas perladas: adornan la cabecera
export const fan = `<div class="fan" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<i style="--i:${i}"></i>`).join('')}</div>`;
// Tonos de esmalte para elegir al reservar
export const TONOS = [['Leche rosada', '#f7dfe3'], ['Ballet', '#f3bccb'], ['Rosa chicle', '#f48fb5'], ['Frambuesa', '#c2255f'], ['Cereza', '#a3122f'], ['Vino', '#5c1430'], ['Nude', '#dcae95'], ['Caramelo', '#b57450'], ['Lavanda', '#c8b5ea'], ['Cielo', '#aecbec'], ['Menta', '#b5dccb'], ['Mantequilla', '#f6e3a1'], ['Negro', '#241a20'], ['Perla', 'perla']];
// Agrupa los servicios por su nombre, sin pedirle nada extra al salón
const TIPOS = [['Pestañas', /pesta|lash/i], ['Cejas', /ceja|brow/i], ['Uñas', /uñ|manicur|pedicur|esmalt|kapping|acr[ií]l|soft ?gel|polygel|nail/i], ['Cabello', /corte|cabello|pelo|brushing|peinado|tint|color|balayage|mecha|visos|alisado|keratina|botox capilar|hidrataci|ondas/i], ['Maquillaje', /maquilla/i], ['Rostro y cuerpo', /facial|limpieza|depila|masaj|cera|spa/i]];
export const tipo = s => (TIPOS.find(([, r]) => r.test(s.name)) || ['Otros'])[0];
export const bigQr = b => modal('Muestra este código en caja', `<div class="bigqr">${qr(b.dataset.q)}</div>`);

// Un combo como "Corte + barba" ya trae "Corte": dos servicios se repiten si comparten alguna de sus partes
const partes = n => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s*(?:\+|&|,|\by\b)\s*/).map(x => x.trim()).filter(Boolean);
export const repite = (a, b) => { const p = partes(a.name), q = partes(b.name); return (p.length > 1 || q.length > 1) && p.some(x => q.includes(x)); };
// El combo más conveniente que reemplaza a servicios elegidos por separado, si cuesta menos que ellos
export function combo(all, ids) {
  const l = ids.map(i => all.find(s => s.id === i)).filter(Boolean);
  return all.filter(c => c.active !== false && !ids.includes(c.id) && partes(c.name).length > 1).map(c => {
    const q = partes(c.name), usa = l.filter(s => partes(s.name).every(x => q.includes(x)));
    return { c, usa, ahorro: usa.reduce((n, s) => n + s.price, 0) - c.price, ok: usa.length > 1 && q.every(x => usa.some(s => partes(s.name).includes(x))) };
  }).filter(x => x.ok && x.ahorro > 0).sort((a, b) => b.ahorro - a.ahorro)[0];
}
