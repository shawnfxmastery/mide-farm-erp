"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bird } from "lucide-react";
import { toast } from "sonner";
import FarmPageHeader from "@/components/v2/ui/FarmPageHeader";
import { getTodayNigeria } from "@/lib/date";
import { supabase } from "@/lib/supabase";
import { validateBrooderRecord } from "@/lib/brooderRecords";

type Batch = { id: number; name: string; planned_count: number; expected_date: string | null; arrival_date: string | null; received_count: number | null; current_count: number | null };
type RecordRow = { id: number; record_date: string; mortality: number; feed_type: string | null; feed_bags: number | null; medication: string | null; medication_details: string | null; notes: string | null; voided_at: string | null; void_reason: string | null };
type Movement = { id: number; movement_date: string; kind: "sale" | "transfer" | "correction_add" | "correction_remove"; quantity: number; note: string | null };
const input = "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

export type BrooderSection = "overview" | "daily" | "history" | "movements";
const batchStorageKey = "mide-brooder-selected-batch";
function rememberedBatch(): number | null { try { const value = Number(sessionStorage.getItem(batchStorageKey)); return Number.isSafeInteger(value) && value > 0 ? value : null; } catch { return null; } }
function rememberBatch(id: number) { try { sessionStorage.setItem(batchStorageKey, String(id)); } catch { /* Selection remains visible for this page. */ } }

