"use client";

import { Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

import { apiFetch, ApiError } from "@/lib/api";

export default function LoginPage() {
  return <Suspense fallback={<p>Carregando…</p>}><Formulario /></Suspense>;
}

function Formulario() {
  const parameters = useSearchParams();
  const parametro = parameters.get("profissional") ?? "";
  const useWorkerIntent = parameters.get("oferecer") === "1";
  const id = /^[a-zA-Z0-9-]+$/.test(parametro) ? parametro : "";
  const muralOuPedido = id ? `/trabalhadores/${id}/pedido` : "/trabalhadores";

  const router = useRouter();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setCarregando(true);

    const { data, error } = await supabase.auth.signInWithPassword({ email, password: senha });

    if (error) {
      setCarregando(false);
      setErro("E-mail ou senha inválidos.");
      return;
    }

    // Busca o papel do usuário logado pra direcionar pra tela certa
    try {
      const perfil = await apiFetch<{ role: "trabalhador" | "contratante" }>("/api/users/me");
      if (perfil.role === "trabalhador") {
        router.push("/painel");
      } else {
        router.replace(muralOuPedido);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        const worker = useWorkerIntent || data.user?.user_metadata?.onboarding_role === "trabalhador";
        router.replace(id ? "/cadastro?profissional=" + id : worker ? "/cadastro?oferecer=1" : "/cadastro");
      } else {
        setErro(err instanceof Error ? err.message : "Não foi possível abrir sua conta. Tente novamente.");
      }
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
      <h1 className="text-3xl font-bold text-petroleo">Entrar</h1>
      <p className="mt-2 text-zinc-700">Use o e-mail e a senha que você cadastrou.</p>

      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-2">
          <label htmlFor="email" className="font-semibold">
            E-mail
          </label>
          <input
            id="email"
            className="min-h-12 rounded-xl border-2 border-zinc-300 px-4 focus:border-petroleo"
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
            className="min-h-12 rounded-xl border-2 border-zinc-300 px-4 focus:border-petroleo"
            type="password"
            autoComplete="current-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
          />
        </div>

        {erro && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 font-semibold text-red-800">
            {erro}
          </p>
        )}

        <button
          type="submit"
          disabled={carregando}
          className="min-h-12 rounded-full bg-ambar text-lg font-bold text-zinc-900 hover:bg-ambar-escuro disabled:opacity-50"
        >
          {carregando ? "Entrando..." : "Entrar"}
        </button>
      </form>

      <p className="mt-6 text-center">
        Ainda não tem conta?{" "}
        <Link href={id ? "/cadastro?profissional=" + id : useWorkerIntent ? "/cadastro?oferecer=1" : "/cadastro"} className="font-bold text-petroleo underline">
          Criar conta
        </Link>
      </p>
    </main>
  );
}
