"use client";

import { useState } from "react";
import { FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { supabase } from "@/lib/supabase";
import type { ReportDateRange } from "@/lib/services/reports";

type Props = { dateRange: ReportDateRange };

export default function ExpenseActions({ dateRange }: Props) {
  const [exportingPdf, setExportingPdf] = useState(false);

  async function getExpenses() {
    const { data, error } = await supabase
      .from("expenses")
      .select("date, category, description, vendor, amount")
      .gte("date", dateRange.startDate)
      .lte("date", dateRange.endDate)
      .order("date", { ascending: false });
    if (error) throw error;
    return data ?? [];
  }

  async function exportExcel() {
    try {
      const expenses = await getExpenses();
      const rows = [
        ["Date", "Category", "Description", "Vendor", "Amount (NGN)"],
        ...expenses.map((expense) => [expense.date, expense.category, expense.description || "", expense.vendor || "", Number(expense.amount ?? 0).toString()]),
      ];
      const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\n");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      link.download = `mide-farm-expenses-${dateRange.startDate}-to-${dateRange.endDate}.csv`;
      link.click();
      URL.revokeObjectURL(link.href);
      toast.success("Expense spreadsheet downloaded.");
    } catch (error: any) {
      toast.error(error.message || "Unable to export expense spreadsheet.");
    }
  }

  async function exportPdf() {
    setExportingPdf(true);
    try {
      const expenses = await getExpenses();
      const total = expenses.reduce((sum, expense) => sum + Number(expense.amount ?? 0), 0);
      const document = new jsPDF({ unit: "mm", format: "a4" });
      document.setFillColor(22, 101, 52);
      document.rect(0, 0, 210, 35, "F");
      document.setTextColor(255, 255, 255);
      document.setFontSize(20);
      document.text("Mide Farm ERP", 15, 15);
      document.setFontSize(11);
      document.text("Expense Report", 15, 24);
      document.text(`Period: ${dateRange.startDate} to ${dateRange.endDate}`, 15, 30);
      document.setTextColor(30, 41, 59);
      document.setFontSize(12);
      document.text(`Total expenses: NGN ${total.toLocaleString()}`, 15, 46);
      autoTable(document, {
        startY: 52,
        head: [["Date", "Category", "Description", "Vendor", "Amount (NGN)"]],
        body: expenses.map((expense) => [expense.date, expense.category, expense.description || "-", expense.vendor || "-", Number(expense.amount ?? 0).toLocaleString()]),
        theme: "grid",
        headStyles: { fillColor: [22, 101, 52], textColor: [255, 255, 255] },
        styles: { fontSize: 9, cellPadding: 3 },
      });
      document.save(`mide-farm-expenses-${dateRange.startDate}-to-${dateRange.endDate}.pdf`);
      toast.success("Expense PDF downloaded.");
    } catch (error: any) {
      toast.error(error.message || "Unable to export expense PDF.");
    } finally { setExportingPdf(false); }
  }

  return (
    <div className="flex flex-col gap-3 md:flex-row">
      <button
        onClick={exportExcel}
        className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-700 px-5 py-3 font-semibold text-emerald-700 transition hover:bg-emerald-50"
      >
        <FileSpreadsheet size={18} />
        Export Excel
      </button>

      <button
        onClick={exportPdf}
        disabled={exportingPdf}
        className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-500 px-5 py-3 font-semibold text-red-500 transition hover:bg-red-50 disabled:opacity-60"
      >
        <FileText size={18} />
        {exportingPdf ? "Preparing PDF..." : "Export PDF"}
      </button>
    </div>
  );
}
