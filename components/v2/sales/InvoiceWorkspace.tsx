"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, Printer } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";

type Sale = {
  id: number;
  date: string | null;
  customer: string | null;
  crates: number | null;
  price_per_crate: number | null;
  total_amount: number | null;
  amount_paid: number | null;
  balance: number | null;
  payment_status: string | null;
  payment_method: string | null;
  notes: string | null;
};

const money = (value: number | null) => `₦${Number(value ?? 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function InvoiceWorkspace({ saleId }: { saleId: number }) {
  const [sale, setSale] = useState<Sale | null>(null);
  const [payment, setPayment] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadSale() {
    const { data, error } = await supabase.from("egg_sales").select("*").eq("id", saleId).single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setSale(data as Sale);
    setPayment(String(data.amount_paid ?? 0));
  }

  useEffect(() => {
    // The data request is intentionally initiated when the invoice route opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadSale();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saleId]);

  const values = useMemo(() => {
    const total = Number(sale?.total_amount ?? 0);
    const paid = Math.max(0, Number(payment) || 0);
    return { total, paid: Math.min(total, paid), balance: Math.max(0, total - paid) };
  }, [sale, payment]);

  async function savePayment(markPaid = false) {
    if (!sale) return;
    const amountPaid = markPaid ? values.total : values.paid;
    setSaving(true);
    const balance = Math.max(0, values.total - amountPaid);
    const { error } = await supabase
      .from("egg_sales")
      .update({ amount_paid: amountPaid, balance, payment_status: balance === 0 ? "Paid" : "Owing" })
      .eq("id", sale.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(balance === 0 ? "Invoice marked as paid" : "Payment updated");
    loadSale();
  }

  if (!sale) return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Loading invoice…</div>;

  const invoiceNumber = `MFP-INV-${String(sale.id).padStart(6, "0")}`;
  const date = sale.date ? new Date(`${sale.date}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";
  const paid = Number(sale.amount_paid ?? 0);
  const balance = Number(sale.balance ?? values.total - paid);
  const isPaid = sale.payment_status === "Paid" || balance <= 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="print:hidden flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link href="/dashboard-v2/sales" className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-900"><ArrowLeft size={16} /> Back to sales</Link>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Invoice</h1>
          <p className="mt-1 text-sm text-slate-500">Review, print or update payment for this sale.</p>
        </div>
        <button onClick={() => window.print()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800"><Printer size={17} /> Print / Save PDF</button>
      </div>

      <section id="invoice-print" className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <header className="flex flex-col justify-between gap-8 border-b border-emerald-800/20 pb-7 sm:flex-row">
          <div className="flex gap-4">
            <Image src="/logo.png" alt="Mide's Farm and Poultry" width={86} height={86} className="h-[86px] w-[86px] rounded-2xl object-contain" priority />
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-emerald-950">MIDE&apos;S FARM &amp; POULTRY</h2>
              <p className="mt-2 max-w-sm text-xs leading-5 text-slate-600">At Ogbe / Onidundu Road, Ogbe Odujoko Village, Kobape, Obafemi, Owode, Ogun State, Nigeria</p>
              <p className="mt-1 text-xs font-semibold text-emerald-800">contactus@midesfarm.com</p>
              <p className="mt-1 text-xs font-semibold text-emerald-800">+234 911 888 1885</p>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-3xl font-extrabold tracking-[0.12em] text-emerald-900">INVOICE</p>
            <p className="mt-3 text-xs text-slate-500">Invoice number</p>
            <p className="font-mono text-sm font-bold text-slate-800">{invoiceNumber}</p>
            <p className="mt-2 text-sm text-slate-600">Issued: {date}</p>
          </div>
        </header>

        <div className="mt-7 grid gap-5 sm:grid-cols-[1fr_auto]">
          <div className="rounded-xl border-l-4 border-emerald-700 bg-emerald-50 px-5 py-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-800">Bill to</p>
            <p className="mt-2 text-lg font-bold text-slate-900">{sale.customer || "Walk-in customer"}</p>
          </div>
          <span className={`h-fit rounded-full px-4 py-2 text-sm font-bold ${isPaid ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{isPaid ? "PAID" : "PAYMENT OUTSTANDING"}</span>
        </div>

        <div className="mt-7 overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-emerald-800 text-left text-xs uppercase tracking-wide text-white"><tr><th className="px-4 py-4">Description</th><th className="px-4 py-4 text-right">Quantity</th><th className="px-4 py-4 text-right">Unit price</th><th className="px-4 py-4 text-right">Amount</th></tr></thead>
            <tbody><tr className="border-t border-slate-200"><td className="px-4 py-5 font-semibold text-slate-900">Fresh table eggs</td><td className="px-4 py-5 text-right text-slate-700">{sale.crates ?? 0} crates</td><td className="px-4 py-5 text-right text-slate-700">{money(sale.price_per_crate)}</td><td className="px-4 py-5 text-right font-bold text-slate-900">{money(sale.total_amount)}</td></tr></tbody>
          </table>
        </div>

        <div className="mt-6 ml-auto max-w-sm space-y-3 text-sm">
          <div className="flex justify-between text-slate-600"><span>Invoice total</span><span>{money(sale.total_amount)}</span></div>
          <div className="flex justify-between text-slate-600"><span>Total paid</span><span>{money(sale.amount_paid)}</span></div>
          <div className="flex justify-between border-t-2 border-emerald-800 pt-3 text-lg font-extrabold text-emerald-950"><span>Outstanding balance</span><span>{money(balance)}</span></div>
        </div>

        {sale.notes && <p className="mt-8 border-t border-slate-100 pt-5 text-sm text-slate-600"><span className="font-semibold text-slate-800">Note: </span>{sale.notes}</p>}
        <section className="mt-8 max-w-md overflow-hidden rounded-xl border border-emerald-900/15">
          <h3 className="bg-emerald-800 px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-white">Payment details</h3>
          <div className="space-y-1 bg-emerald-50 px-5 py-4 text-sm text-slate-700">
            <p><span className="font-semibold text-slate-900">Bank:</span> Moniepoint MFB</p>
            <p><span className="font-semibold text-slate-900">Account name:</span> Mides Farm &amp; Poultry Limited - Midesfarm</p>
            <p><span className="font-semibold text-slate-900">Account number:</span> 6810305091</p>
            <p className="pt-2 text-xs text-slate-500">Please quote {invoiceNumber} as your payment reference.</p>
          </div>
        </section>
        <footer className="mt-12 border-t border-slate-200 pt-6 text-center"><p className="text-xl font-serif italic text-emerald-800">Thank you for your patronage.</p><p className="mt-2 text-xs text-slate-500">This invoice is not proof of payment. Please quote {invoiceNumber} when making payment.</p></footer>
      </section>

      <section className="print:hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 text-emerald-700" /><div><h2 className="font-bold text-slate-900">Update payment status</h2><p className="mt-1 text-sm text-slate-500">Record the total amount received for this invoice. This does not alter the number of crates sold.</p></div></div>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row"><label className="flex-1"><span className="mb-2 block text-sm font-semibold text-slate-700">Total amount received (₦)</span><input type="number" min="0" max={values.total} value={payment} onChange={(event) => setPayment(event.target.value)} className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100" /></label><div className="flex items-end gap-3"><button disabled={saving} onClick={() => savePayment()} className="rounded-xl border border-emerald-200 px-5 py-3 font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50">Save payment</button><button disabled={saving || isPaid} onClick={() => savePayment(true)} className="rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">Mark fully paid</button></div></div>
      </section>

      <style jsx global>{`
        @page { size: A4 portrait; margin: 6mm; }
        @media print {
          html, body { width: 210mm; height: 297mm; background: #fff !important; }
          body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .print\\:hidden { display: none !important; }
          main > header { display: none !important; }
          main { width: auto !important; max-width: none !important; min-height: 0 !important; padding: 0 !important; }
          main > div { width: 100% !important; max-width: none !important; }
          #invoice-print {
            width: 198mm !important;
            max-width: 198mm !important;
            min-height: 285mm !important;
            border: 0 !important;
            box-shadow: none !important;
            padding: 0 !important;
            font-size: 10pt !important;
            display: flex !important;
            flex-direction: column !important;
          }
          #invoice-print header {
            display: grid !important;
            grid-template-columns: minmax(0, 1fr) auto !important;
            align-items: start !important;
            padding-bottom: 4mm !important;
          }
          #invoice-print header > div:last-child { grid-column: 2 !important; grid-row: 1 !important; text-align: right !important; }
          #invoice-print > section { width: 100% !important; max-width: none !important; }
          #invoice-print footer { margin-top: auto !important; padding-top: 5mm !important; }
          #invoice-print section,
          #invoice-print header,
          #invoice-print footer,
          #invoice-print table,
          #invoice-print .mt-7,
          #invoice-print .mt-8,
          #invoice-print .mt-12 {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          #invoice-print .mt-7 { margin-top: 4mm !important; }
          #invoice-print .mt-8 { margin-top: 4mm !important; }
          #invoice-print .mt-12 { margin-top: 6mm !important; }
          #invoice-print .p-6 { padding: 4mm !important; }
          #invoice-print .p-5 { padding: 3mm !important; }
          #invoice-print .py-5 { padding-top: 3mm !important; padding-bottom: 3mm !important; }
          #invoice-print .py-4 { padding-top: 2.5mm !important; padding-bottom: 2.5mm !important; }
          #invoice-print .py-3 { padding-top: 2mm !important; padding-bottom: 2mm !important; }
          #invoice-print img { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        }
      `}</style>
    </div>
  );
}
