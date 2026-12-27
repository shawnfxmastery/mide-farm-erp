import { test } from "node:test";
import assert from "node:assert/strict";
import { validateBrooderRecord } from "../lib/brooderRecords.ts";

const base = { date: "2027-03-01", mortality: 0, feedType: "", feedBags: null, medication: "", medicationDetails: "", notes: "" };
test("accepts feed, medication, mortality or notes as a brooder update", () => {
  for (const change of [{ mortality: 3 }, { feedType: "Starter", feedBags: 8.5 }, { medication: "Treatment" }, { notes: "Observation" }]) {
    assert.equal(validateBrooderRecord({ ...base, ...change }, "2027-02-28", 10500), null);
  }
});
test("rejects invalid, empty and impossible records", () => {
  for (const change of [{}, { date: "2027-02-30", mortality: 1 }, { date: "2027-02-27", mortality: 1 }, { mortality: -1 }, { mortality: 10501 }, { feedBags: 1 }, { feedType: "Starter" }, { medicationDetails: "dose" }]) {
    assert.ok(validateBrooderRecord({ ...base, ...change }, "2027-02-28", 10500));
  }
});

test("tracks culls, optional temperatures, water and mixed bag sizes without assumptions", () => {
  const validate = (change) => validateBrooderRecord({ ...base, ...change }, "2027-02-28", 20);
  assert.equal(validate({ mortality: 1, culls: 2, temperatureAmC: 30.5, waterLitres: 0 }), null);
  assert.equal(validate({ feedType: "Starter", feedBags: 2, feedBagWeightKg: 25 }), null);
  assert.equal(validate({ feedType: "Starter", feedBags: 1, feedBagWeightKg: 50 }), null);
  assert.ok(validate({ mortality: 19, culls: 2 }));
  assert.ok(validate({ feedBagWeightKg: 25 }));
  assert.ok(validate({ waterLitres: -1 }));
});
