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
    apiFetch<{ role: UserRole }>("/api/users/me")
      .then((data) => setRole(data.role))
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
          { href: "/solicitar", label: "Solicitar serviço" },
          { href: "/minhas-solicitacoes", label: "Minhas solicitações" },
        ]
      : role === "trabalhador"
        ? [{ href: "/painel", label: "Painel" }]
        : [];

  return (
    <nav
      aria-label="Menu principal"
      className="flex flex-wrap items-center justify-between gap-3 bg-petroleo px-6 py-3 text-white"
    >
      <Link href="/" className="text-xl font-bold tracking-tight">
        Bico<span className="text-ambar">Certo</span>
      </Link>

      <div className="flex flex-wrap items-center gap-2">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={pathname === link.href ? "page" : undefined}
            className={`rounded-full px-4 py-2 transition ${
              pathname === link.href
                ? "bg-petroleo-escuro font-semibold"
                : "text-white/80 hover:bg-petroleo-escuro hover:text-white"
            }`}
          >
            {link.label}
          </Link>
        ))}

        {role && (
          <button
            onClick={handleLogout}
            className="min-h-11 rounded-full bg-white px-5 font-semibold text-petroleo hover:bg-zinc-100"
          >
            Sair
          </button>
        )}
      </div>
    </nav>
  );
}
