"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useSession } from "@/components/session-provider";
import { assertOnline, withRequestDeadline } from "@/lib/network";
import { useNetworkStatus } from "@/lib/use-network-status";
import FormError from "@/components/form-error";
import { supabase, assertSupabaseConfigured, supabaseConfigurationError } from "@/lib/supabase";
import { authErrorMessage } from "@/lib/supabase-config";

import { createLatestRequest } from "@/lib/async-requests";
import { homeForRole } from "@/lib/navigation";
import type { UserProfile } from "@/lib/types";
import { ApiError, apiFetch } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const online = useNetworkStatus();
  const { retry: atualizarSessao } = useSession();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(supabaseConfigurationError);
  const [carregando, setCarregando] = useState(false);

  const [request] = useState(createLatestRequest);
  const submitting = useRef(false);
  useEffect(() => () => request.cancel(), [request]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting.current || !online) return;
    submitting.current = true;
    setErro(null);
    setCarregando(true);
    await request.run(async (signal) => {
      assertSupabaseConfigured();
      assertOnline();
      const { error } = await withRequestDeadline(() => supabase.auth.signInWithPassword({ email, password: senha }), signal);
      signal.throwIfAborted();
      if (error) throw error;
      return apiFetch<UserProfile>("/api/users/me", { signal });
    }, {
      onSuccess: (perfil) => {
        atualizarSessao();
        router.replace(homeForRole(perfil.role));
      },
      onError: (error) => {
        if (error instanceof ApiError && error.status === 404) {
          atualizarSessao();
          router.replace("/cadastro");
        } else setErro(authErrorMessage(error, "Não foi possível entrar. Tente novamente."));
      },
      onSettled: () => { submitting.current = false; setCarregando(false); },
    });
  }

  return (
    <main id="conteudo-principal" tabIndex={-1} className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
      <h1 className="text-3xl font-bold text-petroleo">Entrar</h1>
      <p className="mt-2 text-zinc-700">Use o e-mail e a senha que você cadastrou.</p>

      <form onSubmit={handleSubmit} aria-busy={carregando} aria-describedby={erro ? "erro-login" : undefined} className="mt-8 flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-2">
          <label htmlFor="email" className="font-semibold">
            E-mail
          </label>
          <input
            id="email"
            className="min-h-12 campo-formulario"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="senha" className="font-semibold">
            Senha
          </label>
          <input
            id="senha"
            className="min-h-12 campo-formulario"
            type="password"
            autoComplete="current-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
          />
        </div>

        <FormError id="erro-login" message={erro} />

        <button
          type="submit"
          disabled={carregando || !online || Boolean(supabaseConfigurationError)}
          className="min-h-12 rounded-full bg-ambar text-lg font-bold text-zinc-900 hover:bg-ambar-escuro disabled:opacity-50"
        >
          {carregando ? "Entrando..." : "Entrar"}
        </button>
      </form>

      <p className="mt-6 text-center">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-bold text-petroleo underline">
          Criar conta
        </Link>
      </p>
    </main>
  );
}
