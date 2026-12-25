import assert from "node:assert/strict";
import { test } from "node:test";
import { buildFarmAlertEmail } from "../lib/farmAlertEmail.ts";

test("brooder emails are labelled and escape user-entered content", () => {
  const record = buildFarmAlertEmail({ event_type: "brooder_records", payload: { batch_name: "<script>bad</script>", record_date: "2027-03-01", mortality: 2, feed_type: "Starter", feed_bags: 8 } });
  assert.match(record.subject, /Brooder update/);
  assert.match(record.html, /&lt;script&gt;bad&lt;\/script&gt;/);
  assert.doesNotMatch(record.html, /<script>bad<\/script>/);
  assert.match(record.text, /Starter/);
  const move = buildFarmAlertEmail({ event_type: "brooder_movements", payload: { kind: "transfer", quantity: 5000 } });
  assert.match(move.text, /Birds moved out/);
  assert.match(move.text, /5,000/);
  const voided = buildFarmAlertEmail({ event_type: "brooder_record_voided", payload: { mortality: 2, void_reason: "Mistake" } });
  assert.match(voided.subject, /Brooder entry voided/);
  assert.match(voided.text, /Mistake/);
});
