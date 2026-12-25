// Animaciones al tocar. Se apagan solas si la persona pidió menos movimiento en su celular.
const calma = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const REBOTE = 'cubic-bezier(.3,1.7,.5,1)';
// Gota de color desde el punto que tocaste. Va en una capa aparte porque la pantalla se redibuja al elegir
function gota(b, e) {
  const r = b.getBoundingClientRect(), s = getComputedStyle(b), d = document.createElement('span'), g = document.createElement('i');
  const x = e.detail ? e.clientX - r.left : r.width / 2, y = e.detail ? e.clientY - r.top : r.height / 2, R = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
  const fijo = b.closest('dialog,.tabs,.side,.bar'), sx = fijo ? 0 : scrollX, sy = fijo ? 0 : scrollY; // sigue a la página si se desplaza
  d.className = 'gota'; d.style.cssText = `position:${fijo ? 'fixed' : 'absolute'};left:${r.left + sx}px;top:${r.top + sy}px;width:${r.width}px;height:${r.height}px;border-radius:${s.borderRadius}`;
  g.style.cssText = `left:${x - R}px;top:${y - R}px;width:${2 * R}px;height:${2 * R}px`; d.append(g);
  (b.closest('dialog') || document.body).append(d);
  g.animate([{ transform: 'scale(0)', opacity: .5 }, { transform: 'scale(1)', opacity: 0 }], { duration: 520, easing: 'ease-out', fill: 'forwards' }).onfinish = () => d.remove();
}
document.addEventListener('click', e => {
  const b = e.target.closest?.('button,a.btn,.tabs a,.side a,label.btn'); if (!b || b.disabled || calma()) return;
  gota(b, e);
  if (!b.hasAttribute('aria-pressed')) return;
  const q = '[data-act]' + Object.entries(b.dataset).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join('');
  setTimeout(() => { const n = document.querySelector(q); if (n?.getAttribute('aria-pressed') === 'true') n.animate([{ transform: 'scale(.93)' }, { transform: 'scale(1)' }], { duration: 420, easing: REBOTE }); });
}, true);
// Al abrir o cambiar de sección, el contenido entra y las uñas se pintan de a una
let t; export function entra() { const a = document.getElementById('app'); a.classList.add('entra'); clearTimeout(t); t = setTimeout(() => a.classList.remove('entra'), 1700); }
addEventListener('hashchange', entra); entra();
// Lluvia de pétalos cuando la hora queda reservada
export function fiesta() {
  if (calma()) return; const c = document.createElement('div'); c.className = 'petalos'; document.body.append(c);
  const T = ['#f3bccb', '#a63a6d', '#fbe1e8', '#ffd9c7', '#cdbdf0'], r = (a, b) => a + Math.random() * (b - a);
  const l = Array.from({ length: 36 }, (_, i) => {
    const p = document.createElement('i'), z = r(9, 18); p.style.cssText = `left:${r(0, 100)}%;width:${z}px;height:${z * 1.4}px;background:${T[i % 5]}`; c.append(p);
    return p.animate([{ transform: 'translate(0,-40px) rotate(0)', opacity: 1 }, { opacity: 1, offset: .75 }, { transform: `translate(${r(-90, 90)}px,${innerHeight + 40}px) rotate(${r(-540, 540)}deg)`, opacity: 0 }], { duration: r(1500, 2800), delay: r(0, 450), easing: 'cubic-bezier(.3,.2,.7,1)', fill: 'both' }).finished;
  });
  Promise.allSettled(l).then(() => c.remove());
}
// Brillo perlado: se corre un poco al deslizar, al mover el mouse o al inclinar el celular
let luz = 30, meta = 30, corre = 0; const paso = () => { luz += (meta - luz) * .09; document.documentElement.style.setProperty('--luz', luz.toFixed(2) + '%'); corre = Math.abs(meta - luz) > .1 ? requestAnimationFrame(paso) : 0; };
const va = v => { if (calma()) return; meta = Math.max(0, Math.min(100, v)); corre ||= requestAnimationFrame(paso); };
addEventListener('scroll', () => va(30 + scrollY / 6), { passive: true });
addEventListener('pointermove', e => e.pointerType === 'mouse' && va(e.clientX / innerWidth * 100), { passive: true });
addEventListener('deviceorientation', e => e.gamma != null && va(50 + e.gamma * 1.3));
