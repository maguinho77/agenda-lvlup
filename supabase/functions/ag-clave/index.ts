// Link para que el dueño de un local defina una contraseña nueva. Lo pide quien administra la plataforma y lo envía por WhatsApp.
// El permiso lo revisa la base con la sesión de quien llama; aquí solo se genera el link, que vence pronto y sirve una vez.
import { createClient } from "npm:@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "apikey, authorization, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return out(405, { error: "Método no permitido." });
  const who = req.headers.get("Authorization") ?? "", key = req.headers.get("apikey") ?? "";
  if (!/^Bearer .{20,}/.test(who)) return out(401, { error: "Entra de nuevo con tu cuenta." });
  let b; try { b = await req.json(); } catch { return out(400, { error: "Datos incompletos." }); }
  const url = Deno.env.get("SUPABASE_URL")!, opt = { auth: { persistSession: false } };
  const yo = createClient(url, key, { ...opt, global: { headers: { Authorization: who } } });
  const { data: d, error } = await yo.rpc("ag_owner_access", { p_biz: String(b?.biz ?? "") });
  if (error || !d?.email) return out(403, { error: error?.code === "42501" || error?.code === "P0001" ? error.message : "No pudimos revisar tu permiso. Entra de nuevo." });
  const r = await createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, opt).auth.admin.generateLink({ type: "recovery", email: d.email });
  const hash = r.data?.properties?.hashed_token; if (r.error || !hash) return out(500, { error: "No pudimos crear el link. Intenta de nuevo." });
  return out(200, { hash, email: d.email, phone: d.phone });
});
