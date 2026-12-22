import test from "node:test";
import assert from "node:assert/strict";
import { buildFarmAlertEmail } from "../lib/farmAlertEmail.ts";

test("every alert type has a styled message, text fallback and correct destination", () => {
  const cases = {
    design_preview: "/dashboard-v2",
    egg_production: "/dashboard-v2/production",
    egg_sales: "/dashboard-v2/sales",
    feed_usage: "/dashboard-v2/feed",
    feed_inventory: "/dashboard-v2/feed",
    expenses: "/dashboard-v2/expenses",
    medication_records: "/dashboard-v2/medication",
    medication_due: "/dashboard-v2/medication",
    low_feed: "/dashboard-v2/feed",
  };
  for (const [event_type, path] of Object.entries(cases)) {
    const email = buildFarmAlertEmail({ event_type, payload: {} });
    assert.match(email.html, /email-logo\.png/);
    assert.ok(email.html.includes(`https://www.midesfarm.com${path}`), event_type);
    assert.ok(email.text.includes(`https://www.midesfarm.com${path}`), event_type);
    assert.ok(email.subject.startsWith("Mide Farm:"), event_type);
  }
});

test("design preview is clearly identified as a test in both versions", () => {
  const email = buildFarmAlertEmail({ event_type: "design_preview", payload: { bags_used: 8.5 } });
  assert.match(email.subject, /Test email/);
  assert.match(email.html, /No farm record was created/);
  assert.match(email.text, /No farm record was created/);
});

test("record values are escaped in HTML and remain readable in plain text", () => {
  const value = `<img src=x onerror="alert('x')"> & feed`;
  const email = buildFarmAlertEmail({ event_type: "expenses", payload: { description: value, amount: 15000, date: "2026-12-21" } });
  assert.ok(!email.html.includes(value));
  assert.ok(email.html.includes("&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt; &amp; feed"));
  assert.ok(email.text.includes(value));
  assert.ok(email.html.includes("₦15,000"));
  assert.ok(email.text.includes("21 Dec 2026"));
});

test("half-bag quantities and medication times remain precise", () => {
  const feed = buildFarmAlertEmail({ event_type: "feed_usage", payload: { bags_used: 8.5 } });
  const medication = buildFarmAlertEmail({ event_type: "medication_due", payload: { time: "08:30:00" } });
  assert.match(feed.text, /Bags used: 8\.5/);
  assert.match(medication.text, /Time \(Nigeria\): 08:30/);
});
