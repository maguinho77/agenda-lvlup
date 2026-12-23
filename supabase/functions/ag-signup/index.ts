// Crea la cuenta de un dueño o barbero solo si trae un código de activación válido.
import { createClient } from "npm:@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "apikey, authorization, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return out(405, { error: "Método no permitido." });
  let b; try { b = await req.json(); } catch { return out(400, { error: "Datos incompletos." }); }
  const code = String(b?.code ?? ""), email = String(b?.email ?? "").trim(), password = String(b?.password ?? "");
  if (password.length < 8) return out(400, { error: "La contraseña necesita al menos 8 caracteres." });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: ok, error } = await db.rpc("ag_code_ok", { p_code: code });
  if (error) return out(500, { error: "No pudimos revisar el código. Intenta de nuevo." });
  if (!ok) return out(403, { error: "El código no existe o ya se usó." });
  const r = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (r.error) return out(400, { error: /already|exists/i.test(r.error.message) ? "Ese correo ya tiene cuenta. Entra con tu contraseña y usa el código adentro." : "Revisa el correo y la contraseña." });
  return out(200, { ok: true });
});
