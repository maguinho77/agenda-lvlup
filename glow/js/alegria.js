// Alegría al crear la página: los botones de la guía saltan y sueltan papelitos con los colores del negocio.
// Va en una capa aparte porque la pantalla se redibuja al pasar de paso
const calma = () => matchMedia('(prefers-reduced-motion:reduce)').matches, r = (a, b) => a + Math.random() * (b - a);
const TONOS = ['--brass', '--acc', '--card', '--brass', '--bone'];
// b es el botón que se tocó; n, cuántos papelitos. Sin botón salen desde abajo, al centro
export function arriba(b, n = 26) {
  if (calma()) return; const o = b?.getBoundingClientRect(), x = o ? o.left + o.width / 2 : innerWidth / 2, y = o ? o.top + o.height / 2 : innerHeight * .8;
  const c = document.createElement('div'); c.className = 'papelitos'; c.setAttribute('aria-hidden', 'true'); document.body.append(c); const l = [];
  if (b?.classList.contains('up')) { // el "¡UP!" sale volando hacia arriba
    const g = document.createElement('b'); g.textContent = b.textContent; g.style.cssText = `left:${x}px;top:${y}px`; c.append(g);
    l.push(g.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(-50%,-190%) scale(1.7) rotate(-6deg)', opacity: 1, offset: .55 }, { transform: 'translate(-50%,-300%) scale(1.8) rotate(-6deg)', opacity: 0 }], { duration: 950, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' }).finished);
  }
  const alto = Math.min(innerHeight * .5, 90 + n * 5);
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i'), z = r(7, 13), dx = r(-1, 1) * Math.min(innerWidth * .45, 60 + n * 4), dy = -r(.45, 1) * alto, giro = r(-540, 540);
    p.style.cssText = `left:${x}px;top:${y}px;width:${z}px;height:${z * 1.5}px;background:var(${TONOS[i % TONOS.length]})`; c.append(p);
    l.push(p.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1, easing: 'cubic-bezier(.1,.7,.4,1)' }, { transform: `translate(${dx * .7}px,${dy}px) rotate(${giro * .5}deg)`, opacity: 1, offset: .42, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: `translate(${dx}px,${dy + alto * 1.1}px) rotate(${giro}deg)`, opacity: 0 }], { duration: r(1000, 1700), fill: 'both' }).finished);
  }
  Promise.allSettled(l).then(() => c.remove());
}
// Cada dato que completas hace saltar el botón: ya hay algo que guardar
document.addEventListener('change', () => {
  const b = document.querySelector('.up'); if (b && !calma()) b.animate([{ transform: 'none' }, { transform: 'scale(1.08,.88)', offset: .25 }, { transform: 'translateY(-10px) scale(.96,1.08)', offset: .55 }, { transform: 'none' }], { duration: 480, easing: 'ease-out' });
});
