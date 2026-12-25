// Movimiento de la interfaz: siempre responde a algo que la persona tocó, nunca se mueve solo.
// La excepción es la guía de inicio, que celebra: ver alegria.js
// La firma son las franjas del poste de barbero, que giran un instante con cada elección.
const quiet = matchMedia('(prefers-reduced-motion:reduce)'), app = document.querySelector('#app');
const go = (e, k, o) => { if (e && !quiet.matches) return e.animate(k, { easing: 'cubic-bezier(.2,.9,.25,1)', ...o }); };
const SPRING = 'cubic-bezier(.3,1.7,.5,1)', $ = (s, r = app) => r.querySelector(s), $$ = (s, r = app) => [...r.querySelectorAll(s)];
const rise = (e, i = 0, y = 14) => go(e, [{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, delay: i, fill: 'backwards' });
const spin = () => $$('.pole').forEach(p => { const w = parseFloat(getComputedStyle(p).backgroundSize) || 51.27; go(p, [{ backgroundPositionX: '0px' }, { backgroundPositionX: `${w * 2}px` }], { duration: 750 }); });
function hit(e) {
  go(e, [{ transform: 'scale(.97)' }, { transform: 'scale(1.025)', offset: .45 }, { transform: 'none' }], { duration: 340 });
  if (quiet.matches) return; const s = document.createElement('span'); s.className = 'franja'; s.setAttribute('aria-hidden', 'true'); e.classList.add('toque'); e.append(s);
  const a = go(s, [{ transform: 'translateX(-110%)' }, { transform: 'translateX(110%)' }], { duration: 620, easing: 'cubic-bezier(.4,0,.3,1)' }), end = () => { s.remove(); e.classList.remove('toque'); }; a.onfinish = a.oncancel = end;
}
// La opción se vuelve a dibujar al elegirla: se reconoce por sus datos
const key = b => JSON.stringify({ ...b.dataset });
let last = '', hours = '', clock = '', turn = null, pill = null, day = null;
if (app) {
  app.addEventListener('click', ev => {
    const b = ev.target.closest('[data-act]'); if (!b || b.disabled) return;
    const act = last = b.dataset.act, k = key(b), pick = b.hasAttribute('aria-pressed'), had = !!$('#s2'), four = $('#s4') && !$('#s4').hidden;
    if (act === 'dd' || act === 'td') day = { from: $('.grid'), d: Math.sign(+b.dataset.n || 0) };
    requestAnimationFrame(() => {
      if (pick) { const n = $$(`[data-act="${act}"][aria-pressed=true]`).find(x => key(x) === k); if (n) { hit(n); spin(); } }
      if (act === 'svc' && !had) [$('#s2'), $('#s3')].forEach((s, i) => rise(s, 60 + i * 80, 22));
      if (!four && $('#s4') && !$('#s4').hidden) rise($('#s4'), 60, 22);
      if (act === 'tab') { const t = $('.tb'); for (let s = t?.nextElementSibling, i = 0; s; s = s.nextElementSibling) rise(s, i++ * 50, 12); }
    });
  }, true);
  // Cambio de sección: el contenido entra desde el lado de la pestaña y la marca viaja hasta ella
  const place = () => { const l = $$('.tabs a,.side nav a'), i = l.findIndex(a => a.hasAttribute('aria-current')); return i < 0 ? null : { i, r: l[i].getBoundingClientRect(), a: l[i], n: l.length }; };
  addEventListener('hashchange', () => { pill = place(); turn = { from: pill?.i ?? -1, n: pill?.n }; }, true);
  function nav() {
    const p = place(); if (!p || !pill || p.n !== pill.n || p.i === pill.i || quiet.matches) return;
    const box = p.a.parentElement, o = box.getBoundingClientRect(), g = document.createElement('i'), was = pill.r; pill = null; g.className = 'marca'; box.append(g); p.a.classList.add('viaja');
    const at = r => ({ transform: `translate(${r.left - o.left}px,${r.top - o.top}px)`, width: r.width + 'px', height: r.height + 'px' });
    const a = go(g, [at(was), at(p.r)], { duration: 320, fill: 'both' }), end = () => { g.remove(); p.a.classList.remove('viaja'); }; a.onfinish = a.oncancel = end;
    go(p.a.querySelector('svg,img,.face'), [{ transform: 'none' }, { transform: 'translateY(-5px) rotate(-8deg)', offset: .4 }, { transform: 'none' }], { duration: 420, delay: 120 }); spin();
  }
  new MutationObserver(() => {
    if (pill) nav();
    const v = $('#v'), first = v?.firstElementChild;
    if (turn && first && !(v.children.length === 1 && first.matches('p.mut'))) {
      const p = place(), d = !p || turn.from < 0 || p.i === turn.from ? 0 : p.i > turn.from ? 1 : -1; turn = null;
      [...v.children].filter(e => !e.matches('.bar')).forEach((e, i) => go(e, [{ opacity: 0, transform: d ? `translateX(${d * 26}px)` : 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: Math.min(i, 5) * 40, fill: 'backwards' }));
      $$('.card .st.on').forEach((s, i) => go(s, [{ opacity: 0, transform: 'scale(1.7) rotate(-18deg)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 140 + i * 55, easing: SPRING, fill: 'backwards' }));
    }
    const gr = day && $('.grid'); if (gr && gr !== day.from) { go(gr, [{ opacity: 0, transform: day.d ? `translateX(${day.d * 26}px)` : 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 300 }); day = null; }
    const l = $$('#hrs .hr'), t = l.map(x => x.textContent).join(); if (t && t !== hours) l.forEach((h, i) => rise(h, Math.min(i, 18) * 16, 10)); if (t || !$('#hrs')) hours = t;
    const c = $('#tk .t'), m = c?.textContent || ''; if (m && m !== clock) { if (clock && last === 'hr') [c, $('#bar .big')].forEach(e => go(e, [{ opacity: 0, transform: 'translateY(45%)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: SPRING })); clock = m; }
  }).observe(app, { childList: true, subtree: true });
}
document.addEventListener('touchstart', () => { }, { passive: true }); // iPhone solo muestra el estado "apretado" si alguien escucha el toque
