"use client";

import { useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/components/session-provider";

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { state } = useSession();
  const role = state.status === "ready" ? state.role : null;
  const [saindo, setSaindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const logoutEmCurso = useRef(false);

  async function handleLogout() {
    if (logoutEmCurso.current) return;
    logoutEmCurso.current = true;
    setSaindo(true);
    setErro(null);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      router.replace("/login");
    } catch {
      setErro("Não foi possível sair. Tente novamente.");
    } finally {
      logoutEmCurso.current = false;
      setSaindo(false);
    }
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
                  ? "bg-petroleo-escuro font-semibold"
                  : "text-white/80 hover:bg-petroleo-escuro hover:text-white"
              }`}
            >
              {link.label}
            </Link>
          );
        })}

        {role && (
          <button
            type="button"
            disabled={saindo}
            onClick={handleLogout}
            className="min-h-11 rounded-full bg-white px-5 font-semibold text-petroleo hover:bg-zinc-100"
          >
            {saindo ? "Saindo..." : "Sair"}
          </button>
        )}
      </div>
      {erro && <p role="alert" className="w-full rounded-xl bg-red-50 p-3 text-red-800">{erro}</p>}
    </nav>
  );
}
