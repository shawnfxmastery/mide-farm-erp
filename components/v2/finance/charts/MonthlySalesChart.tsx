"use client";

import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { supabase } from "@/lib/supabase";

type Data = {
  month: string;
  sales: number;
};

export default function MonthlySalesChart() {
  const [data, setData] = useState<Data[]>([]);

  useEffect(() => {
    async function loadChart() {
    const { data: sales } = await supabase
      .from("egg_sales")
      .select("date,total_amount");

    const map = new Map<string, number>();

    sales?.forEach((sale) => {
      if (!sale.date) return;
      const month = String(sale.date).slice(0, 7);

      map.set(
        month,
        (map.get(month) ?? 0) +
          Number(sale.total_amount)
      );
    });

    setData(
      Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b)).map(
        ([month, sales]) => ({
          month: new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" }),
          sales,
        })
      )
    );
    }
    void loadChart();
  }, []);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="mb-6 text-xl font-bold">
        Monthly Sales
      </h2>

      <div className="h-80">
        <ResponsiveContainer>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />

            <XAxis dataKey="month" />

            <YAxis width={64} tickFormatter={(value) => `₦${(value / 1000000).toLocaleString()}m`} />

            <Tooltip formatter={(value) => `₦${Number(value).toLocaleString()}`} />

            <Bar
              dataKey="sales"
              fill="#16a34a"
              radius={[8, 8, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
