// Notificaciones en el celular, aunque la app esté cerrada
import { DEMO, EMBED, store, esc, modal } from './util.js';
import { api } from './api.js';
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const home = () => matchMedia('(display-mode:standalone)').matches || navigator.standalone;
const able = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const late = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('Las notificaciones no respondieron. Recarga la página e intenta de nuevo.')), ms))]);
const same = (a, b) => a && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i]);
async function device() {
  const key = await api('ag_push_key'); if (!key) throw new Error('Las notificaciones todavía no están listas. Intenta más tarde.');
  const k = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), reg = await late(navigator.serviceWorker.ready, 8000);
  let s = await reg.pushManager.getSubscription(); if (s && !same(s.options.applicationServerKey, k)) { await s.unsubscribe(); s = null; }
  s ??= await late(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }), 15000);
  const j = s.toJSON(); return { p_endpoint: s.endpoint, p_p256dh: j.keys.p256dh.replace(/=+$/, ''), p_auth: j.keys.auth.replace(/=+$/, '') };
}
// Devuelve false si antes hay que guardar la app en el inicio (iPhone) o el navegador no sirve
export function canPush(iphoneSteps) {
  if (DEMO || EMBED) { modal('Notificaciones', '<p>Esta es una demostración, así que no enviamos notificaciones de verdad. En tu barbería llegan al celular aunque la app esté cerrada.</p>'); return false; }
  if (IOS && !home()) { modal('Primero guarda la app en tu inicio', `<p>En iPhone, las notificaciones solo funcionan desde el ícono de la app.</p><ol style="padding-left:20px;line-height:1.7">${iphoneSteps.map(x => `<li>${esc(x)}</li>`).join('')}</ol><p class="mut"><small>Hazlo desde Safari, con iOS 16.4 o más nuevo.</small></p>`); return false; }
  if (!able()) { modal('Notificaciones', '<p>Este navegador no permite notificaciones. Abre la página en Chrome, o en Safari si usas iPhone.</p>'); return false; }
  return true;
}
export async function turnOn(kind, args) {
  if (await Notification.requestPermission() !== 'granted') throw new Error('Las notificaciones están bloqueadas para esta página. Actívalas en los ajustes de tu navegador o del celular.');
  await api(kind === 'staff' ? 'ag_push_staff' : 'ag_push_client', { ...args, ...await device() });
}
export async function turnOff(slug) {
  const s = able() && await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription(); if (s) await api('ag_push_off', { p_endpoint: s.endpoint, p_slug: slug || null });
}
// Los celulares renuevan su dirección de avisos de vez en cuando: se vuelve a registrar una vez por visita
const seen = new Set();
export async function renew(kind, id, flag, args) {
  if (DEMO || seen.has(kind + id) || !store.get(flag) || !able()) return; seen.add(kind + id);
  if (Notification.permission !== 'granted') return store.set(flag, null);
  try { await api(kind === 'staff' ? 'ag_push_staff' : 'ag_push_client', { ...args, ...await device() }); } catch { }
}
