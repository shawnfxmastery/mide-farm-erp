import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateBrooderBalance } from "../lib/brooderBalance.ts";

test("planned chicks do not count as received", () => {
  assert.equal(calculateBrooderBalance(null, []).remaining, 0);
  assert.throws(() => calculateBrooderBalance(null, [{ kind: "sale", quantity: 1, date: "2027-03-01" }]));
});

test("one batch supports a flexible mix of mortality, sales and transfers", () => {
  const arrival = { date: "2027-02-28", quantity: 10500 };
  const moves = [{ kind: "mortality", quantity: 100, date: "2027-03-02" }, { kind: "sale", quantity: 5000, date: "2027-05-01" }, { kind: "transfer", quantity: 5000, date: "2027-05-02" }];
  assert.deepEqual(calculateBrooderBalance(arrival, moves), { received: 10500, mortality: 100, sold: 5000, transferred: 5000, remaining: 400 });
  assert.equal(calculateBrooderBalance(arrival, [{ kind: "transfer", quantity: 10000, date: "2027-05-01" }]).remaining, 500);
});

test("rejects impossible quantities, dates and overselling", () => {
  const arrival = { date: "2027-02-28", quantity: 10500 };
  assert.throws(() => calculateBrooderBalance(arrival, [{ kind: "sale", quantity: 10501, date: "2027-05-01" }]));
  assert.throws(() => calculateBrooderBalance(arrival, [{ kind: "sale", quantity: 1.5, date: "2027-05-01" }]));
  assert.throws(() => calculateBrooderBalance(arrival, [{ kind: "sale", quantity: 1, date: "2027-02-27" }]));
  assert.throws(() => calculateBrooderBalance({ ...arrival, date: "2027-02-30" }, []));
});
