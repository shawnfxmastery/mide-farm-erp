import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";

test("push notification is generic and opens only the farm dashboard", async () => {
  const handlers = {};
  const shown = [];
  const opened = [];
  const self = {
    addEventListener: (name, handler) => { handlers[name] = handler; },
    location: { origin: "https://www.midesfarm.com" },
    registration: { showNotification: (...args) => { shown.push(args); return Promise.resolve(); } },
    clients: { matchAll: async () => [], openWindow: async (url) => { opened.push(url); } },
  };
  vm.runInNewContext(await readFile(new URL("../public/farm-push-sw.js", import.meta.url), "utf8"), { self, URL });
  let pending;
  handlers.push({ data: { text: () => "sensitive payload" }, waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.equal(shown[0][0], "Mide Farm alert");
  assert.equal(JSON.stringify(shown).includes("sensitive payload"), false);
  handlers.push({ data: { json: () => ({ type: "low_feed", amount: "private" }) }, waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.equal(shown[1][0], "Feed stock is low");
  assert.equal(JSON.stringify(shown).includes("private"), false);
  handlers.push({ data: { json: () => ({ type: "brooder_records", batch: "private" }) }, waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.equal(shown[2][0], "Brooder update recorded");
  assert.equal(JSON.stringify(shown).includes("private"), false);
  handlers.push({ data: { json: () => ({ type: "__proto__" }) }, waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.equal(shown[3][0], "Mide Farm alert");
  let closed = false;
  handlers.notificationclick({ notification: { close: () => { closed = true; } }, waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.equal(closed, true);
  assert.deepEqual(opened, ["https://www.midesfarm.com/dashboard-v2"]);
});
