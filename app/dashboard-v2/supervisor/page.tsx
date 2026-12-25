import Link from "next/link";
import { ArrowRight, Bird, Egg, Syringe, Wheat } from "lucide-react";
import FarmPageHeader from "@/components/v2/ui/FarmPageHeader";

export default function SupervisorPage() {
  const sections = [
    { title: "Production", description: "Record egg production and view your entries.", href: "/dashboard-v2/supervisor/production", Icon: Egg },
    { title: "Feed", description: "Record feed usage and view your entries.", href: "/dashboard-v2/supervisor/feed", Icon: Wheat },
    { title: "Medication", description: "Record treatments and manage the timetable.", href: "/dashboard-v2/supervisor/medication", Icon: Syringe },
    { title: "Brooder", description: "Record feed, medication and mortality for the new chicks.", href: "/dashboard-v2/supervisor/brooder", Icon: Bird },
  ];
  return <div className="mx-auto max-w-5xl space-y-6"><FarmPageHeader title="Supervisor workspace" description="Choose an area to record work or view its history." icon={<Egg size={22} />} /><div className="grid gap-4 md:grid-cols-3">{sections.map(({ title, description, href, Icon }) => <Link key={href} href={href} className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-emerald-300 hover:shadow-md"><span className="inline-flex rounded-2xl bg-emerald-50 p-3 text-emerald-700"><Icon size={24} /></span><h2 className="mt-5 text-xl font-bold text-slate-900">{title}</h2><p className="mt-2 min-h-12 text-sm leading-6 text-slate-500">{description}</p><span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">Open {title} <ArrowRight size={16} className="transition group-hover:translate-x-1" /></span></Link>)}</div></div>;
}
