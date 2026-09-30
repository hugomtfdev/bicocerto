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
    <nav className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-3">
      <span className="text-lg font-bold tracking-tight">BicoCerto</span>

      <div className="flex items-center gap-5">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`text-sm transition ${
              pathname === link.href
                ? "font-semibold text-zinc-900"
                : "text-zinc-500 hover:text-zinc-700"
            }`}
          >
            {link.label}
          </Link>
        ))}

        {role && (
          <button
            onClick={handleLogout}
            className="rounded-full border border-zinc-300 px-4 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100"
          >
            Sair
          </button>
        )}
      </div>
    </nav>
  );
}
