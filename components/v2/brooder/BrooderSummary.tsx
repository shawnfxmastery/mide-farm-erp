"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { getTodayNigeria } from "@/lib/date";
import { supabase } from "@/lib/supabase";

type Day = { day: string; opening: number; deaths: number; culls: number; movements: number; closing: number; feed_kg: number; feed_unknown: number };
type Weighing = { id: number; weighing_date: string; sample_size: number; average_weight_g: number; target_weight_g: number | null; notes: string | null; voided_at: string | null; void_reason: string | null };
const control = "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900";
const dateAt = (date: string) => Date.parse(`${date}T00:00:00Z`);
const addDays = (date: string, days: number) => new Date(dateAt(date) + days * 86400000).toISOString().slice(0, 10);
const fmt = (n: number) => Number(n).toLocaleString("en-NG", { maximumFractionDigits: 2 });

export default function BrooderSummary({ batchId, arrival, supervisor, mode }: { batchId: number; arrival: string; supervisor: boolean; mode: "daily" | "weekly" }) {
  const today = getTodayNigeria();
  const [date, setDate] = useState(today);
  const [days, setDays] = useState<Day[]>([]);
  const [weighings, setWeighings] = useState<Weighing[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const inRange = date >= arrival && date <= today;
  const week = inRange ? Math.floor((dateAt(date) - dateAt(arrival)) / 86400000 / 7) + 1 : 0;
  const start = inRange && mode === "weekly" ? addDays(arrival, (week - 1) * 7) : date;
  const end = mode === "weekly" && inRange ? [addDays(start, 6), today].sort()[0] : date;

  const load = useCallback(async () => {
    if (!inRange) { setDays([]); setError("Choose a date from the actual arrival through today."); return; }
    const result = await supabase.rpc("brooder_daily_summary", { p_batch: batchId, p_start: start, p_end: end });
    if (result.error) { setError(result.error.message); setDays([]); return; }
    setDays((result.data ?? []) as Day[]); setError("");
  }, [batchId, start, end, inRange]);
  const loadWeighings = useCallback(async () => {
    if (mode !== "weekly" || !inRange) return;
    const result = await supabase.from("brooder_weighings").select("id,weighing_date,sample_size,average_weight_g,target_weight_g,notes,voided_at,void_reason").eq("batch_id", batchId).gte("weighing_date", start).lte("weighing_date", end).order("weighing_date", { ascending: false }).order("id", { ascending: false }).limit(100);
    if (result.error) { setError(result.error.message); return; }
    setWeighings((result.data ?? []) as Weighing[]);
  }, [batchId, mode, inRange, start, end]);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);
  useEffect(() => { void Promise.resolve().then(loadWeighings); }, [loadWeighings]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form);
    const weighingDate = String(data.get("weighing_date") || "");
    const sample = Number(data.get("sample_size")); const average = Number(data.get("average_weight_g"));
    const targetText = String(data.get("target_weight_g") || "").trim(); const target = targetText ? Number(targetText) : null;
    if (weighingDate < arrival || weighingDate > today || !Number.isSafeInteger(sample) || sample < 1 || !Number.isFinite(average) || average <= 0 || (target !== null && (!Number.isFinite(target) || target <= 0))) { toast.error("Check the date, sample size and weights."); return; }
    setSaving(true);
    const result = await supabase.from("brooder_weighings").insert({ batch_id: batchId, weighing_date: weighingDate, sample_size: sample, average_weight_g: average, target_weight_g: target, notes: String(data.get("notes") || "").trim() || null });
    setSaving(false);
    if (result.error) { toast.error(result.error.message); return; }
    form.reset(); setDate(weighingDate); toast.success("Weighing saved."); await loadWeighings();
  }
  async function voidWeighing(row: Weighing) {
    if (supervisor || saving || row.voided_at) return;
    const reason = window.prompt("Why is this weighing incorrect? It will remain in the history marked as voided. Then you can record the correct weighing.");
    if (reason === null) return;
    if (!reason.trim() || reason.trim().length > 2000) { toast.error("Enter a reason of up to 2,000 characters."); return; }
    setSaving(true);
    const result = await supabase.from("brooder_weighings").update({ void_reason: reason.trim() }).eq("id", row.id).is("voided_at", null).select("id").single();
    setSaving(false);
    if (result.error) { toast.error(result.error.message); return; }
    toast.success("Weighing voided. You can now record the correct weighing."); await loadWeighings();
  }
  const invalid = days.some((d) => Number(d.opening) < 0 || Number(d.closing) < 0);
  const deaths = days.reduce((sum, d) => sum + Number(d.deaths), 0);
  const kg = days.reduce((sum, d) => sum + Number(d.feed_kg), 0);
  const unknown = days.reduce((sum, d) => sum + Number(d.feed_unknown), 0);
  const opening = days.length ? Number(days[0].opening) : null;
  const closing = days.length ? Number(days[days.length - 1].closing) : null;
  const sampleRows = weighings.filter((row) => row.weighing_date >= start && row.weighing_date <= end);
  return <div className="space-y-5">
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-bold">{mode === "daily" ? "Daily opening and closing stock" : "Weekly growth and summary"}</h2>
      <label className="mt-4 block max-w-sm text-sm font-semibold">{mode === "daily" ? "Choose a date" : "Choose a date in the week"}<input className={control} type="date" min={arrival} max={today} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      {mode === "weekly" && inRange && <p className="mt-3 text-sm text-slate-600">Week {week}: {start} to {end}{end === today && addDays(start, 6) > today ? " (week in progress)" : ""}. Weeks start on the actual arrival date.</p>}
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {invalid ? <p role="alert" className="mt-4 text-red-700">Stock history is inconsistent for this period. Ask the owner to review backdated entries and corrections before relying on these totals.</p> : opening !== null && closing !== null && <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Opening stock" value={`${fmt(opening)} birds`} /><Stat label="Mortality" value={`${fmt(deaths)} birds`} /><Stat label="Culls" value={`${fmt(days.reduce((n,d) => n + Number(d.culls),0))} birds`} /><Stat label="Closing stock" value={`${fmt(closing)} birds`} />
        {mode === "weekly" && <><Stat label="Recorded feed" value={unknown ? `${fmt(kg)} kg known; ${unknown} bag size(s) missing` : `${fmt(kg)} kg`} /><Stat label="Mortality rate" value={opening > 0 ? `${fmt(deaths / opening * 100)}% of opening stock` : "Not available"} /></>}
      </div>}
      <p className="mt-3 text-xs text-slate-500">Closing stock includes recorded deaths, culls, sales, transfers and count corrections. Voided daily updates are excluded. Feed totals only include recorded feed; missing bag sizes are never guessed.</p>
    </section>
    {mode === "weekly" && <><form onSubmit={save} className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-bold">Record sample weighing</h2><div className="mt-4 grid gap-4 sm:grid-cols-2">
      <Field label="Weighing date"><input name="weighing_date" type="date" defaultValue={today} min={arrival} max={today} required className={control} /></Field>
      <Field label="Number of birds weighed"><input name="sample_size" type="number" min="1" step="1" required className={control} /></Field>
      <Field label="Average weight per bird (g)"><input name="average_weight_g" type="number" min="0.01" step="0.01" required className={control} /></Field>
      <Field label="Target weight (g, optional)"><input name="target_weight_g" type="number" min="0.01" step="0.01" className={control} /></Field>
      <Field label="Notes (optional)"><textarea name="notes" maxLength={2000} rows={2} className={control} /></Field></div>
      <button disabled={saving} className="mt-4 rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white disabled:opacity-60">{saving ? "Saving..." : "Save weighing"}</button></form>
      <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-bold">{supervisor ? "My weighings this week" : "Weighings this week"}</h2><p className="mt-1 text-sm text-slate-500">Targets remain blank unless entered. {supervisor ? "Ask the owner to correct an incorrect weighing." : "To correct a weighing, void the incorrect entry and record the correct details above."}</p>{sampleRows.length === 0 ? <p className="mt-4 text-sm text-slate-500">No weighings recorded for this week.</p> : <div className="mt-4 space-y-3">{sampleRows.map((row) => <article key={row.id} className="rounded-xl bg-slate-50 p-4 text-sm"><p className="font-bold">{row.weighing_date} {row.voided_at && <span className="text-red-700">· Voided</span>}</p><p>Sample: {fmt(row.sample_size)} birds · Average: {fmt(row.average_weight_g)} g</p><p>Target: {row.target_weight_g === null ? "Not provided" : `${fmt(row.target_weight_g)} g`}</p>{row.notes && <p>{row.notes}</p>}{row.voided_at && <p className="mt-2 text-red-700">Reason: {row.void_reason}</p>}{!supervisor && !row.voided_at && <button type="button" disabled={saving} onClick={() => void voidWeighing(row)} className="mt-3 font-semibold text-red-700 underline disabled:opacity-60">Void incorrect weighing</button>}</article>)}</div>}</section></>}
  </div>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block text-sm font-semibold text-slate-700">{label}{children}</label>; }
function Stat({ label, value }: { label: string; value: string }) { return <div className="rounded-xl bg-slate-50 p-4"><p className="text-slate-500">{label}</p><p className="mt-1 font-bold">{value}</p></div>; }
