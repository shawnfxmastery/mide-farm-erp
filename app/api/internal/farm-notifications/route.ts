import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

type Notification = { id: number; event_type: string; payload: Record<string, unknown>; attempts: number; claimed_at: string };
const recipient = "contactus@midesfarm.com";

function authorised(header: string | null, secret: string): boolean {
  if (!header?.startsWith("Bearer ") || secret.length < 32) return false;
  const token = header.slice(7);
  const match = /^(\d{8,12})\.([a-f0-9]{64})$/.exec(token);
  if (!match) return false;
  const minute = Number(match[1]);
  if (Math.abs(Math.floor(Date.now() / 60000) - minute) > 1) return false;
  const supplied = Buffer.from(match[2], "hex");
  const expected = createHmac("sha256", secret).update(`mide-farm-alerts:${match[1]}`).digest();
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

function content(item: Notification) {
  const p = item.payload;
  const val = (key: string) => p[key] == null || p[key] === "" ? "Not provided" : String(p[key]);
  const types: Record<string, { title: string; fields: [string, string][] }> = {
    egg_production: { title: "Production recorded", fields: [["Date", "date"], ["Birds alive", "birds"], ["Crates", "crates"], ["Pieces", "pieces"], ["Broken eggs", "broken_eggs"], ["Mortality", "mortality"]] },
    egg_sales: { title: "Egg sale recorded", fields: [["Date", "date"], ["Customer", "customer"], ["Crates", "crates"], ["Total (₦)", "total_amount"], ["Paid (₦)", "amount_paid"], ["Balance (₦)", "balance"]] },
    feed_usage: { title: "Feed usage recorded", fields: [["Date", "usage_date"], ["Feed type", "feed_type"], ["Bags used", "bags_used"], ["Birds fed", "birds_fed"]] },
    feed_inventory: { title: "Feed purchase recorded", fields: [["Date", "purchase_date"], ["Feed type", "feed_type"], ["Bags purchased", "bags_purchased"], ["Supplier", "supplier"], ["Total cost (₦)", "total_cost"]] },
    expenses: { title: "Expense recorded", fields: [["Date", "date"], ["Category", "category"], ["Description", "description"], ["Amount (₦)", "amount"], ["Vendor", "vendor"]] },
    medication_records: { title: "Medication recorded", fields: [["Date", "date"], ["Medication", "medication_name"], ["Purpose", "purpose"], ["Dosage", "dosage"]] },
    medication_due: { title: "Medication reminder", fields: [["Date", "date"], ["Time (Nigeria)", "time"], ["Medication", "medication_name"], ["Purpose", "purpose"], ["Dosage", "dosage"], ["Notes", "notes"]] },
    low_feed: { title: "Low feed stock", fields: [["Bags remaining", "bags"], ["Alert threshold", "threshold"]] },
  };
  const template = types[item.event_type] ?? { title: "Farm notification", fields: [] };
  return { subject: `Mide Farm: ${template.title}`, text: `${template.title}\n\n${template.fields.map(([label, key]) => `${label}: ${val(key)}`).join("\n")}\n\nOpen Mide Farm ERP to view the record.` };
}

export async function POST(request: Request) {
  const secret = (process.env.FARM_ALERT_CRON_SECRET ?? "").trim();
  if (!authorised(request.headers.get("authorization"), secret)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const smtpUser = process.env.FARM_SMTP_USER;
  const smtpPassword = process.env.FARM_SMTP_PASSWORD;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!smtpUser || !smtpPassword || !url || !serviceKey) return NextResponse.json({ error: "Notification service is not configured" }, { status: 503 });
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const heartbeat = await db.from("farm_notification_health").update({ last_check_at: new Date().toISOString() }).eq("id", 1);
  if (heartbeat.error) console.error("Notification health update failed:", heartbeat.error.code);
  const prepare = await db.rpc("prepare_farm_notification_reminders");
  if (prepare.error) console.error("Preparing reminders failed:", prepare.error.code);
  const claimed = await db.rpc("claim_farm_notifications");
  if (claimed.error) { console.error("Claiming notifications failed:", claimed.error.code); await db.from("farm_notification_health").update({ last_error: "Unable to claim queued notifications." }).eq("id", 1); return NextResponse.json({ error: "Unable to claim notifications" }, { status: 500 }); }
  const transport = nodemailer.createTransport({ host: "mail.privateemail.com", port: 465, secure: true, auth: { user: smtpUser, pass: smtpPassword }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
  let accepted = 0;
  let failed = 0;
  for (const item of (claimed.data ?? []) as Notification[]) {
    try {
      if (item.event_type === "medication_due") {
        const schedule = await db.from("medication_schedules").select("active").eq("id", item.payload.schedule_id).maybeSingle();
        if (schedule.error) throw new Error("Unable to check the medication timetable");
        if (!schedule.data?.active) {
          const cancelled = await db.from("farm_notification_outbox").update({ status: "cancelled" }).eq("id", item.id).eq("status", "sending").eq("claimed_at", item.claimed_at);
          if (cancelled.error) throw new Error("Unable to cancel the medication reminder");
          continue;
        }
      }
      const message = content(item);
      await transport.sendMail({ from: { name: "Mide Farm Alerts", address: smtpUser }, to: recipient, subject: message.subject, text: message.text, messageId: `<farm-alert-${item.id}@midesfarm.com>` });
      const result = await db.from("farm_notification_outbox").update({ status: "sent", sent_at: new Date().toISOString(), last_error: null }).eq("id", item.id).eq("status", "sending").eq("claimed_at", item.claimed_at);
      if (result.error) { console.error("Notification status update failed:", result.error.code); failed++; } else accepted++;
    } catch (error) {
      console.error("Notification delivery failed:", error instanceof Error ? error.name : "unknown");
      const delay = Math.min(60, 2 ** Math.min(item.attempts, 6));
      const result = await db.from("farm_notification_outbox").update({ status: "pending", available_at: new Date(Date.now() + delay * 60000).toISOString(), last_error: "Email delivery failed; check SMTP configuration and logs." }).eq("id", item.id).eq("status", "sending").eq("claimed_at", item.claimed_at);
      if (result.error) console.error("Notification retry update failed:", result.error.code);
      failed++;
    }
  }
  transport.close();
  const queue = await db.from("farm_notification_outbox").select("id", { count: "exact", head: true }).in("status", ["pending", "sending"]);
  const waitingWithErrors = await db.from("farm_notification_outbox").select("id", { count: "exact", head: true }).eq("status", "pending").not("last_error", "is", null);
  const health: Record<string, string | number | null> = { last_error: prepare.error || failed || queue.error || waitingWithErrors.error || (waitingWithErrors.count ?? 0) > 0 ? "Some alerts could not be processed; delivery will be retried." : null };
  if (!queue.error && queue.count !== null) health.pending_count = queue.count;
  if (accepted) health.last_accepted_at = new Date().toISOString();
  const healthResult = await db.from("farm_notification_health").update(health).eq("id", 1);
  if (healthResult.error) console.error("Notification health update failed:", healthResult.error.code);
  return NextResponse.json({ accepted, failed, reminderPreparationFailed: !!prepare.error }, { status: prepare.error ? 500 : 200 });
}
