import type { ReactNode } from "react";

export default function FarmPageHeader({ title, description, icon, actions }: { title: string; description: string; icon: ReactNode; actions?: ReactNode }) {
  return (
    <header className="relative overflow-hidden rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm sm:p-8">
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-28 h-56 w-56 rounded-full bg-emerald-50" />
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">{icon}</div>
          <div>
            <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">Mide Farm · Farm management</p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
            <p className="mt-1.5 text-sm leading-6 text-slate-500 sm:text-base">{description}</p>
          </div>
        </div>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </div>
    </header>
  );
}
