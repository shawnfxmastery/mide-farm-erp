import { createClient } from "@supabase/supabase-js";
import { validateFarmPushSubscription } from "@/lib/pushSubscription";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token) return Response.json({ error: "Sign in to enable notifications." }, { status: 401 });
  if (!url || !key) return Response.json({ error: "Notifications are not configured." }, { status: 503 });
  const client = createClient(url, key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error: authError } = await client.auth.getUser(token);
  if (authError || !data.user) return Response.json({ error: "Sign in again to enable notifications." }, { status: 401 });
  if (Number(request.headers.get("content-length") ?? 0) > 4096) return Response.json({ error: "Invalid subscription." }, { status: 400 });
  let input: unknown;
  try {
    const body = await request.text();
    if (body.length > 4096) throw new Error("Too large");
    input = JSON.parse(body);
  } catch { return Response.json({ error: "Invalid subscription." }, { status: 400 }); }
  const subscription = validateFarmPushSubscription(input);
  if (!subscription) return Response.json({ error: "Invalid subscription." }, { status: 400 });
  const { error } = await client.from("farm_push_subscriptions").upsert({ user_id: data.user.id, endpoint: subscription.endpoint, p256dh: subscription.keys.p256dh, auth_secret: subscription.keys.auth, active: true }, { onConflict: "user_id,endpoint" });
  if (error) return Response.json({ error: "Unable to enable phone alerts for this account." }, { status: 403 });
  return Response.json({ enabled: true });
}
