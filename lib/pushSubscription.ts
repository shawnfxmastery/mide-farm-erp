/** Validate phone push subscriptions before they can reach the server-side sender. */
export type FarmPushSubscription = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

function isBase64Url(value: unknown, expectedBytes: number): value is string {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) return false;
  const decoded = Buffer.from(value, "base64url");
  return decoded.length === expectedBytes && decoded.toString("base64url") === value;
}

export function validateFarmPushSubscription(input: unknown): FarmPushSubscription | null {
  if (!input || typeof input !== "object") return null;
  const value = input as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof value.endpoint !== "string" || value.endpoint.length > 2048 || !value.keys) return null;
  let url: URL;
  try { url = new URL(value.endpoint); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash) return null;
  const host = url.hostname.toLowerCase();
  if (host !== "fcm.googleapis.com" && host !== "updates.push.services.mozilla.com" && !host.endsWith(".push.apple.com")) return null;
  if (!isBase64Url(value.keys.p256dh, 65) || !isBase64Url(value.keys.auth, 16)) return null;
  return { endpoint: url.href, keys: { p256dh: value.keys.p256dh, auth: value.keys.auth } };
}
