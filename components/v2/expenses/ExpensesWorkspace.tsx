"use client";

import { useState } from "react";
import { Calendar } from "lucide-react";
import { getDateRange, type ReportDateRange, type ReportPeriod } from "@/lib/services/reports";
import ExpensesHeader from "./ExpensesHeader";
import ExpensesOverviewCard from "./ExpensesOverviewCard";
import ExpenseActions from "./ExpenseActions";
import ExpensesList from "./ExpensesList";

export default function ExpensesWorkspace() {
  const [period, setPeriod] = useState<ReportPeriod>("month");
  const [dateRange, setDateRange] = useState<ReportDateRange>(() => getDateRange("month"));

  function choosePeriod(nextPeriod: Exclude<ReportPeriod, "custom">) {
    setPeriod(nextPeriod);
    setDateRange(getDateRange(nextPeriod));
  }

  function updateDateRange(field: keyof ReportDateRange, value: string) {
    setPeriod("custom");
    setDateRange((current) => ({ ...current, [field]: value }));
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <ExpensesHeader />

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <Calendar className="text-slate-500" size={20} />
          {[
            { label: "Today", value: "today" },
            { label: "Week", value: "week" },
            { label: "Month", value: "month" },
            { label: "Year", value: "year" },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => choosePeriod(item.value as Exclude<ReportPeriod, "custom">)}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                period === item.value
                  ? "bg-emerald-700 text-white"
                  : "border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">
            From
            <input type="date" value={dateRange.startDate} max={dateRange.endDate} onChange={(event) => updateDateRange("startDate", event.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            To
            <input type="date" value={dateRange.endDate} min={dateRange.startDate} onChange={(event) => updateDateRange("endDate", event.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" />
          </label>
        </div>
      </section>

      <ExpensesOverviewCard dateRange={dateRange} />
      <ExpenseActions dateRange={dateRange} />
      <ExpensesList dateRange={dateRange} />
    </div>
  );
}
