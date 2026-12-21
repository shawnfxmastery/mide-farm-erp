"use client";

import { DollarSign } from "lucide-react";
import FarmPageHeader from "@/components/v2/ui/FarmPageHeader";

export default function FinanceHeader() {
  return (
    <FarmPageHeader title="Financial overview" description="A clear view of sales, expenses and cash position." icon={<DollarSign size={22} />} actions={<span className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">All recorded transactions</span>} />
  );
}
