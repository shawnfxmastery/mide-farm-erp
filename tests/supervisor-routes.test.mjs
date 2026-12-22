import { test } from "node:test";
import assert from "node:assert/strict";
import { isSupervisorRoute } from "../lib/supervisorRoutes.ts";

test("only the supervisor workspace and its three sections are allowed", () => {
  for (const route of ["/dashboard-v2/supervisor", "/dashboard-v2/supervisor/production", "/dashboard-v2/supervisor/feed", "/dashboard-v2/supervisor/medication"]) assert.equal(isSupervisorRoute(route), true, route);
  for (const route of ["/dashboard-v2", "/dashboard-v2/sales", "/dashboard-v2/expenses", "/dashboard-v2/production", "/production", "/dashboard-v2/supervisor/settings"]) assert.equal(isSupervisorRoute(route), false, route);
});
