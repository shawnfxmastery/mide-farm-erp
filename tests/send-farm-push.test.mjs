import { test } from "node:test";
import assert from "node:assert/strict";
import { sendFarmPush } from "../lib/sendFarmPush.ts";

const config = { subject: "mailto:contactus@midesfarm.com", publicKey: "public", privateKey: "private" };
const subscription = { endpoint: "https://fcm.googleapis.com/fcm/send/test", keys: { p256dh: Buffer.alloc(65, 1).toString("base64url"), auth: Buffer.alloc(16, 2).toString("base64url") } };
test("push delivery handles accepted, expired and retryable outcomes independently", async () => {
  let payload;
  const accepted = await sendFarmPush(subscription, config, async (_subscription, body) => { payload = body; });
  assert.equal(accepted, "accepted");
  assert.equal(payload, JSON.stringify({ type: "farm_update" }));
  await sendFarmPush(subscription, config, async (_subscription, body) => { payload = body; }, "low_feed");
  assert.equal(payload, JSON.stringify({ type: "low_feed" }));
  for (const type of ["brooder_records", "brooder_movements", "brooder_record_voided"]) {
    await sendFarmPush(subscription, config, async (_subscription, body) => { payload = body; }, type);
    assert.equal(payload, JSON.stringify({ type }));
  }
  assert.equal(await sendFarmPush(subscription, config, async () => { throw { statusCode: 410 }; }), "expired");
  assert.equal(await sendFarmPush(subscription, config, async () => { throw { statusCode: 503 }; }), "retry");
  assert.equal(await sendFarmPush({ ...subscription, endpoint: "https://example.com" }, config, async () => { throw new Error("must not send"); }), "invalid");
  assert.equal(await sendFarmPush(subscription, { ...config, privateKey: "" }, async () => { throw new Error("must not send"); }), "retry");
});
