import { test } from "node:test";
import assert from "node:assert/strict";
import { isSupervisorRoute } from "../lib/supervisorRoutes.ts";

test("only the supervisor workspace and permitted sections are allowed", () => {
  for (const route of ["/dashboard-v2/supervisor", "/dashboard-v2/supervisor/production", "/dashboard-v2/supervisor/feed", "/dashboard-v2/supervisor/medication", "/dashboard-v2/supervisor/brooder", "/dashboard-v2/supervisor/brooder/daily", "/dashboard-v2/supervisor/brooder/history"]) assert.equal(isSupervisorRoute(route), true, route);
  for (const route of ["/dashboard-v2", "/dashboard-v2/brooder", "/dashboard-v2/brooder/movements", "/dashboard-v2/supervisor/brooder/movements", "/dashboard-v2/sales", "/dashboard-v2/expenses", "/dashboard-v2/production", "/production", "/dashboard-v2/supervisor/settings"]) assert.equal(isSupervisorRoute(route), false, route);
});
