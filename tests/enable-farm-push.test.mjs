import assert from "node:assert/strict";
import { test } from "node:test";
import { enableFarmPush } from "../lib/enableFarmPush.ts";

test("enabling phone alerts requires permission and saves each subscription", async () => {
  const calls = [];
  const json = { endpoint: "https://fcm.googleapis.com/test", keys: { auth: "a", p256dh: "b" } };
  const env = {
    supported: true,
    requestPermission: async () => { calls.push("permission"); return "granted"; },
    registerWorker: async () => ({ pushManager: {
      getSubscription: async () => null,
      subscribe: async (options) => { calls.push(options.userVisibleOnly ? "subscribe" : "invalid"); return { toJSON: () => json }; },
    } }),
    saveSubscription: async (value) => { assert.deepEqual(value, json); calls.push("save"); },
  };
  assert.equal(await enableFarmPush(new Uint8Array(65), env), "enabled");
  assert.deepEqual(calls, ["permission", "subscribe", "save"]);
  calls.length = 0;
  assert.equal(await enableFarmPush(new Uint8Array(65), { ...env, requestPermission: async () => "denied" }), "denied");
  assert.deepEqual(calls, []);
  assert.equal(await enableFarmPush(new Uint8Array(65), { ...env, supported: false }), "unsupported");
  const wrongKey = { ...env, registerWorker: async () => ({ pushManager: { getSubscription: async () => ({ toJSON: () => json, options: { applicationServerKey: new Uint8Array([1]).buffer } }), subscribe: async () => { throw new Error("must not resubscribe"); } } }) };
  await assert.rejects(enableFarmPush(new Uint8Array(65), wrongKey), /another notification key/);
});