export default function BrooderWorkspace({ supervisor = false, section = "overview" }: { supervisor?: boolean; section?: BrooderSection }) {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [history, setHistory] = useState<RecordRow[]>([]);
  const [historyMore, setHistoryMore] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const historyRequest = useRef(0);
  const movementRequest = useRef(0);
  const selected = batches.find((batch) => batch.id === selectedId) ?? null;

  const loadBatches = useCallback(async () => {
    const result = await supabase.from("brooder_batches").select("id,name,planned_count,expected_date,arrival_date,received_count,current_count").order("id", { ascending: false });
    if (result.error) { setError(result.error.message); setLoading(false); return; }
    const rows = (result.data ?? []) as Batch[];
    const remembered = rememberedBatch();
    setBatches(rows); setSelectedId((id) => rows.some((batch) => batch.id === id) ? id : rows.some((batch) => batch.id === remembered) ? remembered : rows[0]?.id ?? null); setError(""); setLoading(false);
  }, []);
  const loadHistory = useCallback(async (id: number, offset = 0) => {
    const request = ++historyRequest.current;
    setHistoryLoading(true);
    const result = await supabase.from("brooder_records").select("id,record_date,mortality,feed_type,feed_bags,medication,medication_details,notes,voided_at,void_reason").eq("batch_id", id).order("record_date", { ascending: false }).order("id", { ascending: false }).range(offset, offset + 49);
    if (request !== historyRequest.current) return;
    setHistoryLoading(false);
    if (result.error) { setError(result.error.message); return; }
    const rows = (result.data ?? []) as RecordRow[];
    setHistory((current) => offset === 0 ? rows : [...current, ...rows]); setHistoryMore(rows.length === 50);
  }, []);
  const loadMovements = useCallback(async (id: number) => {
    const request = ++movementRequest.current;
    const result = await supabase.from("brooder_movements").select("id,movement_date,kind,quantity,note").eq("batch_id", id).order("movement_date", { ascending: false }).order("id", { ascending: false }).limit(100);
    if (request !== movementRequest.current) return;
    if (result.error) { setError(result.error.message); return; }
    setMovements((result.data ?? []) as Movement[]);
  }, []);
  useEffect(() => { void Promise.resolve().then(loadBatches); }, [loadBatches]);
  useEffect(() => { const requestRef = historyRequest; let cancelled = false; if (selectedId !== null) void Promise.resolve().then(() => { if (!cancelled) void loadHistory(selectedId); }); return () => { cancelled = true; requestRef.current++; }; }, [selectedId, loadHistory]);
  useEffect(() => { const requestRef = movementRequest; let cancelled = false; if (!supervisor && selectedId !== null) void Promise.resolve().then(() => { if (!cancelled) void loadMovements(selectedId); }); return () => { cancelled = true; requestRef.current++; }; }, [selectedId, supervisor, loadMovements]);

  async function createBatch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const values = new FormData(form);
    const name = String(values.get("name") ?? "").trim(); const count = Number(values.get("planned_count"));
    const expected = String(values.get("expected_date") ?? "");
    if (!name || !Number.isSafeInteger(count) || count < 1) { toast.error("Enter a project name and planned chick count."); return; }
    setSaving(true); const result = await supabase.from("brooder_batches").insert({ name, planned_count: count, expected_date: expected || null }).select("id").single(); setSaving(false);
    if (result.error) { toast.error(result.error.message); return; }
    form.reset(); rememberBatch(result.data.id); setSelectedId(result.data.id); toast.success("Brooder batch planned. Chicks are not counted as received yet."); await loadBatches();
  }
  async function recordArrival(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return;
    const form = event.currentTarget; const values = new FormData(form); const count = Number(values.get("received_count")); const date = String(values.get("arrival_date") ?? "");
    if (!date || !Number.isSafeInteger(count) || count < 1) { toast.error("Enter the arrival date and actual number received."); return; }
    setSaving(true); const result = await supabase.from("brooder_batches").update({ arrival_date: date, received_count: count }).eq("id", selected.id).is("arrival_date", null).select("id").single(); setSaving(false);
    if (result.error) { toast.error(result.error.message); return; }
    toast.success("Chick arrival recorded."); await loadBatches();
  }
  async function saveRecord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected?.arrival_date || selected.current_count === null) return;
    const form = event.currentTarget; const values = new FormData(form); const text = (key: string) => String(values.get(key) ?? "").trim();
    const record = { date: text("date"), mortality: Number(text("mortality") || 0), feedType: text("feed_type"), feedBags: text("feed_bags") ? Number(text("feed_bags")) : null, medication: text("medication"), medicationDetails: text("medication_details"), notes: text("notes") };
    const validation = validateBrooderRecord(record, selected.arrival_date, selected.current_count); if (validation) { toast.error(validation); return; }
    setSaving(true); const result = await supabase.from("brooder_records").insert({ batch_id: selected.id, record_date: record.date, mortality: record.mortality, feed_type: record.feedType || null, feed_bags: record.feedBags, medication: record.medication || null, medication_details: record.medicationDetails || null, notes: record.notes || null }); setSaving(false);
    if (result.error) { toast.error(result.error.message); return; }
    form.reset(); toast.success("Brooder update saved."); await Promise.all([loadBatches(), loadHistory(selected.id)]);
  }
  async function saveMovement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected?.arrival_date || selected.current_count === null || supervisor) return;
    const form = event.currentTarget; const values = new FormData(form); const kind = String(values.get("kind") ?? "");
    const date = String(values.get("date") ?? ""); const quantity = Number(values.get("quantity")); const note = String(values.get("note") ?? "").trim();
    if (!["sale", "transfer", "correction_add", "correction_remove"].includes(kind) || !date || !Number.isSafeInteger(quantity) || quantity < 1 || (kind.startsWith("correction_") && !note)) { toast.error("Enter a valid movement and a reason for any correction."); return; }
    setSaving(true); const result = await supabase.from("brooder_movements").insert({ batch_id: selected.id, movement_date: date, kind, quantity, note: note || null }); setSaving(false);
    if (result.error) { toast.error(result.error.message); return; }
    form.reset(); toast.success("Brooder movement saved."); await Promise.all([loadBatches(), loadMovements(selected.id)]);
  }
  async function voidRecord(record: RecordRow) {
    if (supervisor || !selected || saving) return;
    const reason = window.prompt("Why is this entry incorrect? It will remain in history as voided. Any mortality in it will be restored to the brooder count.");
    if (reason === null) return;
    if (!reason.trim()) { toast.error("Enter a reason for the correction."); return; }
    setSaving(true); const result = await supabase.from("brooder_records").update({ void_reason: reason.trim() }).eq("id", record.id).is("voided_at", null).select("id").single(); setSaving(false);
    if (result.error) { toast.error(result.error.message); return; }
    toast.success("Record voided. Its original details remain in history."); await Promise.all([loadBatches(), loadHistory(selected.id)]);
  }

  const base = supervisor ? "/dashboard-v2/supervisor/brooder" : "/dashboard-v2/brooder";
  const sections: { name: string; section: BrooderSection; href: string }[] = [{ name: "Overview", section: "overview", href: base }, { name: "Daily update", section: "daily", href: `${base}/daily` }, { name: "History", section: "history", href: `${base}/history` }, ...(!supervisor ? [{ name: "Bird movements", section: "movements" as const, href: `${base}/movements` }] : [])];
  return <div className="mx-auto max-w-5xl space-y-6">
    <FarmPageHeader title={section === "overview" ? "Brooder" : `Brooder · ${sections.find((item) => item.section === section)?.name ?? ""}`} description="Track the new chicks separately from the existing layer flock." icon={<Bird size={22} />} />
    <nav aria-label="Brooder sections" className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2">{sections.map((item) => <Link key={item.section} href={item.href} aria-current={section === item.section ? "page" : undefined} className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold ${section === item.section ? "bg-emerald-700 text-white" : "text-slate-600 hover:bg-emerald-50"}`}>{item.name}</Link>)}</nav>
    <p className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-900">Planned chicks are not counted as received until their actual arrival is recorded. Brooder feed and medication entries do not change the existing layer flock’s records.</p>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">Could not load brooder records: {error}</p>}
    {loading ? <p>Loading brooder...</p> : <>
      {!supervisor && section === "overview" && <details className="rounded-2xl border border-slate-200 bg-white p-5"><summary className="cursor-pointer font-bold">Plan a new batch</summary><form onSubmit={createBatch} className="mt-4 grid gap-4 sm:grid-cols-2"><Field label="Batch name"><input name="name" required maxLength={150} placeholder="e.g. New chicks" className={input} /></Field><Field label="Chicks expected"><input name="planned_count" required type="number" min="1" step="1" className={input} /></Field><Field label="Expected arrival date (optional)"><input name="expected_date" type="date" className={input} /></Field><div className="sm:col-span-2"><Button saving={saving}>Save planned batch</Button></div></form></details>}
      {batches.length === 0 ? <p className="rounded-2xl bg-white p-5">No batch has been planned yet. {supervisor ? "Ask the farm owner to create one." : "Use ‘Plan a new batch’ to get started."}</p> : <>
        <Field label="Brooder batch"><select className={input} value={selectedId ?? ""} onChange={(event) => { const id = Number(event.target.value); setHistory([]); setHistoryMore(false); setMovements([]); rememberBatch(id); setSelectedId(id); }}>{batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</select></Field>
        {selected && <>{section === "overview" && <section className="grid gap-3 sm:grid-cols-3">{[["Expected", selected.planned_count], ["Actually received", selected.received_count], ["Birds in brooder", selected.current_count]].map(([label, value]) => <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-xl font-bold">{value === null ? "Not received" : Number(value).toLocaleString()}</p></div>)}</section>}
          {!selected.arrival_date ? <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-bold">Awaiting arrival</h2><p className="mt-2 text-sm text-slate-600">{selected.expected_date ? `Expected ${selected.expected_date}. ` : ""}Daily records begin after the owner records the actual delivery{section !== "overview" ? " on the Overview page" : ""}.</p>{!supervisor && section === "overview" && <form onSubmit={recordArrival} className="mt-4 grid gap-4 sm:grid-cols-2"><Field label="Actual arrival date"><input name="arrival_date" type="date" required className={input} /></Field><Field label="Chicks actually received"><input name="received_count" type="number" min="1" step="1" required className={input} /></Field><div className="sm:col-span-2"><Button saving={saving}>Record arrival</Button></div></form>}</section> : <>
          {section === "daily" && <form onSubmit={saveRecord} className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-bold">Record brooder update</h2><div className="mt-4 grid gap-4 sm:grid-cols-2"><Field label="Date"><input name="date" type="date" defaultValue={getTodayNigeria()} required className={input} /></Field><Field label="Mortality"><input name="mortality" type="number" min="0" step="1" defaultValue="0" className={input} /></Field><Field label="Feed type"><input name="feed_type" maxLength={150} className={input} /></Field><Field label="Bags used"><input name="feed_bags" type="number" min="0.01" step="0.01" className={input} /></Field><Field label="Medication"><input name="medication" maxLength={150} className={input} /></Field><Field label="Medication details"><input name="medication_details" maxLength={500} className={input} /></Field><Field label="Notes"><textarea name="notes" maxLength={2000} rows={2} className={input} /></Field></div><div className="mt-4"><Button saving={saving}>Save update</Button></div></form>}
          {section === "history" && <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-bold">{supervisor ? "My brooder history" : "Brooder history"}</h2><p className="mt-1 text-sm text-slate-500">{supervisor ? "Ask the farm owner to correct an incorrect entry." : "Void an incorrect entry, then record the correct details."}</p>{history.length === 0 && !historyLoading ? <p className="mt-3 text-sm text-slate-500">No updates recorded yet.</p> : <div className="mt-4 space-y-3">{history.map((record) => <article key={record.id} className="rounded-xl bg-slate-50 p-4 text-sm"><p className="font-bold">{record.record_date} {record.voided_at && <span className="text-red-700">· Voided</span>}</p><p>Mortality: {record.mortality}</p>{record.feed_type && <p>Feed: {record.feed_type} · {record.feed_bags} bags</p>}{record.medication && <p>Medication: {record.medication}{record.medication_details ? ` · ${record.medication_details}` : ""}</p>}{record.notes && <p>{record.notes}</p>}{record.voided_at && <p className="mt-2 text-red-700">Reason: {record.void_reason}</p>}{!supervisor && !record.voided_at && <button type="button" disabled={saving} onClick={() => void voidRecord(record)} className="mt-3 font-semibold text-red-700 underline disabled:opacity-60">Void incorrect entry</button>}</article>)}</div>}{historyLoading && <p className="mt-3 text-sm text-slate-500">Loading history...</p>}{historyMore && !historyLoading && <button type="button" onClick={() => void loadHistory(selected.id, history.length)} className="mt-4 font-semibold text-emerald-700 underline">Load more</button>}</section>}
          {!supervisor && section === "movements" && <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-bold">Bird sales, transfers and count corrections</h2><p className="mt-2 text-sm text-slate-600">These entries adjust the brooder count only. They do not create sales revenue or add birds to a layer house.</p><form onSubmit={saveMovement} className="mt-4 grid gap-4 sm:grid-cols-2"><Field label="Date"><input name="date" type="date" required defaultValue={getTodayNigeria()} className={input} /></Field><Field label="Movement"><select name="kind" required defaultValue="" className={input}><option value="" disabled>Choose a movement</option><option value="sale">Birds sold</option><option value="transfer">Birds moved out</option><option value="correction_add">Correction: add birds</option><option value="correction_remove">Correction: remove birds</option></select></Field><Field label="Number of birds"><input name="quantity" type="number" min="1" step="1" required className={input} /></Field><Field label="Notes (required for corrections)"><input name="note" maxLength={2000} className={input} /></Field><div className="sm:col-span-2"><Button saving={saving}>Save movement</Button></div></form>{movements.length > 0 && <div className="mt-5 space-y-2">{movements.map((movement) => <article key={movement.id} className="rounded-xl bg-slate-50 p-4 text-sm"><p className="font-bold">{movement.movement_date} · {({ sale: "Birds sold", transfer: "Birds moved out", correction_add: "Correction: add birds", correction_remove: "Correction: remove birds" } as const)[movement.kind]}</p><p>{movement.quantity.toLocaleString()} birds</p>{movement.note && <p>{movement.note}</p>}</article>)}</div>}</section>}
          </>}
        </>}
      </>}
    </>}
  </div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block text-sm font-semibold text-slate-700">{label}{children}</label>; }
function Button({ saving, children }: { saving: boolean; children: React.ReactNode }) { return <button disabled={saving} className="rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white disabled:opacity-60">{saving ? "Saving..." : children}</button>; }
