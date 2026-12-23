"use client";

import { useState } from "react";
import { BellRing } from "lucide-react";
import { enableFarmPush } from "@/lib/enableFarmPush";
import { supabase } from "@/lib/supabase";

function decodeApplicationKey(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const decoded = atob(base64);
  return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
}

export default function PhoneAlertsSetup() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [enabled, setEnabled] = useState(false);

  async function enable() {
    const key = process.env.NEXT_PUBLIC_FARM_PUSH_PUBLIC_KEY;
    if (!key) { setMessage("Phone alerts are not configured yet."); return; }
    let applicationKey: Uint8Array<ArrayBuffer>;
    try { applicationKey = decodeApplicationKey(key); } catch { setMessage("Phone alerts are not configured correctly."); return; }
    if (applicationKey.length !== 65) { setMessage("Phone alerts are not configured correctly."); return; }
    setBusy(true);
    setMessage("");
    try {
      const result = await enableFarmPush(applicationKey, {
        supported: window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window,
        requestPermission: () => Notification.requestPermission(),
        registerWorker: async () => {
          await navigator.serviceWorker.register("/farm-push-sw.js", { scope: "/" });
          return navigator.serviceWorker.ready;
        },
        saveSubscription: async (subscription) => {
          const { data } = await supabase.auth.getSession();
          if (!data.session?.access_token) throw new Error("Please sign in again.");
          const response = await fetch("/api/farm-push/subscription", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` },
            body: JSON.stringify(subscription),
          });
          if (!response.ok) throw new Error("Could not register this phone. Please try again.");
        },
      });
      setEnabled(result === "enabled");
      setMessage(result === "enabled" ? "Phone alerts are enabled on this device." : result === "denied" ? "Notifications were not allowed. Check your phone settings." : "This browser does not support phone alerts. On iPhone, add Mide Farm to your Home Screen and open it there.");
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : "Could not enable phone alerts.");
    } finally { setBusy(false); }
  }

  async function sendTest() {
    setBusy(true);
    setMessage("");
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      const { data } = await supabase.auth.getSession();
      if (!subscription || !data.session?.access_token) throw new Error("Sign in and enable phone alerts first.");
      const response = await fetch("/api/farm-push/test", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` }, body: JSON.stringify(subscription.toJSON()) });
      if (!response.ok) throw new Error("Could not send the test notification. Please try again.");
      setMessage("Test sent. Check this phone for a Mide Farm test notification.");
    } catch (error: unknown) { setMessage(error instanceof Error ? error.message : "Could not send the test notification."); }
    finally { setBusy(false); }
  }

  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start gap-3"><BellRing className="text-emerald-700" size={22} /><div><h2 className="font-bold text-slate-900">Phone alerts</h2><p className="mt-1 text-sm text-slate-600">Receive farm updates on this phone. On iPhone, first add Mide Farm to your Home Screen and open it there.</p><button type="button" onClick={enable} disabled={busy} className="mt-4 rounded-xl bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-60">{busy ? "Working…" : "Enable phone alerts"}</button>{enabled && <button type="button" onClick={sendTest} disabled={busy} className="ml-2 mt-4 rounded-xl border border-emerald-700 px-4 py-2 font-semibold text-emerald-700 disabled:opacity-60">Send test notification</button>}{message && <p role="status" className="mt-3 text-sm text-slate-600">{message}</p>}</div></div></section>;
}
