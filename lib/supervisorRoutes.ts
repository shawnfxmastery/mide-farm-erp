export const SUPERVISOR_ROUTES = [
  "/dashboard-v2/supervisor",
  "/dashboard-v2/supervisor/production",
  "/dashboard-v2/supervisor/feed",
  "/dashboard-v2/supervisor/medication",
  "/dashboard-v2/supervisor/brooder",
] as const;

export function isSupervisorRoute(pathname: string): boolean {
  return SUPERVISOR_ROUTES.some((route) => route === pathname);
}
