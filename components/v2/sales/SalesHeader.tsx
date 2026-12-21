import FarmPageHeader from "@/components/v2/ui/FarmPageHeader";
import { ShoppingBasket } from "lucide-react";

export default function SalesHeader() {
  return (
    <FarmPageHeader
      title="Egg Sales"
      description="Manage egg sales, customer payments and revenue."
      icon={<ShoppingBasket size={22} />}
    />
  );
}
