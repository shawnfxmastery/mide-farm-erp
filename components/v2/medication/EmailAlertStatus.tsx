"use client";

import { useCallback, useEffect, useState } from "react";
import { MailCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Health = { last_check_at: string | null; last_accepted_at: string | null; pending_count: number; last_error: string | null };

export default function EmailAlertStatus() {
  const [health, setHealth] = useState<Health | null>(null);
  const [checkedAt, setCheckedAt] = useState(0);
  const [allowed, setAllowed] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const user = await supabase.auth.getUser();
    if (!user.data.user) { setAllowed(false); return; }
    const administrator = await supabase.from("farm_administrators").select("user_id").eq("user_id", user.data.user.id).maybeSingle();
    if (administrator.error || !administrator.data) { setAllowed(false); return; }
    setAllowed(true);
    const result = await supabase.from("farm_notification_health").select("last_check_at,last_accepted_at,pending_count,last_error").eq("id",1).single();
    if (result.error) setError(result.error.message); else { setHealth(result.data as Health); setCheckedAt(Date.now()); setError(""); }
  }, []);
  useEffect(() => { void Promise.resolve().then(load); const timer = window.setInterval(() => void load(), 60000); return () => window.clearInterval(timer); }, [load]);
  const recent = health?.last_check_at && checkedAt - new Date(health.last_check_at).getTime() < 10 * 60 * 1000;
  const time = (value: string) => new Date(value).toLocaleString("en-GB", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" });
  if (!allowed) return null;
  return <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"><h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><MailCheck className="text-emerald-700" /> Email alerts</h2><p className="mt-1 text-sm text-slate-500">Alerts go to contactus@midesfarm.com. Low feed: 10 bags or fewer.</p>
    {error ? <p role="alert" className="mt-3 text-sm text-red-700">Unable to check alert status.</p> : !health ? <p className="mt-3 text-sm text-slate-500">Checking alert status...</p> : <div className="mt-3 space-y-1 text-sm"><p className={recent && !health.last_error ? "font-semibold text-emerald-700" : "font-semibold text-amber-700"}>{recent && !health.last_error ? "Alert service is running" : "Alert service needs attention"}</p><p className="text-slate-600">{health.last_check_at ? `Last checked: ${time(health.last_check_at)} Nigeria time` : "The alert service has not run yet."}</p><p className="text-slate-600">{health.last_accepted_at ? `Last email accepted by mail server: ${time(health.last_accepted_at)}` : "No email has been accepted yet."}</p><p className="text-slate-600">Waiting to send: {health.pending_count}</p>{health.last_error && <p className="text-red-700">{health.last_error}</p>}</div>}
  </section>;
}
