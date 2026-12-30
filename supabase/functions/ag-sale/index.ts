// Venta automática de la app a los locales. La plata llega a la cuenta de quien administra la plataforma.
// Nunca confía en lo que dice el navegador ni el aviso: siempre consulta el pago a Mercado Pago o Flow.
import { createClient } from "npm:@supabase/supabase-js@2";
const URL_ = Deno.env.get("SUPABASE_URL")!, SELF = `${URL_}/functions/v1/ag-sale`;
const db = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "apikey, authorization, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
class Shown extends Error {}
// deno-lint-ignore no-explicit-any
type J = any;
async function rpc(fn: string, args: J): Promise<J> {
  const { data, error } = await db.rpc(fn, args);
  if (error) throw error.code === "P0001" ? new Shown(error.message) : new Error(`${fn}: ${error.message}`);
  return data;
}
async function mp(key: string, path: string, body?: J): Promise<J> {
  const r = await fetch("https://api.mercadopago.com" + path, { method: body ? "POST" : "GET", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(12000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { console.error("mp", path.split("?")[0], r.status, j?.message); throw new Shown(r.status === 401 || r.status === 403 ? "Mercado Pago rechazó las credenciales." : "Mercado Pago no respondió bien. Intenta de nuevo."); }
  return j;
}
async function flow(k: J, path: string, params: Record<string, string | number>, post = false): Promise<J> {
  const p: Record<string, string> = Object.fromEntries(Object.entries({ ...params, apiKey: k.key }).map(([a, b]) => [a, String(b)]));
  const enc = new TextEncoder(), h = await crypto.subtle.importKey("raw", enc.encode(k.secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = new Uint8Array(await crypto.subtle.sign("HMAC", h, enc.encode(Object.keys(p).sort().map((x) => x + p[x]).join(""))));
  p.s = [...s].map((b) => b.toString(16).padStart(2, "0")).join("");
  const q = new URLSearchParams(p), u = `https://${k.sandbox ? "sandbox" : "www"}.flow.cl/api${path}`;
  const r = await fetch(post ? u : `${u}?${q}`, { ...(post ? { method: "POST", body: q } : {}), signal: AbortSignal.timeout(12000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { console.error("flow", path, r.status, j?.code, j?.message); throw new Shown(r.status === 401 ? "Flow rechazó las credenciales." : "Flow no aceptó el pago. Revisa el correo e intenta de nuevo."); }
  return j;
}
// Consulta la compra en la pasarela y, si está aprobada y calza, entrega el acceso
async function verify(id: string, mpPayment?: string): Promise<boolean> {
  const p = await rpc("ag_sale_get", { p_id: id });
  if (!p) return false; if (p.status !== "pending") return p.status === "paid"; if (!p.key) return false;
  if (p.provider === "mp") {
    const list = mpPayment ? [await mp(p.key, "/v1/payments/" + encodeURIComponent(mpPayment))] : (await mp(p.key, "/v1/payments/search?external_reference=" + encodeURIComponent(id))).results ?? [];
    const ok = list.find((x: J) => x.status === "approved" && x.external_reference === id && x.currency_id === "CLP" && x.transaction_amount >= p.amount);
    if (!ok) return false; await rpc("ag_sale_done", { p_id: id, p_payment: String(ok.id), p_amount: ok.transaction_amount, p_method: String(ok.payment_type_id ?? ""), p_cuotas: Number(ok.installments) || null }); return true;
  }
  if (!p.ref) return false;
  const s = await flow(p, "/payment/getStatus", { token: p.ref });
  if (Number(s.status) !== 2 || s.commerceOrder !== id || (s.currency && s.currency !== "CLP") || Number(s.amount) < p.amount) return false;
  await rpc("ag_sale_done", { p_id: id, p_payment: String(s.flowOrder), p_amount: Number(s.amount), p_method: String(s.paymentData?.media ?? ""), p_cuotas: null }); return true;
}
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const q = new URL(req.url).searchParams, wh = q.get("wh"), id = q.get("p") ?? "";
  try {
    if (wh) {
      if (!UUID.test(id)) return out(400, { error: "Aviso inválido." });
      if (wh === "back") { const p = await rpc("ag_sale_get", { p_id: id }); return p ? new Response(null, { status: 303, headers: { Location: p.back } }) : out(404, {}); }
      if (wh === "mp") {
        const b: J = await req.json().catch(() => ({})), type = q.get("type") ?? q.get("topic") ?? b?.type;
        const pay = q.get("data.id") ?? b?.data?.id ?? q.get("id");
        if (type === "payment" && /^\d+$/.test(String(pay))) await verify(id, String(pay));
        return out(200, { ok: true });
      }
      if (wh === "flow") { await verify(id); return out(200, { ok: true }); }
      return out(400, {});
    }
    if (req.method !== "POST") return out(405, { error: "Método no permitido." });
    const b: J = await req.json().catch(() => ({}));
    if (b.action === "check") { const x = await rpc("ag_sale_pending", { p_token: String(b.token ?? "") }); return out(200, { paid: x ? await verify(x) : false }); }
    if (b.action === "start") {
      const { plan, provider, rubro, name, shop, phone, email, consent, site, renew } = b;
      const p = await rpc("ag_sale_start", { p: { plan, provider, rubro, name, shop, phone, email, consent: consent === true, site, renew } });
      if (provider === "mp") {
        const r = await mp(p.key, "/checkout/preferences", { items: [{ id: p.id, title: p.title, quantity: 1, currency_id: "CLP", unit_price: p.amount }], payer: { email: p.email }, external_reference: p.id,
          payment_methods: { installments: p.cuotas }, notification_url: `${SELF}?wh=mp&p=${p.id}`, back_urls: { success: p.back, pending: p.back, failure: p.back }, auto_return: "approved" });
        await rpc("ag_sale_ref", { p_id: p.id, p_ref: r.id }); return out(200, { url: r.init_point, token: p.token });
      }
      const r = await flow(p, "/payment/create", { commerceOrder: p.id, subject: p.title, currency: "CLP", amount: p.amount, email: p.email, urlConfirmation: `${SELF}?wh=flow&p=${p.id}`, urlReturn: `${SELF}?wh=back&p=${p.id}` }, true);
      await rpc("ag_sale_ref", { p_id: p.id, p_ref: r.token }); return out(200, { url: `${r.url}?token=${r.token}`, token: p.token });
    }
    if (b.action === "test") {
      const user = createClient(URL_, req.headers.get("apikey") ?? "", { auth: { persistSession: false }, global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
      const { data, error } = await user.rpc("ag_sale_admin"); if (error || !data) throw new Shown("Solo el administrador general puede probar la conexión.");
      const k = await rpc("ag_sale_key", { p_provider: String(b.provider) }); if (!k?.key) throw new Shown("Falta conectar esta forma de pago.");
      if (b.provider === "mp") { const me = await mp(k.key, "/users/me"); if (me.site_id !== "MLC") throw new Shown("Esa cuenta de Mercado Pago no es de Chile."); return out(200, { ok: true, name: me.nickname }); }
      await flow(k, "/payment/getPayments", { date: new Date().toISOString().slice(0, 10) }); return out(200, { ok: true });
    }
    return out(400, { error: "Solicitud inválida." });
  } catch (e) {
    if (e instanceof Shown && !wh) return out(400, { error: e.message });
    console.error(String(e)); return out(wh === "back" ? 502 : 500, { error: "No pudimos conectar con el pago. Intenta de nuevo." }); // en los avisos, un error hace que la pasarela reintente
  }
});
