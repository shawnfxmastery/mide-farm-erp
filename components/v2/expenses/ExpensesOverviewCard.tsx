"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { ReportDateRange } from "@/lib/services/reports";

type Props = { dateRange: ReportDateRange };

export default function ExpensesOverviewCard({ dateRange }: Props) {
  const [total, setTotal] = useState(0);
  const [records, setRecords] = useState(0);
  const [average, setAverage] = useState(0);
  const [topCategory, setTopCategory] = useState("–");

  useEffect(() => {
    loadOverview();
  }, [dateRange]);

  async function loadOverview() {
    const { data, error } = await supabase
      .from("expenses")
      .select("date,category,amount")
      .gte("date", dateRange.startDate)
      .lte("date", dateRange.endDate);

    if (error || !data) return;

    setRecords(data.length);
    const periodTotal = data.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
    const categoryTotals = data.reduce<Record<string, number>>((totals, expense) => {
      totals[expense.category || "Other"] = (totals[expense.category || "Other"] || 0) + Number(expense.amount || 0);
      return totals;
    }, {});
    const largestCategory = Object.entries(categoryTotals).sort(([, first], [, second]) => second - first)[0]?.[0] || "–";

    setTotal(periodTotal);
    setAverage(data.length > 0 ? periodTotal / data.length : 0);
    setTopCategory(largestCategory);
  }

  const cards = [
    {
      title: "Selected Period",
      value: `₦${total.toLocaleString()}`,
      bg: "bg-slate-900 text-white",
    },
    {
      title: "Average Expense",
      value: `₦${Math.round(average).toLocaleString()}`,
      bg: "bg-white",
    },
    {
      title: "Largest Category",
      value: topCategory,
      bg: "bg-white",
    },
    {
      title: "Records",
      value: records.toLocaleString(),
      bg: "bg-white",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.title}
          className={`rounded-2xl border border-slate-200 ${card.bg} p-5 shadow-sm`}
        >
          <p className={`text-sm font-medium ${card.bg.includes("slate-900") ? "text-slate-300" : "text-slate-500"}`}>
            {card.title}
          </p>

          <h2 className={`mt-2 text-2xl font-semibold tracking-tight ${card.bg.includes("slate-900") ? "text-white" : "text-slate-900"}`}>
            {card.value}
          </h2>
        </div>
      ))}
    </div>
  );
}
