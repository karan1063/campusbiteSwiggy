import { OrderDetailClient } from "@/features/student/components/OrderDetailClient";

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ placed?: string }>;
}

export default async function StudentOrderDetailPage({
  params,
  searchParams,
}: OrderDetailPageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  return <OrderDetailClient orderId={id} justPlaced={query.placed === "1"} />;
}
