import { CFG, DEMO, store } from './util.js';
import { demo } from './demo.js';
// La base es la misma de las barberías: aquí sus mensajes se dicen con palabras de salón
const VOZ = [[/de la barbería/g, 'del salón'], [/a la barbería/g, 'al salón'], [/la barbería/g, 'el salón'], [/La barbería/g, 'El salón'], [/([Ee])sta barbería/g, '$1ste salón'], [/([Ee])sa barbería/g, '$1se salón'], [/barbería/g, 'salón'], [/a ese barbero/g, 'a esa especialista'], [/ese barbero/g, 'esa especialista'], [/un barbero/g, 'una especialista'], [/barbero/g, 'especialista']];
const voz = t => VOZ.reduce((s, [a, b]) => s.replace(a, b), t);
let ses = store.get('ses');
const setSes = s => { ses = s; store.set('ses', s); };
async function call(path, body, token, method = 'POST') {
  let r; try { r = await fetch(CFG.url + path, { method, headers: { apikey: CFG.key, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) }); }
  catch { throw new Error('Sin conexión. Revisa tu internet e intenta de nuevo.'); }
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { }
  if (!r.ok) { const m = j?.message || j?.msg || j?.error_description || j?.error || 'El servidor no respondió. Intenta de nuevo.'; const e = new Error(/Invalid login/i.test(m) ? 'Correo o contraseña incorrectos.' : /different from the old/i.test(m) ? 'Elige una contraseña distinta a la actual.' : voz(m)); e.status = r.status; throw e; }
  return j;
}
const keep = j => setSes({ at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in - 60) * 1000, email: j.user?.email });
let refreshing;
async function token() {
  if (!ses) return null;
  if (Date.now() > ses.exp) {
    refreshing ??= call('/auth/v1/token?grant_type=refresh_token', { refresh_token: ses.rt }).then(keep).finally(() => refreshing = null);
    try { await refreshing; } catch (e) { if (e.status) { setSes(null); throw new Error('Tu sesión terminó. Entra de nuevo.'); } throw e; }
  }
  return ses.at;
}
// Funciones públicas: no necesitan sesión
const PUB = /^ag_(shop|days|slots|book|join|my|appt|cancel|move|confirm|wait|lead|profile|profile_create|profile_save|push_key|push_client|push_off)$/;
export const api = async (fn, args = {}) => DEMO ? demo(fn, args) : call('/rest/v1/rpc/' + fn, args, PUB.test(fn) ? null : await token());
// Pagos en línea: la función del servidor habla con Mercado Pago y Flow
export async function pay(body, withUser) {
  if (DEMO) return demo('ag_demo_pay', body);
  return call('/functions/v1/ag-pay', body, withUser ? await token() : null);
}
export const auth = {
  in: () => DEMO ? store.get('in') : !!ses, email: () => DEMO ? 'demo' : ses?.email,
  async login(email, password) { if (DEMO) return store.set('in', true); keep(await call('/auth/v1/token?grant_type=password', { email, password })); },
  async signup(code, email, password) { if (DEMO) throw new Error('En la demostración no se crean cuentas.'); await call('/functions/v1/ag-signup', { code, email, password }); await this.login(email, password); },
  async password(p) { if (DEMO) return; await call('/auth/v1/user', { password: p }, await token(), 'PUT'); },
  async logout() { if (DEMO) return store.set('in', false); const t = ses?.at; setSes(null); try { await call('/auth/v1/logout?scope=local', {}, t); } catch { } }
};
