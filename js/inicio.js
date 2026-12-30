// Guardar en la pantalla de inicio con el nombre y el ícono del local, en su página y en su panel
import { DEMO, EMBED, $, esc, modal, closeModal } from './util.js';
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
let evt; addEventListener('beforeinstallprompt', e => { e.preventDefault(); evt = e; });
const icono = s => s?.icon || (DEMO && s ? `img/demo/${s.slug}.png` : s?.icon_v ? `app/${s.slug}/${s.icon_v}.png` : 'img/icon-180.png');
// Sin local (acceso y administrador general) quedan el nombre y el logo de Level Cutz
export function homeApp(s, enPanel) {
  if (EMBED) return;
  $('meta[name=apple-mobile-web-app-title]').content = s?.name || 'Level Cutz'; $('link[rel=apple-touch-icon]').href = icono(s);
  // iPhone abre la página actual desde el ícono; el resto, la dirección del manifiesto
  const q = [enPanel && 'panel', ios && 'ios', s?.icon_v && 'v=' + s.icon_v].filter(Boolean).join('&'), l = $('link[rel=manifest]') || Object.assign(document.createElement('link'), { rel: 'manifest' });
  const h = !s ? ios ? 'manifest-ios.json' : 'manifest.json' : DEMO ? `img/demo/${s.slug}.json` : `app/${s.slug}.webmanifest${q && '?' + q}`;
  if (l.getAttribute('href') !== h) { evt = null; l.setAttribute('href', h); document.head.append(l); }
}
export const instalada = () => EMBED || matchMedia('(display-mode:standalone)').matches || navigator.standalone;
export function instalar(s) {
  const pasos = ios ? ['En Safari, toca el botón Compartir.', 'Elige “Agregar a inicio”.', 'Toca “Agregar”.'] : ['Abre el menú del navegador (⋮).', 'Elige “Agregar a la pantalla principal” o “Instalar app”.', 'Confirma.'];
  modal('Guardar en inicio', `<div class="inicio"><img src="${icono(s)}" alt="" width="76" height="76"><b>${esc(s.name)}</b></div>${evt ? '<button class="btn wide" data-act="ok">Guardar en inicio</button>' : `<ol class="ipasos">${pasos.map(x => `<li>${x}</li>`).join('')}</ol><p class="mut">Si abriste el link desde Instagram, ábrelo primero en ${ios ? 'Safari' : 'Chrome'}.</p>`}${ios ? '' : '<p class="mut" style="margin-top:12px">Después, mantén apretado el ícono para ver los accesos rápidos.</p>'}`, { ok: () => { const e = evt; evt = null; closeModal(); e?.prompt(); } });
}
