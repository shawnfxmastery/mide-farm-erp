"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";
import { toast } from "sonner";
import { getTodayNigeria } from "@/lib/date";
import { supabase } from "@/lib/supabase";

type Schedule = { id: number; medication_name: string; purpose: string; dosage: string | null; notes: string | null; start_date: string; time_of_day: string; recurrence: "once" | "daily" | "weekly" | "monthly"; end_date: string | null; active: boolean; created_by: string };
const field = "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

export default function MedicationSchedule() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [userId, setUserId] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [repeat, setRepeat] = useState("once");
  const load = useCallback(async () => {
    const [user, result] = await Promise.all([supabase.auth.getUser(), supabase.from("medication_schedules").select("*").eq("active",true).order("start_date").order("time_of_day")]);
    const currentUserId = user.data.user?.id ?? "";
    setUserId(currentUserId);
    if (currentUserId) {
      const [administrator, profile] = await Promise.all([supabase.from("farm_administrators").select("user_id").eq("user_id", currentUserId).maybeSingle(), supabase.from("profiles").select("role").eq("id", currentUserId).single()]);
      const hasAdminAccess = !!administrator.data && !administrator.error;
      setIsAdmin(hasAdminAccess);
      setAllowed(hasAdminAccess || (!profile.error && profile.data?.role === "supervisor"));
    } else setAllowed(false);
    if (result.error) setError(result.error.message); else { setSchedules((result.data ?? []) as Schedule[]); setError(""); }
    setLoading(false);
  }, []);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const value = (name: string) => String(values.get(name) ?? "").trim();
    const startDate = value("start_date"), time = value("time_of_day");
    if (!startDate || !time || new Date(`${startDate}T${time}:00+01:00`).getTime() <= Date.now()) { toast.error("Choose a future date and time (Nigeria time)."); return; }
    const endDate = value("end_date");
    if (endDate && endDate < startDate) { toast.error("The end date cannot be before the first date."); return; }
    setSaving(true);
    const result = await supabase.from("medication_schedules").insert({ medication_name: value("medication_name"), purpose: value("purpose"), dosage: value("dosage") || null, notes: value("notes") || null, start_date: startDate, time_of_day: time, recurrence: repeat, end_date: repeat === "once" ? null : endDate || null });
    setSaving(false);
    if (result.error) { toast.error(result.error.message); return; }
    toast.success("Medication timetable saved."); form.reset(); setRepeat("once"); setShow(false); await load();
  }
  async function stop(schedule: Schedule) {
    if (!window.confirm(`Stop future reminders for ${schedule.medication_name}?`)) return;
    const result = await supabase.from("medication_schedules").update({ active: false }).eq("id",schedule.id).select("id").single();
    if (result.error) { toast.error(result.error.message); return; }
    toast.success("Future reminders stopped."); await load();
  }
  if (allowed !== true) return null;
  return <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="flex items-center gap-2 text-xl font-bold text-slate-900"><CalendarClock className="text-emerald-700" /> Medication timetable</h2><p className="mt-1 text-sm text-slate-500">Times are in Nigeria time. The farm owner can check whether email reminders are active.</p></div><button type="button" onClick={() => setShow(!show)} className="rounded-xl bg-emerald-700 px-4 py-2.5 font-semibold text-white hover:bg-emerald-800">{show ? "Close" : "Add treatment"}</button></div>
    {show && <form onSubmit={save} className="mt-5 grid gap-4 rounded-2xl bg-slate-50 p-5 sm:grid-cols-2">
      <label className="text-sm font-semibold text-slate-700">Medication<input name="medication_name" required maxLength={150} className={field} /></label>
      <label className="text-sm font-semibold text-slate-700">Purpose<input name="purpose" required maxLength={250} className={field} /></label>
      <label className="text-sm font-semibold text-slate-700">First date<input name="start_date" type="date" min={getTodayNigeria()} required className={field} /></label>
      <label className="text-sm font-semibold text-slate-700">Time (Nigeria)<input name="time_of_day" type="time" required className={field} /></label>
      <label className="text-sm font-semibold text-slate-700">Repeat<select name="recurrence" value={repeat} onChange={(e) => setRepeat(e.target.value)} className={field}><option value="once">Once</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>
      {repeat !== "once" && <label className="text-sm font-semibold text-slate-700">End date (optional)<input name="end_date" type="date" min={getTodayNigeria()} className={field} /></label>}
      <label className="text-sm font-semibold text-slate-700">Dosage (optional)<input name="dosage" className={field} /></label>
      <label className="text-sm font-semibold text-slate-700">Notes (optional)<input name="notes" className={field} /></label>
      {repeat === "monthly" && <p className="text-xs text-slate-500 sm:col-span-2">Monthly reminders on the 29th, 30th or 31st are skipped in months without that date.</p>}
      <button disabled={saving} className="rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white disabled:opacity-60 sm:col-span-2">{saving ? "Saving..." : "Save timetable"}</button>
    </form>}
    {error ? <p role="alert" className="mt-5 text-sm text-red-700">Unable to load the timetable: {error}</p> : loading ? <p className="mt-5 text-sm text-slate-500">Loading timetable...</p> : schedules.length === 0 ? <p className="mt-5 rounded-2xl bg-slate-50 p-5 text-sm text-slate-500">No treatments scheduled yet.</p> : <div className="mt-5 space-y-3">{schedules.map((item) => <article key={item.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 p-4"><div><h3 className="font-semibold text-slate-900">{item.medication_name}</h3><p className="mt-1 text-sm text-slate-600">{item.purpose}{item.dosage ? ` · ${item.dosage}` : ""}</p><p className="mt-1 text-sm text-slate-500">From {item.start_date} at {item.time_of_day.slice(0,5)} · {item.recurrence}{item.end_date ? ` until ${item.end_date}` : ""}</p>{item.notes && <p className="mt-1 text-sm text-slate-500">{item.notes}</p>}</div>{(isAdmin || item.created_by === userId) && <button type="button" onClick={() => void stop(item)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Stop reminders</button>}</article>)}</div>}
  </section>;
}
