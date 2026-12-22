"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Egg, Syringe, Wheat } from "lucide-react";
import { toast } from "sonner";
import FarmPageHeader from "@/components/v2/ui/FarmPageHeader";
import MedicationSchedule from "@/components/v2/medication/MedicationSchedule";
import { getTodayNigeria } from "@/lib/date";
import { FEED_TYPES } from "@/lib/feedTypes";
import { supabase } from "@/lib/supabase";

type Kind = "production" | "feed" | "medication";
type HistoryMode = "mine" | "earlier";
type RecordRow = Record<string, unknown> & { id: number };
const inputClass = "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";
const config = {
  production: { title: "Production", description: "Record egg production and review your entries.", table: "egg_production", date: "date", icon: Egg, select: "id,date,birds,crates,pieces,broken_eggs,mortality,note,created_by" },
  feed: { title: "Feed", description: "Record feed usage and review your entries.", table: "feed_usage", date: "usage_date", icon: Wheat, select: "id,usage_date,feed_type,birds_fed,bags_used,notes,created_by" },
  medication: { title: "Medication", description: "Record treatments, view history and manage the timetable.", table: "medication_records", date: "date", icon: Syringe, select: "id,date,medication_name,purpose,dosage,quantity,cost,notes,created_by" },
} as const;
const pageSize = 25;

