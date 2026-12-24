import { test } from "node:test";
import assert from "node:assert/strict";
import { validateFarmPushSubscription } from "../lib/pushSubscription.ts";

const keys = { p256dh: Buffer.alloc(65, 1).toString("base64url"), auth: Buffer.alloc(16, 2).toString("base64url") };
test("only recognized HTTPS phone push endpoints and well-formed keys are accepted", () => {
  for (const endpoint of ["https://fcm.googleapis.com/fcm/send/example", "https://updates.push.services.mozilla.com/wpush/v2/example", "https://web.push.apple.com/example"]) assert.ok(validateFarmPushSubscription({ endpoint, keys }));
  for (const endpoint of ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com.attacker.test/x", "https://127.0.0.1/x", "https://push.apple.com/x", "https://web.push.apple.com:444/x", "https://user@web.push.apple.com/x"]) assert.equal(validateFarmPushSubscription({ endpoint, keys }), null);
  assert.equal(validateFarmPushSubscription({ endpoint: "https://fcm.googleapis.com/x", keys: { ...keys, auth: "bad" } }), null);
});
