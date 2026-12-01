import type { Metadata } from "next";
import RequestsView from "@/app/components/dashboard/RequestsView";

export const metadata: Metadata = { title: "Pedidos" };

export default function PedidosPage() {
  return <RequestsView />;
}
