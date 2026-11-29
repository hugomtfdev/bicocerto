"use client";

import { useParams } from "next/navigation";
import ServicePostDetail from "@/components/service-post-detail";
import ServicePostPage from "@/components/service-post-page";

export default function ServicePostDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <ServicePostPage title="Detalhes do pedido" back="/minhas-solicitacoes/publicacoes">
    <ServicePostDetail id={id} />
  </ServicePostPage>;
}
