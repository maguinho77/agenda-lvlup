import { CFG, DEMO, store } from './util.js';
import { demo } from './demo.js';
// La base es la misma de las barberías: aquí sus mensajes se dicen con palabras de salón
const VOZ = [[/de la barbería/g, 'del salón'], [/a la barbería/g, 'al salón'], [/la barbería/g, 'el salón'], [/La barbería/g, 'El salón'], [/([Ee])sta barbería/g, '$1ste salón'], [/([Ee])sa barbería/g, '$1se salón'], [/barbería/g, 'salón'], [/a ese barbero/g, 'a esa especialista'], [/ese barbero/g, 'esa especialista'], [/un barbero/g, 'una especialista'], [/barbero/g, 'especialista']];
const voz = t => VOZ.reduce((s, [a, b]) => s.replace(a, b), t);
let ses = store.get('ses');
const setSes = s => { ses = s; store.set('ses', s); };
// Errores de la cuenta que Supabase entrega en inglés
const VENCIDO = 'Ese link venció o ya se usó. Pide uno nuevo.';
const DICHO = { same_password: 'Elige una contraseña distinta a la actual.', weak_password: 'Esa contraseña es muy fácil de adivinar. Prueba con una más larga, con letras y números.', over_email_send_rate_limit: 'Ya se pidieron varios correos. Espera unos minutos e intenta de nuevo.', over_request_rate_limit: 'Hubo demasiados intentos. Espera unos minutos e intenta de nuevo.', email_address_not_authorized: 'Por ahora no podemos enviar el correo. Avisa a quien administra la plataforma.', email_address_invalid: 'Revisa el correo: no parece válido.' };
async function call(path, body, token, method = 'POST') {
  let r; try { r = await fetch(CFG.url + path, { method, headers: { apikey: CFG.key, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) }); }
  catch { throw new Error('Sin conexión. Revisa tu internet e intenta de nuevo.'); }
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { }
  if (!r.ok) { const m = j?.message || j?.msg || j?.error_description || j?.error || 'El servidor no respondió. Intenta de nuevo.'; const e = new Error(DICHO[j?.error_code] || (/Error sending/i.test(m) ? DICHO.email_address_not_authorized : '') || (/Invalid login/i.test(m) ? 'Correo o contraseña incorrectos.' : /different from the old/i.test(m) ? 'Elige una contraseña distinta a la actual.' : voz(m))); e.status = r.status; e.code = j?.error_code; throw e; }
  return j;
}
const keep = j => setSes({ at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in - 60) * 1000, email: j.user?.email });
// El link del correo trae una sesión que solo sirve para definir la contraseña. Queda en esta pestaña hasta usarla
const rec = { get() { try { return JSON.parse(sessionStorage.getItem('glow-clave')); } catch { return null; } }, set(v) { try { v ? sessionStorage.setItem('glow-clave', JSON.stringify(v)) : sessionStorage.removeItem('glow-clave'); } catch { } } };
const caduca = e => { if (e.status === 401 || e.status === 403) { rec.set(null); e = new Error(VENCIDO); e.vencido = true; } return e; };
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
const PUB = /^ag_(shop|days|slots|book|join|my|appt|cancel|move|confirm|wait|lead|profile|profile_create|profile_save|push_key|push_client|push_off|review_save|reviews_all|gift_buy|gift)$/;
export const api = async (fn, args = {}) => DEMO ? demo(fn, args) : call('/rest/v1/rpc/' + fn, args, PUB.test(fn) ? null : await token());
// Pagos en línea: la función del servidor habla con Mercado Pago y Flow
export async function pay(body, withUser) {
  if (DEMO) return demo('ag_demo_pay', body);
  return call('/functions/v1/ag-pay', body, withUser ? await token() : null);
}
// Venta automática de la app: solo la usa quien administra la plataforma
export const venta = async body => call('/functions/v1/ag-sale', body, await token());
export const auth = {
  in: () => DEMO ? store.get('in') : !!ses, email: () => DEMO ? 'demo' : ses?.email,
  async login(email, password) { if (DEMO) return store.set('in', true); keep(await call('/auth/v1/token?grant_type=password', { email, password })); },
  async signup(code, email, password) { if (DEMO) throw new Error('En la demostración no se crean cuentas.'); await call('/functions/v1/ag-signup', { code, email, password }); await this.login(email, password); },
  async password(p) { if (DEMO) return; await call('/auth/v1/user', { password: p }, await token(), 'PUT'); },
  async forgot(email) { await call('/auth/v1/recover?redirect_to=' + encodeURIComponent(location.origin + location.pathname.replace(/index\.html$/, '')), { email }); },
  // Reconoce el regreso desde el correo, saca las claves de la dirección y devuelve la sección que corresponde
  link(h) {
    if (DEMO) return h;
    // Link que envía el equipo de Level App por WhatsApp: trae un código de un solo uso, que se cambia por la sesión al abrirlo
    const w = /^clave=([\w-]{20,})$/.exec(h); if (w) { rec.set({ th: w[1] }); this.aviso = ''; history.replaceState(null, '', '#clave-nueva'); return 'clave-nueva'; }
    if (!/(^|&)(access_token|error_code)=/.test(h)) return h;
    const q = Object.fromEntries(new URLSearchParams(h)), ok = q.type === 'recovery' && q.access_token, to = ok ? 'clave-nueva' : 'clave';
    rec.set(ok ? { access_token: q.access_token, refresh_token: q.refresh_token, expires_in: q.expires_in } : null); this.aviso = ok ? '' : VENCIDO;
    history.replaceState(null, '', '#' + to); return to;
  },
  // Correo de la cuenta del link, o null si no hay un link vigente
  async recovering() {
    let r = rec.get(); if (!r) return null;
    if (r.th) { try { const j = await call('/auth/v1/verify', { type: 'recovery', token_hash: r.th }); rec.set(r = { access_token: j.access_token, refresh_token: j.refresh_token, expires_in: j.expires_in }); } catch (e) { if (e.status) e.status = 403; throw caduca(e); } }
    try { return (await call('/auth/v1/user', undefined, r.access_token, 'GET')).email; } catch (e) { throw caduca(e); }
  },
  async reset(p) { const r = rec.get(); if (!r) throw caduca({ status: 401 }); let user; try { user = await call('/auth/v1/user', { password: p }, r.access_token, 'PUT'); } catch (e) { throw caduca(e); } rec.set(null); keep({ ...r, user }); },
  async logout() { if (DEMO) return store.set('in', false); const t = ses?.at; setSes(null); try { await call('/auth/v1/logout?scope=local', {}, t); } catch { } }
};
