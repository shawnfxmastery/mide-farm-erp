import assert from "node:assert/strict";
import { test } from "node:test";
import { brooderAgeDays } from "../lib/brooderDates.ts";

test("age uses hatch date, not expected or actual arrival", () => {
  assert.equal(brooderAgeDays("2027-02-27", "2027-02-27"), 0);
  assert.equal(brooderAgeDays("2027-02-27", "2027-03-01"), 2);
  assert.equal(brooderAgeDays(null, "2027-03-01"), null);
  assert.equal(brooderAgeDays("2027-02-30", "2027-03-01"), null);
  assert.equal(brooderAgeDays("2027-03-02", "2027-03-01"), null);
});