export default function SupervisorSection({ kind }: { kind: Kind }) {
  const [saving, setSaving] = useState(false);
  const [historyMode, setHistoryMode] = useState<HistoryMode>("mine");
  const [entries, setEntries] = useState<RecordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const requestNumber = useRef(0);
  const section = config[kind];
  const Icon = section.icon;

  const loadHistory = useCallback(async (mode: HistoryMode, offset = 0) => {
    const request = ++requestNumber.current;
    setLoading(true);
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (!user || userError) {
      if (request === requestNumber.current) { setError("Please sign in again to view history."); setLoading(false); }
      return;
    }
    let query = supabase.from(section.table).select(section.select).order(section.date, { ascending: false }).order("id", { ascending: false }).range(offset, offset + pageSize - 1);
    query = mode === "mine" ? query.eq("created_by", user.id) : query.is("created_by", null);
    const result = await query;
    if (request !== requestNumber.current) return;
    if (result.error) { setError(result.error.message); setLoading(false); return; }
    const rows = (result.data ?? []) as unknown as RecordRow[];
    setEntries((current) => offset === 0 ? rows : [...current, ...rows]);
    setMore(rows.length === pageSize); setError(""); setLoading(false);
  }, [section]);
  useEffect(() => { const requestRef = requestNumber; void Promise.resolve().then(() => loadHistory(historyMode)); return () => { requestRef.current++; }; }, [historyMode, loadHistory]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const text = (key: string) => String(values.get(key) ?? "").trim();
    const number = (key: string) => Number(text(key));
    let payload: Record<string, string | number | null>;
    if (kind === "production") payload = { date: text("date"), birds: number("birds"), crates: number("crates"), pieces: number("pieces"), broken_eggs: number("broken_eggs"), mortality: number("mortality"), note: text("notes") || null };
    else if (kind === "feed") {
      payload = { usage_date: text("date"), feed_type: text("feed_type"), birds_fed: number("birds_fed"), bags_used: number("bags_used"), notes: text("notes") || null };
      if (!FEED_TYPES.some((type) => type === payload.feed_type)) { toast.error("Choose a feed type."); return; }
    } else payload = { date: text("date"), medication_name: text("medication_name"), purpose: text("purpose"), dosage: text("dosage") || null, quantity: text("quantity") || null, cost: number("cost"), notes: text("notes") || null };
    setSaving(true);
    const result = await supabase.from(section.table).insert(payload);
    setSaving(false);
    if (result.error) { toast.error(result.error.message); return; }
    form.reset();
    toast.success(kind === "production" ? "Production and inventory saved." : kind === "feed" ? "Feed usage saved." : "Medication saved.");
    if (historyMode === "mine") await loadHistory("mine"); else setHistoryMode("mine");
  }

  return <div className="mx-auto max-w-5xl space-y-6">
    <Link href="/dashboard-v2/supervisor" className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:underline"><ArrowLeft size={16} /> Supervisor workspace</Link>
    <FarmPageHeader title={section.title} description={section.description} icon={<Icon size={22} />} />
    {kind === "medication" && <MedicationSchedule />}
    <form onSubmit={submit} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"><h2 className="flex items-center gap-3 text-xl font-bold text-slate-900"><Icon className="text-emerald-700" />{kind === "feed" ? "Record feed usage" : `Record ${section.title.toLowerCase()}`}</h2><div className="mt-5 grid gap-4 sm:grid-cols-2">
      <Field label="Date"><input name="date" type="date" defaultValue={getTodayNigeria()} required className={inputClass} /></Field>
      {kind === "production" && <><Field label="Birds alive"><input name="birds" type="number" min="0" step="1" required className={inputClass} /></Field><Field label="Crates"><input name="crates" type="number" min="0" step="1" required className={inputClass} /></Field><Field label="Pieces (0–29)"><input name="pieces" type="number" min="0" max="29" step="1" defaultValue="0" required className={inputClass} /></Field><Field label="Broken eggs"><input name="broken_eggs" type="number" min="0" step="1" defaultValue="0" required className={inputClass} /></Field><Field label="Mortality"><input name="mortality" type="number" min="0" step="1" defaultValue="0" required className={inputClass} /></Field></>}
      {kind === "feed" && <><Field label="Feed type"><select name="feed_type" required defaultValue="" className={inputClass}><option value="" disabled>Select feed type</option>{FEED_TYPES.map((type) => <option key={type}>{type}</option>)}</select></Field><Field label="Birds fed"><input name="birds_fed" type="number" min="0" step="1" required className={inputClass} /></Field><Field label="Bags used"><input name="bags_used" type="number" min="0.5" step="0.5" required placeholder="e.g. 8.5" className={inputClass} /></Field></>}
      {kind === "medication" && <><Field label="Medication name"><input name="medication_name" required className={inputClass} /></Field><Field label="Purpose or condition"><input name="purpose" required className={inputClass} /></Field><Field label="Dosage"><input name="dosage" className={inputClass} /></Field><Field label="Quantity used"><input name="quantity" className={inputClass} /></Field><Field label="Cost (₦, optional)"><input name="cost" type="number" min="0" step="0.01" className={inputClass} /></Field></>}
      <Field label="Notes"><textarea name="notes" className={inputClass} rows={2} /></Field>
    </div><button disabled={saving} className="mt-5 rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800 disabled:opacity-60">{saving ? "Saving..." : "Save record"}</button></form>
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold text-slate-900">{section.title} history</h2><p className="mt-1 text-sm text-slate-500">Review records without changing them.</p></div><div className="flex flex-wrap gap-2">{([['mine','My records'],['earlier','Earlier farm records']] as const).map(([mode, label]) => <button key={mode} type="button" aria-pressed={historyMode === mode} onClick={() => { if (mode !== historyMode) { setEntries([]); setMore(false); setHistoryMode(mode); } }} className={`rounded-xl px-4 py-2 text-sm font-semibold ${historyMode === mode ? "bg-emerald-700 text-white" : "border border-slate-200 text-slate-600 hover:bg-slate-50"}`}>{label}</button>)}</div></div>
      {historyMode === "earlier" && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">These older farm records were saved before the app tracked who entered them, so they may have been entered by someone else.</p>}
      {error && <p role="alert" className="mt-4 text-sm text-red-700">Unable to load history: {error} <button type="button" onClick={() => void loadHistory(historyMode)} className="underline">Try again</button></p>}
      {!error && entries.length === 0 && !loading && <p className="mt-5 rounded-2xl bg-slate-50 p-5 text-sm text-slate-500">{historyMode === "mine" ? "No records entered by this account yet." : "No earlier unattributed records."}</p>}
      <div className="mt-4 space-y-3">{entries.map((entry) => <HistoryCard key={entry.id} kind={kind} entry={entry} />)}</div>
      {loading && <p className="mt-4 text-sm text-slate-500">Loading history...</p>}
      {more && !loading && !error && <button type="button" onClick={() => void loadHistory(historyMode, entries.length)} className="mt-4 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50">Load more</button>}
    </section>
  </div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block text-sm font-semibold text-slate-700">{label}{children}</label>; }
function HistoryCard({ kind, entry }: { kind: Kind; entry: RecordRow }) {
  const show = (key: string) => entry[key] == null || entry[key] === "" ? "—" : String(entry[key]);
  const rows = kind === "production" ? [["Crates", show("crates")], ["Pieces", show("pieces")], ["Birds alive", show("birds")], ["Broken eggs", show("broken_eggs")], ["Mortality", show("mortality")]] : kind === "feed" ? [["Feed type", show("feed_type")], ["Bags used", show("bags_used")], ["Birds fed", show("birds_fed")]] : [["Medication", show("medication_name")], ["Purpose", show("purpose")], ["Dosage", show("dosage")], ["Quantity", show("quantity")], ["Cost (₦)", entry.cost == null ? "—" : Number(entry.cost).toLocaleString("en-NG")]];
  const notes = kind === "production" ? entry.note : entry.notes;
  return <article className="rounded-2xl border border-slate-200 p-4 sm:p-5"><p className="font-bold text-slate-900">{show(kind === "feed" ? "usage_date" : "date")}</p><dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">{rows.map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt className="text-slate-500">{label}</dt><dd className="text-right font-semibold text-slate-900">{value}</dd></div>)}</dl>{typeof notes === "string" && notes.trim() && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">{notes}</p>}</article>;
}
