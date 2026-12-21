"use client";

import { useState } from "react";
import { Egg, Syringe, Wheat } from "lucide-react";
import { toast } from "sonner";
import FarmPageHeader from "@/components/v2/ui/FarmPageHeader";
import { getTodayNigeria } from "@/lib/date";
import { FEED_TYPES } from "@/lib/feedTypes";
import { supabase } from "@/lib/supabase";
import MedicationSchedule from "@/components/v2/medication/MedicationSchedule";

type Kind = "production" | "feed" | "medication";
const inputClass = "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

export default function SupervisorPage() {
  const [saving, setSaving] = useState<Kind | null>(null);
  async function submit(event: React.FormEvent<HTMLFormElement>, kind: Kind) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const text = (key: string) => String(values.get(key) ?? "").trim();
    const number = (key: string) => Number(text(key));
    let table: string;
    let payload: Record<string, string | number | null>;
    if (kind === "production") {
      table = "egg_production";
      payload = { date: text("date"), birds: number("birds"), crates: number("crates"), pieces: number("pieces"), broken_eggs: number("broken_eggs"), mortality: number("mortality"), note: text("notes") || null };
    } else if (kind === "feed") {
      table = "feed_usage";
      payload = { usage_date: text("date"), feed_type: text("feed_type"), birds_fed: number("birds_fed"), bags_used: number("bags_used"), notes: text("notes") || null };
      if (!FEED_TYPES.some((type) => type === payload.feed_type)) { toast.error("Choose a feed type."); return; }
    } else {
      table = "medication_records";
      payload = { date: text("date"), medication_name: text("medication_name"), purpose: text("purpose"), dosage: text("dosage") || null, quantity: text("quantity") || null, cost: number("cost"), notes: text("notes") || null };
    }
    setSaving(kind);
    const { error } = await supabase.from(table).insert(payload);
    setSaving(null);
    if (error) { toast.error(error.message); return; }
    form.reset();
    toast.success(kind === "production" ? "Production and inventory saved." : kind === "feed" ? "Feed usage saved." : "Medication saved.");
  }
  return <div className="mx-auto max-w-4xl space-y-6">
    <FarmPageHeader title="Supervisor workspace" description="Record daily production, feed usage and medication." icon={<Egg size={22} />} />
    <Form title="Record production" icon={<Egg className="text-emerald-700" />} kind="production" saving={saving} submit={submit}>
      <Field label="Date"><input name="date" type="date" defaultValue={getTodayNigeria()} required className={inputClass} /></Field>
      <Field label="Birds alive"><input name="birds" type="number" min="0" step="1" required className={inputClass} /></Field>
      <Field label="Crates"><input name="crates" type="number" min="0" step="1" required className={inputClass} /></Field>
      <Field label="Pieces (0–29)"><input name="pieces" type="number" min="0" max="29" step="1" defaultValue="0" required className={inputClass} /></Field>
      <Field label="Broken eggs"><input name="broken_eggs" type="number" min="0" step="1" defaultValue="0" required className={inputClass} /></Field>
      <Field label="Mortality"><input name="mortality" type="number" min="0" step="1" defaultValue="0" required className={inputClass} /></Field>
      <Field label="Notes"><textarea name="notes" className={inputClass} rows={2} /></Field>
    </Form>
    <Form title="Record feed usage" icon={<Wheat className="text-emerald-700" />} kind="feed" saving={saving} submit={submit}>
      <Field label="Date"><input name="date" type="date" defaultValue={getTodayNigeria()} required className={inputClass} /></Field>
      <Field label="Feed type"><select name="feed_type" required defaultValue="" className={inputClass}><option value="" disabled>Select feed type</option>{FEED_TYPES.map((type) => <option key={type}>{type}</option>)}</select></Field>
      <Field label="Birds fed"><input name="birds_fed" type="number" min="0" step="1" required className={inputClass} /></Field>
      <Field label="Bags used"><input name="bags_used" type="number" min="0.5" step="0.5" required placeholder="e.g. 8.5" className={inputClass} /></Field>
      <Field label="Notes"><textarea name="notes" className={inputClass} rows={2} /></Field>
    </Form>
    <MedicationSchedule />
    <Form title="Record medication" icon={<Syringe className="text-emerald-700" />} kind="medication" saving={saving} submit={submit}>
      <Field label="Date"><input name="date" type="date" defaultValue={getTodayNigeria()} required className={inputClass} /></Field>
      <Field label="Medication name"><input name="medication_name" required className={inputClass} /></Field>
      <Field label="Purpose or condition"><input name="purpose" required className={inputClass} /></Field>
      <Field label="Dosage"><input name="dosage" className={inputClass} /></Field>
      <Field label="Quantity used"><input name="quantity" className={inputClass} /></Field>
      <Field label="Cost (₦, optional)"><input name="cost" type="number" min="0" step="0.01" className={inputClass} /></Field>
      <Field label="Notes"><textarea name="notes" className={inputClass} rows={2} /></Field>
    </Form>
  </div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block text-sm font-semibold text-slate-700">{label}{children}</label>; }
function Form({ title, icon, kind, saving, submit, children }: { title: string; icon: React.ReactNode; kind: Kind; saving: Kind | null; submit: (event: React.FormEvent<HTMLFormElement>, kind: Kind) => void; children: React.ReactNode }) {
  return <form onSubmit={(event) => void submit(event, kind)} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"><h2 className="flex items-center gap-3 text-xl font-bold text-slate-900">{icon}{title}</h2><div className="mt-5 grid gap-4 sm:grid-cols-2">{children}</div><button disabled={saving !== null} className="mt-5 rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800 disabled:opacity-60">{saving === kind ? "Saving..." : "Save record"}</button></form>;
}
