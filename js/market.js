// Level Market: los locales que eligieron aparecer, con filtros que quedan en la dirección para compartir
const $ = q => document.querySelector(q), C = window.CFG, f = $('#f'), l = $('#l'), n = $('#n'), c = $('#c'), q = $('#q');
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
const sin = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(), clp = v => '$' + Number(v).toLocaleString('es-CL'), hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const u = new URLSearchParams(location.search), DEMO = u.has('demo') || C.demo; let L = [];
const EJ = [['el-filo', 'Barbería El Filo', 'barberia', 'Providencia', '#0f3d33', '#d4ad3b', 4.8, 4, 5000, ['Corte', 'Corte + barba', 'Barba', 'Perfilado']], ['nailspot', 'NailSpot', 'belleza', 'Valparaíso', '#7d3f47', '#f3e7e1', 4.8, 4, 6000, ['Esmaltado permanente', 'Kapping gel', 'Uñas soft gel']]]
  .map(([slug, name, rubro, comuna, color, accent, rating, n, desde, services]) => ({ slug, name, rubro, comuna, color, accent, rating, n, desde, services, icon_v: '', cover_v: '', ir: rubro === 'belleza' ? 'glow/?demo=nailspot' : './?demo' }));
const ini = s => s.split(/\s+/).filter(Boolean).slice(0, 2).map(w => [...w][0]).join('').toUpperCase();
function tarjeta(s) {
  const g = s.rubro === 'belleza', b = (g ? 'glow/' : '') + 'app/' + encodeURIComponent(s.slug), foto = s.cover_v === '-' ? '' : s.cover_v ? `${b}/c-${encodeURIComponent(s.cover_v)}.img` : (g ? 'glow/' : '') + 'img/fachada.webp';
  return `<li><a href="${s.ir || (g ? 'glow/' : './') + '?b=' + encodeURIComponent(s.slug)}" style="--c:${hex(s.color, '#101113')};--a:${hex(s.accent, '#ffffff')}"><div class="fo">${foto ? `<img src="${foto}" alt="" loading="lazy">` : ''}<span class="lo" aria-hidden="true">${esc(ini(s.name))}${s.icon_v ? `<img src="${b}/${encodeURIComponent(s.icon_v)}.png" alt="" loading="lazy">` : ''}</span></div>
  <div class="t"><h2>${esc(s.name)}</h2>${s.n ? `<b aria-label="${String(s.rating).replace('.', ',')} de 5 estrellas, ${s.n} reseñas">★ ${String(s.rating).replace('.', ',')} (${s.n})</b>` : ''}</div><p>${g ? 'Salón de belleza' : 'Barbería'}${s.comuna ? ', ' + esc(s.comuna) : ''}</p><p class="sv">${esc((s.services || []).slice(0, 4).join(', '))}</p><div class="ir"><span>${s.desde ? 'Desde ' + clp(s.desde) : ''}</span><i>Reservar</i></div></a></li>`;
}
function pinta() {
  const r = f.r.value, w = sin(q.value).split(/\s+/).filter(Boolean), v = L.filter(s => (!r || s.rubro === r) && (!c.value || sin(s.comuna) === c.value) && w.every(p => sin([s.name, s.comuna, s.about, ...(s.services || [])].join(' ')).includes(p)));
  n.textContent = !L.length ? '' : v.length === 1 ? '1 local' : `${v.length} locales`;
  l.innerHTML = v.map(tarjeta).join('') || (L.length ? '<li class="va"><h2>No encontramos locales así</h2><p>Prueba con otra comuna o con otro servicio.</p><button class="bt" type="button" id="x">Ver todos</button></li>' : '<li class="va"><h2>Los primeros locales llegan pronto</h2><p>Estamos sumando barberías y salones. Si tienes uno, puede ser el primero.</p><a class="bt" href="level#pedir">Sumar mi local</a></li>');
  l.querySelectorAll('.lo img').forEach(i => i.onerror = () => i.remove()); l.querySelectorAll('.fo>img').forEach(i => i.onerror = () => i.remove());
  const x = new URLSearchParams(); if (DEMO && u.has('demo')) x.set('demo', ''); if (r) x.set('tipo', r); if (c.value) x.set('comuna', c.value); if (q.value.trim()) x.set('q', q.value.trim()); history.replaceState(null, '', location.pathname + (x.size ? '?' + x : '') + location.hash);
}
async function carga() {
  n.textContent = 'Buscando locales…'; l.innerHTML = '';
  try {
    if (DEMO) L = EJ; else { const r = await fetch(C.url + '/rest/v1/rpc/ag_market', { method: 'POST', headers: { apikey: C.key, 'Content-Type': 'application/json' }, body: '{}' }); if (!r.ok) throw 0; L = await r.json(); }
  } catch { n.textContent = ''; l.innerHTML = '<li class="va"><h2>No pudimos cargar los locales</h2><p>Revisa tu internet e intenta de nuevo.</p><button class="bt" type="button" id="y">Reintentar</button></li>'; return; }
  const m = new Map(); for (const s of L) if (s.comuna && !m.has(sin(s.comuna))) m.set(sin(s.comuna), s.comuna);
  c.length = 1; [...m].sort((a, b) => a[1].localeCompare(b[1], 'es')).forEach(([k, t]) => c.add(new Option(t, k)));
  if (u.get('comuna')) c.value = sin(u.get('comuna')); if (!c.value) c.value = ''; q.value = u.get('q') || ''; if (/^(barberia|belleza)$/.test(u.get('tipo') || '')) f.r.value = u.get('tipo');
  pinta();
}
f.addEventListener('input', pinta); f.addEventListener('submit', e => { e.preventDefault(); q.blur(); });
l.addEventListener('click', e => { if (e.target.id === 'x') { f.reset(); pinta(); } if (e.target.id === 'y') carga(); });
carga();
