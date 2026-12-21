import FarmPageHeader from "@/components/v2/ui/FarmPageHeader";
import { Wallet } from "lucide-react";

export default function ExpensesHeader() {
  return <FarmPageHeader title="Expenses" description="Track farm expenses and monitor spending." icon={<Wallet size={22} />} />;
}
