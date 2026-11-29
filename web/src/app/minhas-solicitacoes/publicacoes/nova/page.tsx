"use client";

import { useRouter } from "next/navigation";
import ServicePostForm from "@/components/service-post-form";
import ServicePostPage from "@/components/service-post-page";

export default function NewServicePostPage() {
  const router = useRouter();
  return <ServicePostPage title="Publicar um pedido" back="/minhas-solicitacoes/publicacoes">
    <ServicePostForm onExit={() => router.push("/minhas-solicitacoes/publicacoes")} />
  </ServicePostPage>;
}
