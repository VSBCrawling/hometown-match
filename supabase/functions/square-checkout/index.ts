// Hometown Match: make a Square payment link for a fundraiser's mailing list or letter order.
// POST { kind: 'csv' | 'letters', listing_id } with the organizer's Supabase login. Returns { url }.
// Secrets (Supabase > Edge Functions > Secrets): SQUARE_ACCESS_TOKEN, SQUARE_ENV ('sandbox' or 'production'),
// SQUARE_LOCATION_ID, optional SITE_URL (default https://hometownmatch.org/).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    const { kind, listing_id } = await req.json();
    const auth = req.headers.get("Authorization") || "";
    const url = Deno.env.get("SUPABASE_URL")!;
    const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: who } = await user.auth.getUser();
    if (!who?.user) return json({ error: "Please sign in again." }, 401);

    const { data: p, error } = await user.rpc("square_prepare", { p_kind: kind, p_listing: listing_id });
    if (error) return json({ error: error.message }, 400);
    if (p.existing_url) return json({ url: p.existing_url });

    const env = (Deno.env.get("SQUARE_ENV") || "sandbox").toLowerCase();
    const api = env === "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com";
    let site = Deno.env.get("SITE_URL") || "https://hometownmatch.org/";
    if (!site.endsWith("/")) site += "/";

    const body: Record<string, unknown> = {
      idempotency_key: crypto.randomUUID(),
      quick_pay: {
        name: p.name,
        price_money: { amount: p.amount_cents, currency: "USD" },
        location_id: Deno.env.get("SQUARE_LOCATION_ID"),
      },
      checkout_options: { redirect_url: `${site}?paid=${kind}#dash`, ask_for_shipping_address: false },
      payment_note: `Hometown Match ${kind} ${p.ref_id}`,
    };
    if (p.email) body.pre_populated_data = { buyer_email: p.email };

    const r = await fetch(`${api}/v2/online-checkout/payment-links`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${Deno.env.get("SQUARE_ACCESS_TOKEN")}`,
        "Content-Type": "application/json",
        "Square-Version": "2025-10-16",
      },
      body: JSON.stringify(body),
    });
    const out = await r.json();
    if (!r.ok || !out.payment_link?.url) {
      console.error("Square error", r.status, JSON.stringify(out));
      return json({ error: out.errors?.[0]?.detail || "Square couldn't make a payment link. Please try again." }, 502);
    }
    const link = out.payment_link;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { error: e2 } = await admin.rpc("square_link_saved", {
      p_kind: kind, p_ref: p.ref_id, p_listing: listing_id, p_amount: p.amount_cents,
      p_link_id: link.id, p_order_id: link.order_id, p_url: link.url, p_user: who.user.id,
    });
    if (e2) console.error("save link", e2.message);
    return json({ url: link.url });
  } catch (e) {
    console.error(e);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
