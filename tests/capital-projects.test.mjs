import { test } from "node:test";
import assert from "node:assert/strict";
import { existingProjectName } from "../lib/capitalProjects.ts";

test("reuses existing spelling for the same project and trims new names", () => {
  const projects = ["10,500-layer house", "Feed Store"];
  assert.equal(existingProjectName(projects, " 10,500-LAYER HOUSE "), projects[0]);
  assert.equal(existingProjectName(projects, "feed store"), projects[1]);
  assert.equal(existingProjectName(projects, "  New House  "), "New House");
  assert.equal(existingProjectName([], "First Project"), "First Project");
});
