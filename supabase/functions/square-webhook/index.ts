// Hometown Match: Square tells us a payment went through. Deploy with JWT verification OFF (Square can't log in).
// In Square Developer > Webhooks > Subscriptions, add this function's URL with the event payment.updated,
// then save its Signature key as the SQUARE_WEBHOOK_SIGNATURE_KEY secret.
// Optional secret SQUARE_WEBHOOK_URL if the URL you registered differs from the default below.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

async function validSignature(body: string, sig: string | null): Promise<boolean> {
  const key = Deno.env.get("SQUARE_WEBHOOK_SIGNATURE_KEY");
  if (!key || !sig) return false;
  const url = Deno.env.get("SQUARE_WEBHOOK_URL") || `${Deno.env.get("SUPABASE_URL")}/functions/v1/square-webhook`;
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(url + body)));
  const expected = btoa(String.fromCharCode(...mac));
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

const db = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
async function log(event_type: string | null, result: string, detail = "") {
  try { await db().from("square_webhook_log").insert({ event_type, result, detail: detail.slice(0, 500) }); } catch (_) { /* ignore */ }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const body = await req.text();
  let type: string | null = null;
  try { type = JSON.parse(body)?.type ?? null; } catch (_) { /* checked below */ }
  if (!(await validSignature(body, req.headers.get("x-square-hmacsha256-signature")))) {
    console.error("Bad Square signature");
    await log(type, "bad signature", `key set: ${!!Deno.env.get("SQUARE_WEBHOOK_SIGNATURE_KEY")}, header: ${!!req.headers.get("x-square-hmacsha256-signature")}`);
    return new Response("bad signature", { status: 403 });
  }
  let ev: any;
  try { ev = JSON.parse(body); } catch { return new Response("bad json", { status: 400 }); }
  const pay = ev?.data?.object?.payment;
  if (!pay || pay.status !== "COMPLETED" || !pay.order_id) { await log(type, "ignored", `status ${pay?.status}`); return new Response("ignored"); }
  const admin = db();
  const { data, error } = await admin.rpc("square_mark_paid", {
    p_order_id: pay.order_id, p_payment_id: pay.id, p_amount: pay.amount_money?.amount ?? null,
  });
  await log(type, error ? "error" : String(data), error ? error.message : `order ${pay.order_id}`);
  if (error) { console.error(error.message); return new Response("error", { status: 500 }); }
  console.log("square payment", pay.id, data);
  return new Response(String(data));
});
