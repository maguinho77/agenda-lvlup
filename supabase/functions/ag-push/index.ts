// Envía las notificaciones pendientes (Web Push, RFC 8291 y 8292). No recibe datos: solo despacha lo que la base ya dejó listo,
// así que llamarla de más no hace nada. La primera vez crea sus propias claves y las guarda cifradas.
import { createClient } from "npm:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const SITE = "https://agenda-lvlup.lvlcutz.workers.dev";
// deno-lint-ignore no-explicit-any
type J = any;
async function rpc(fn: string, args: J = {}): Promise<J> { const { data, error } = await db.rpc(fn, args); if (error) throw new Error(`${fn}: ${error.message}`); return data; }
const enc = new TextEncoder(), S = crypto.subtle;
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const raw = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
async function keys(): Promise<{ pub: string; sign: CryptoKey }> {
  let k = await rpc("ag_push_keys");
  if (!k?.pub) {
    const p = await S.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
    await rpc("ag_push_init", { p_pub: b64(await S.exportKey("raw", p.publicKey)), p_priv: (await S.exportKey("jwk", p.privateKey)).d });
    k = await rpc("ag_push_keys");
  }
  const u = raw(k.pub);
  return { pub: k.pub, sign: await S.importKey("jwk", { kty: "EC", crv: "P-256", d: k.priv, x: b64(u.slice(1, 33)), y: b64(u.slice(33)) }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]) };
}
async function vapid(k: { pub: string; sign: CryptoKey }, aud: string) {
  const t = b64(enc.encode('{"typ":"JWT","alg":"ES256"}')) + "." + b64(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 43200, sub: SITE })));
  return `vapid t=${t}.${b64(await S.sign({ name: "ECDSA", hash: "SHA-256" }, k.sign, enc.encode(t)))}, k=${k.pub}`;
}
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, n: number) {
  return new Uint8Array(await S.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info } as J, await S.importKey("raw", ikm as J, "HKDF", false, ["deriveBits"]), n * 8));
}
async function seal(text: string, p256dh: string, auth: string) {
  const ua = raw(p256dh), e = await S.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair, as = new Uint8Array(await S.exportKey("raw", e.publicKey));
  const shared = new Uint8Array(await S.deriveBits({ name: "ECDH", public: await S.importKey("raw", ua as J, { name: "ECDH", namedCurve: "P-256" }, false, []) } as J, e.privateKey, 256));
  const ikm = await hkdf(raw(auth), shared, cat(enc.encode("WebPush: info\0"), ua, as), 32), salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16), iv = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const body = new Uint8Array(await S.encrypt({ name: "AES-GCM", iv } as J, await S.importKey("raw", cek as J, "AES-GCM", false, ["encrypt"]), cat(enc.encode(text), new Uint8Array([2])) as J));
  return cat(salt, new Uint8Array([0, 0, 16, 0, as.length]), as, body);
}
Deno.serve(async () => {
  const out = (s: number, b: J) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
  try {
    const k = await keys(), t0 = Date.now(); let ok = 0, bad = 0;
    while (Date.now() - t0 < 40000) {
      const { n, items } = await rpc("ag_push_claim"); if (!n) break; const gone: string[] = [];
      for (let i = 0; i < items.length; i += 20) await Promise.all(items.slice(i, i + 20).map(async (x: J) => {
        try {
          const text = JSON.stringify({ title: x.title, body: x.body, url: x.url, tag: x.tag, icon: x.icon, shop: x.shop });
          const r = await fetch(x.endpoint, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(10000), body: await seal(text, x.p256dh, x.auth) as J,
            headers: { Authorization: await vapid(k, new URL(x.endpoint).origin), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: x.kind === "soon" ? "2700" : x.kind === "promo" ? "43200" : "86400", Urgency: x.kind === "promo" ? "normal" : "high" } });
          await r.body?.cancel();
          if (r.ok) ok++; else { bad++; console.error("push", new URL(x.endpoint).host, r.status); if (r.status === 404 || r.status === 410) gone.push(x.id); }
        } catch (e) { bad++; console.error("push", String(e)); }
      }));
      if (gone.length) await rpc("ag_push_gone", { p_ids: gone });
    }
    return out(200, { ok, bad });
  } catch (e) { console.error(String(e)); return out(500, { error: "No se pudo enviar." }); }
});
