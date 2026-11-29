"use client";

import ServicePostList from "@/components/service-post-list";
import ServicePostPage from "@/components/service-post-page";

export default function ServicePostsPage() {
  return <ServicePostPage title="Pedidos na sua região" back="/painel">
    <ServicePostList worker />
  </ServicePostPage>;
}
