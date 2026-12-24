"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import FarmPageHeader from "@/components/v2/ui/FarmPageHeader";
import { getTodayNigeria } from "@/lib/date";
import { existingProjectName } from "@/lib/capitalProjects";
import { supabase } from "@/lib/supabase";

type Entry = {
  id: number;
  date: string;
  project: string;
  description: string;
  funding_source: "farm" | "personal";
  total_cost: number;
  amount_paid: number;
  notes: string | null;
};

type Form = Omit<Entry, "id" | "total_cost" | "amount_paid" | "notes"> & {
  total_cost: string;
  amount_paid: string;
  notes: string;
};

const emptyForm = (): Form => ({ date: getTodayNigeria() < "2027-01-01" ? "2027-01-01" : getTodayNigeria(), project: "", description: "", funding_source: "farm", total_cost: "", amount_paid: "", notes: "" });
const money = (amount: number) => `₦${amount.toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
const fieldClass = "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

export default function CapitalExpenditurePage() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [form, setForm] = useState<Form>(emptyForm);
  const [editing, setEditing] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [addingProject, setAddingProject] = useState(false);

  const load = useCallback(async () => {
    const all: Entry[] = [];
    for (let offset = 0; ; offset += 500) {
      const result = await supabase.from("capital_expenditures").select("*").order("date", { ascending: false }).order("id", { ascending: false }).range(offset, offset + 499);
      if (result.error) { setError(result.error.message); setLoading(false); return; }
      const page = (result.data ?? []) as Entry[];
      all.push(...page);
      if (page.length < 500) break;
    }
    setEntries(all); setError("");
    setLoading(false);
  }, []);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  function update<K extends keyof Form>(key: K, value: Form[K]) { setForm((current) => ({ ...current, [key]: value })); }
  function closeForm() { setShowForm(false); setEditing(null); setAddingProject(false); setForm(emptyForm()); }
  function edit(entry: Entry) {
    setForm({ ...entry, project: entry.project.trim(), total_cost: String(entry.total_cost), amount_paid: String(entry.amount_paid), notes: entry.notes ?? "" });
    setAddingProject(false);
    setEditing(entry.id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const total = Number(form.total_cost);
    const paid = Number(form.amount_paid);
    if (!form.date || !form.project.trim() || !form.description.trim() || !Number.isFinite(total) || total <= 0 || !Number.isFinite(paid) || paid < 0 || paid > total) {
      toast.error("Enter a project, description and valid amounts. Amount paid cannot exceed total cost.");
      return;
    }
    const project = existingProjectName(entries.map((entry) => entry.project), form.project);
    const payload = { date: form.date, project, description: form.description.trim(), funding_source: form.funding_source, total_cost: total, amount_paid: paid, notes: form.notes.trim() || null };
    setSaving(true);
    const result = editing === null
      ? await supabase.from("capital_expenditures").insert(payload)
      : await supabase.from("capital_expenditures").update(payload).eq("id", editing).select("id").single();
    setSaving(false);
    if (result.error) { toast.error(result.error.message); return; }
    toast.success(editing === null ? "Capital expenditure recorded." : "Capital expenditure updated.");
    closeForm();
    await load();
  }

  const totals = entries.reduce((sum, entry) => {
    const cost = Number(entry.total_cost);
    const paid = Number(entry.amount_paid);
    sum.cost += cost; sum.paid += paid; sum.outstanding += cost - paid;
    if (entry.funding_source === "farm") sum.farm += paid; else sum.personal += paid;
    return sum;
  }, { cost: 0, paid: 0, outstanding: 0, farm: 0, personal: 0 });
  const projects = entries.reduce<Record<string, { cost: number; paid: number }>>((all, entry) => {
    const name = entry.project.trim();
    const project = all[name] ?? { cost: 0, paid: 0 };
    project.cost += Number(entry.total_cost);
    project.paid += Number(entry.amount_paid);
    all[name] = project;
    return all;
  }, Object.create(null) as Record<string, { cost: number; paid: number }>);
  const projectNames = Object.keys(projects).sort((a, b) => a.localeCompare(b));

  return <div className="mx-auto max-w-7xl space-y-6">
    <FarmPageHeader title="Capital Expenditure" description="Track construction and equipment separately from everyday farm expenses." icon={<Building2 size={22} />} actions={<button type="button" onClick={() => { if (showForm) closeForm(); else setShowForm(true); }} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800">{showForm ? <X size={18} /> : <Plus size={18} />}{showForm ? "Close" : "Record spending"}</button>} />
    <p className="rounded-2xl border border-emerald-100 bg-emerald-50 px-5 py-4 text-sm leading-6 text-emerald-900">For new construction spending. Farm-funded amounts show money paid from the existing farm; personal amounts are tracked separately. These records do not change your Expenses page or its totals.</p>
    {showForm && <form onSubmit={save} className="grid gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-2">
      <div className="md:col-span-2"><h2 className="text-lg font-bold text-slate-900">{editing === null ? "Record capital spending" : "Edit capital spending"}</h2><p className="mt-1 text-sm text-slate-500">For a cost funded from both sources, record a separate entry for each source.</p></div>
      <label className="text-sm font-semibold text-slate-700">Date<input className={fieldClass} type="date" required value={form.date} onChange={(e) => update("date", e.target.value)} /></label>
      <div className="text-sm font-semibold text-slate-700">
        {addingProject || projectNames.length === 0 ? <>
          <label htmlFor="capital-new-project">New project name</label>
          <input id="capital-new-project" className={fieldClass} required maxLength={150} placeholder="e.g. 10,500-layer house" value={form.project} onChange={(e) => update("project", e.target.value)} />
          {projectNames.length > 0 && <button type="button" className="mt-2 text-sm font-semibold text-emerald-700 underline" onClick={() => { setAddingProject(false); update("project", ""); }}>Choose an existing project</button>}
        </> : <>
          <label htmlFor="capital-project">Project</label>
          <select id="capital-project" className={fieldClass} required value={form.project} onChange={(e) => update("project", e.target.value)}><option value="">Select a project</option>{projectNames.map((name) => <option key={name} value={name}>{name}</option>)}</select>
          <button type="button" className="mt-2 text-sm font-semibold text-emerald-700 underline" onClick={() => { setAddingProject(true); update("project", ""); }}>+ Add a new project</button>
        </>}
      </div>
      <label className="text-sm font-semibold text-slate-700">Work or item<input className={fieldClass} required maxLength={250} placeholder="e.g. Foundation materials" value={form.description} onChange={(e) => update("description", e.target.value)} /></label>
      <label className="text-sm font-semibold text-slate-700">Funding source<select className={fieldClass} value={form.funding_source} onChange={(e) => update("funding_source", e.target.value as Form["funding_source"])}><option value="farm">Farm funds (2,000-layer operation)</option><option value="personal">Personal funds</option></select></label>
      <label className="text-sm font-semibold text-slate-700">Total cost (₦)<input className={fieldClass} type="number" min="0.01" step="0.01" required value={form.total_cost} onChange={(e) => update("total_cost", e.target.value)} /></label>
      <label className="text-sm font-semibold text-slate-700">Amount paid (₦)<input className={fieldClass} type="number" min="0" step="0.01" required value={form.amount_paid} onChange={(e) => update("amount_paid", e.target.value)} /><span className="mt-1 block font-normal text-slate-500">Enter 0 if nothing has been paid yet.</span></label>
      <label className="text-sm font-semibold text-slate-700 md:col-span-2">Notes (optional)<textarea className={fieldClass} rows={3} value={form.notes} onChange={(e) => update("notes", e.target.value)} /></label>
      <p className="text-sm text-slate-500 md:col-span-2">For another payment toward an existing item, edit that item’s amount paid. Add a new entry for a different cost.</p>
      <div className="flex flex-wrap gap-3 md:col-span-2"><button disabled={saving || loading || Boolean(error)} className="rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800 disabled:opacity-60">{saving ? "Saving..." : editing === null ? "Save expenditure" : "Save changes"}</button><button type="button" onClick={closeForm} className="rounded-xl border border-slate-300 px-5 py-3 font-semibold text-slate-700">Cancel</button></div>
    </form>}
    {error && <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800">Could not load capital expenditure: {error} <button className="underline" onClick={() => void load()}>Try again</button></div>}
    {loading ? <p className="p-5 text-slate-500">Loading capital expenditure...</p> : !error && <>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{[["Total project costs", totals.cost], ["Total paid", totals.paid], ["Outstanding", totals.outstanding], ["Farm funds paid", totals.farm], ["Personal funds paid", totals.personal]].map(([label, value]) => <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-xl font-bold text-slate-900">{money(Number(value))}</p></div>)}</section>
      {entries.length > 0 && <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"><h2 className="text-lg font-bold text-slate-900">By project</h2><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(projects).sort(([a], [b]) => a.localeCompare(b)).map(([name, project]) => <div key={name} className="rounded-2xl bg-slate-50 p-4"><h3 className="font-semibold text-slate-900">{name}</h3><p className="mt-2 text-sm text-slate-600">Cost {money(project.cost)} · Paid {money(project.paid)}</p><p className="mt-1 text-sm text-slate-500">Outstanding {money(project.cost - project.paid)}</p></div>)}</div><p className="mt-3 text-xs text-slate-500">Choose an existing project when recording related spending.</p></section>}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"><h2 className="text-xl font-bold text-slate-900">Construction spending</h2><p className="mt-1 text-sm text-slate-500">Each entry is recorded once; outstanding is total cost less amount paid.</p>
        {entries.length === 0 ? <p className="py-12 text-center text-slate-500">No capital expenditure recorded yet. Add your first entry when work begins.</p> : <div className="mt-5 space-y-3">{entries.map((entry) => <article key={entry.id} className="rounded-2xl border border-slate-200 p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-bold text-slate-900">{entry.project}</p><p className="mt-1 text-sm text-slate-600">{entry.description}</p><p className="mt-1 text-xs text-slate-500">{entry.date} · {entry.funding_source === "farm" ? "Farm funds" : "Personal funds"}</p></div><button type="button" onClick={() => edit(entry)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"><Pencil size={15} /> Edit</button></div><div className="mt-4 grid grid-cols-1 gap-2 text-sm sm:grid-cols-3"><p className="text-slate-500">Cost <strong className="ml-1 text-slate-900">{money(Number(entry.total_cost))}</strong></p><p className="text-slate-500">Paid <strong className="ml-1 text-slate-900">{money(Number(entry.amount_paid))}</strong></p><p className="text-slate-500">Outstanding <strong className="ml-1 text-slate-900">{money(Number(entry.total_cost) - Number(entry.amount_paid))}</strong></p></div>{entry.notes && <p className="mt-3 text-sm text-slate-500">{entry.notes}</p>}</article>)}</div>}
      </section>
    </>}
  </div>;
}
