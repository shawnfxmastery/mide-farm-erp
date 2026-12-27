export const SUPERVISOR_ROUTES = [
  "/dashboard-v2/supervisor",
  "/dashboard-v2/supervisor/production",
  "/dashboard-v2/supervisor/feed",
  "/dashboard-v2/supervisor/medication",
  "/dashboard-v2/supervisor/brooder",
  "/dashboard-v2/supervisor/brooder/daily",
  "/dashboard-v2/supervisor/brooder/weekly",
  "/dashboard-v2/supervisor/brooder/history",
] as const;

export function isSupervisorRoute(pathname: string): boolean {
  return SUPERVISOR_ROUTES.some((route) => route === pathname);
}
