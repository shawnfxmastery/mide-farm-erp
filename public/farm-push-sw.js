/* Notifications intentionally contain no financial or customer information. */
const notificationTitle = "Mide Farm alert";

self.addEventListener("push", (event) => {
  const titles = {
    egg_production: "Production recorded",
    egg_sales: "Egg sale recorded",
    feed_inventory: "Feed purchase recorded",
    feed_usage: "Feed usage recorded",
    expenses: "Expense recorded",
    medication_records: "Medication recorded",
    brooder_records: "Brooder update recorded",
    brooder_movements: "Brooder movement recorded",
    brooder_record_voided: "Brooder entry voided",
    medication_due: "Medication reminder",
    low_feed: "Feed stock is low",
    push_test: "Mide Farm test notification",
  };
  let kind = "";
  try { kind = event.data?.json()?.type || ""; } catch { /* Keep the generic title. */ }
  const title = Object.hasOwn(titles, kind) ? titles[kind] : notificationTitle;
  event.waitUntil(self.registration.showNotification(title, {
    body: "There is a new farm update. Open Mide Farm to review it.",
    icon: "/logo.png",
    badge: "/email-logo.png",
    data: { path: "/dashboard-v2" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const destination = new URL("/dashboard-v2", self.location.origin).href;
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find((client) => client.url === destination);
    if (existing) return existing.focus();
    return self.clients.openWindow(destination);
  })());
});
