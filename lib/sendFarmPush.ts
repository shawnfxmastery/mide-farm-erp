import * as webpush from "web-push";
import { validateFarmPushSubscription } from "./pushSubscription.ts";

type PushConfig = { subject: string; publicKey: string; privateKey: string };
type PushResult = "accepted" | "expired" | "retry" | "invalid";
type Sender = typeof webpush.sendNotification;
const alertTypes = new Set(["egg_production", "egg_sales", "feed_inventory", "feed_usage", "expenses", "medication_records", "medication_due", "low_feed", "brooder_records", "brooder_movements", "brooder_record_voided", "push_test"]);

/** Send a generic wake-up only. Detailed farm data stays behind the login. */
export async function sendFarmPush(input: unknown, config: PushConfig, send: Sender = webpush.sendNotification, eventType = ""): Promise<PushResult> {
  const subscription = validateFarmPushSubscription(input);
  if (!subscription) return "invalid";
  if (!config.subject || !config.publicKey || !config.privateKey) return "retry";
  try {
    const payload = JSON.stringify({ type: alertTypes.has(eventType) ? eventType : "farm_update" });
    await send(subscription, payload, { vapidDetails: config, TTL: 3600, timeout: 10000 });
    return "accepted";
  } catch (error: unknown) {
    const status = typeof error === "object" && error !== null && "statusCode" in error ? Number(error.statusCode) : 0;
    return status === 404 || status === 410 ? "expired" : "retry";
  }
}
