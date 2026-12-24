import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { sendFarmPush } from "@/lib/sendFarmPush";

export const runtime = "nodejs";
export const maxDuration = 60;

type Delivery = { event_id: number; subscription_id: number; endpoint: string; p256dh: string; auth_secret: string; event_type: string; payload: Record<string, unknown>; attempts: number; claimed_at: string };

function authorised(header: string | null, secret: string) {
  if (!header?.startsWith("Bearer ") || secret.length < 32) return false;
  const match = /^(\d{8,12})\.([a-f0-9]{64})$/.exec(header.slice(7));
  if (!match || Math.abs(Math.floor(Date.now() / 60000) - Number(match[1])) > 1) return false;
  const actual = Buffer.from(match[2], "hex");
  const expected = createHmac("sha256", secret).update(`mide-farm-push:${match[1]}`).digest();
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function POST(request: Request) {
  const secret = (process.env.FARM_ALERT_CRON_SECRET ?? "").trim();
  if (!authorised(request.headers.get("authorization"), secret)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publicKey = process.env.FARM_PUSH_PUBLIC_KEY;
  const privateKey = process.env.FARM_PUSH_PRIVATE_KEY;
  if (!url || !serviceKey || !publicKey || !privateKey) return Response.json({ error: "Phone alerts are not configured." }, { status: 503 });
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const prepare = await db.rpc("prepare_farm_notification_reminders");
  const enqueue = await db.rpc("enqueue_farm_push");
  if (enqueue.error) return Response.json({ error: "Unable to prepare phone alerts." }, { status: 500 });
  const claim = await db.rpc("claim_farm_push");
  if (claim.error) return Response.json({ error: "Unable to claim phone alerts." }, { status: 500 });
  const outcomes = await Promise.all(((claim.data ?? []) as Delivery[]).map(async (item) => {
    const updateClaim = (values: Record<string, string>) => db.from("farm_push_deliveries").update(values).eq("event_id", item.event_id).eq("subscription_id", item.subscription_id).eq("status", "sending").eq("claimed_at", item.claimed_at);
    if (item.event_type === "medication_due") {
      const schedule = await db.from("medication_schedules").select("active").eq("id", item.payload.schedule_id).maybeSingle();
      if (schedule.error) return "retry";
      if (!schedule.data?.active) {
        const cancelled = await updateClaim({ status: "cancelled" });
        return cancelled.error ? "retry" : "cancelled";
      }
    }
    const outcome = await sendFarmPush({ endpoint: item.endpoint, keys: { p256dh: item.p256dh, auth: item.auth_secret } }, { subject: "mailto:contactus@midesfarm.com", publicKey, privateKey }, undefined, item.event_type);
    if (outcome === "expired" || outcome === "invalid") {
      const disabled = await db.from("farm_push_subscriptions").update({ active: false }).eq("id", item.subscription_id);
      if (disabled.error) return "retry";
    }
    const retryAfter = new Date(Date.now() + Math.min(60, 2 ** Math.min(item.attempts, 6)) * 60000).toISOString();
    const values: Record<string, string> = outcome === "accepted" ? { status: "sent", sent_at: new Date().toISOString() } : outcome === "retry" ? { status: "pending", available_at: retryAfter } : { status: "cancelled" };
    const saved = await updateClaim(values);
    return saved.error ? "retry" : outcome;
  }));
  return Response.json({ accepted: outcomes.filter((value) => value === "accepted").length, retry: outcomes.filter((value) => value === "retry").length, reminderPreparationFailed: Boolean(prepare.error) }, { status: prepare.error ? 500 : 200 });
}
