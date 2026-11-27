"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "./supabase";

// Chame no começo de uma tela que exige login. Se a pessoa não estiver
// logada, ela é levada para a tela de login.
export function useExigirLogin() {
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        const pedido = window.location.pathname.match(/^\/trabalhadores\/([a-zA-Z0-9-]+)\/pedido\/?$/);
        router.replace(pedido ? "/login?profissional=" + pedido[1] : "/login");
      }
    });
  }, [router]);
}
