import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PhoneAlertsSetup from "@/components/v2/notifications/PhoneAlertsSetup";

export default function PhoneAlertsPage() {
  return <div className="mx-auto max-w-3xl space-y-6"><Link href="/dashboard-v2/settings" className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700"><ArrowLeft size={16} /> Back to settings</Link><PhoneAlertsSetup /></div>;
}
