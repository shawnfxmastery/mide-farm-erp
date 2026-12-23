import { createClient } from "@supabase/supabase-js";
import { sendFarmPush } from "@/lib/sendFarmPush";
import { validateFarmPushSubscription } from "@/lib/pushSubscription";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (process.env.FARM_PUSH_TEST_MODE !== "true" || url !== "https://vuannrgwbhstjddnjdts.supabase.co") return Response.json({ error: "Not found" }, { status: 404 });
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "").trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !key) return Response.json({ error: "Sign in first." }, { status: 401 });
  const client = createClient(url, key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error: authError } = await client.auth.getUser(token);
  if (authError || !data.user) return Response.json({ error: "Sign in first." }, { status: 401 });
  let input: unknown;
  try { const body = await request.text(); if (body.length > 4096) throw new Error(); input = JSON.parse(body); } catch { return Response.json({ error: "Invalid subscription." }, { status: 400 }); }
  const subscription = validateFarmPushSubscription(input);
  if (!subscription) return Response.json({ error: "Invalid subscription." }, { status: 400 });
  const saved = await client.from("farm_push_subscriptions").select("endpoint,p256dh,auth_secret").eq("user_id", data.user.id).eq("endpoint", subscription.endpoint).eq("active", true).maybeSingle();
  if (saved.error || !saved.data) return Response.json({ error: "Enable notifications on this phone first." }, { status: 403 });
  const publicKey = process.env.FARM_PUSH_PUBLIC_KEY;
  const privateKey = process.env.FARM_PUSH_PRIVATE_KEY;
  if (!publicKey || !privateKey) return Response.json({ error: "Test notifications are not configured." }, { status: 503 });
  const result = await sendFarmPush({ endpoint: saved.data.endpoint, keys: { p256dh: saved.data.p256dh, auth: saved.data.auth_secret } }, { subject: "mailto:contactus@midesfarm.com", publicKey, privateKey }, undefined, "push_test");
  return result === "accepted" ? Response.json({ accepted: true }) : Response.json({ error: "Could not send a test notification to this phone." }, { status: 502 });
}
