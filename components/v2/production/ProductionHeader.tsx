import FarmPageHeader from "@/components/v2/ui/FarmPageHeader";
import { Egg } from "lucide-react";

export default function ProductionHeader() {
  return (
    <FarmPageHeader
      title="Production"
      description="Monitor and manage daily egg production."
      icon={<Egg size={22} />}
    />
  );
}
