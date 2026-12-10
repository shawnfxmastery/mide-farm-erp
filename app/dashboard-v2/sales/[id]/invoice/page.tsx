import InvoiceWorkspace from "@/components/v2/sales/InvoiceWorkspace";

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InvoiceWorkspace saleId={Number(id)} />;
}
