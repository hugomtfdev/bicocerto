"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { apiFetch } from "@/lib/api";

type UserRole = "trabalhador" | "contratante";

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [role, setRole] = useState<UserRole | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => data.session ? apiFetch<{ role: UserRole }>("/api/users/me") : null)
      .then((data) => setRole(data?.role ?? null))
      .catch(() => {});
  }, []);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  // Links variam conforme o papel do usuário logado.
  const links =
    role === "contratante"
      ? [
          { href: "/trabalhadores", label: "Buscar trabalhadores" },
          { href: "/minhas-solicitacoes", label: "Meus pedidos" },
        ]
      : role === "trabalhador"
        ? [
            { href: "/painel", label: "Painel de pedidos" },
            { href: "/meu-perfil", label: "Meu perfil" },
          ]
        : [{ href: "/login", label: "Entrar" }];

  return (
    <nav
      aria-label="Menu principal"
      className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-white px-6 py-3 text-foreground lg:px-[max(1.5rem,calc((100%-69rem)/2))]"
    >
      <Link href="/" className="text-xl font-bold tracking-tight">
        Bico<span className="text-floresta">Certo</span>
      </Link>

      <div className="flex flex-wrap items-center gap-2">
        {links.map((link) => {
          // Fica destacado na própria página e nas páginas "filhas" dela
          // (ex.: /trabalhadores/123 também destaca "Buscar trabalhadores").
          const ativo = pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={ativo ? "page" : undefined}
              className={`rounded-full px-4 py-2 transition ${
                ativo
                  ? "bg-folha font-semibold text-floresta"
                  : "text-floresta hover:bg-folha"
              }`}
            >
              {link.label}
            </Link>
          );
        })}

        {role && (
          <button
            onClick={handleLogout}
            className="min-h-11 rounded-full bg-white px-5 font-semibold text-floresta hover:bg-zinc-100"
          >
            Sair
          </button>
        )}
      </div>
    </nav>
  );
}
