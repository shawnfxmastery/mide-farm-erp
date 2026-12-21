import FarmPageHeader from "@/components/v2/ui/FarmPageHeader";
import { Wheat } from "lucide-react";

export default function FeedHeader() {
  return <FarmPageHeader title="Feed Management" description="Manage feed purchases, usage and inventory." icon={<Wheat size={22} />} />;
}
