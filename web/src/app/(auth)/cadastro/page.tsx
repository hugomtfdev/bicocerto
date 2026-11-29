"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { apiFetch } from "@/lib/api";
import WorkerProfileForm from "@/components/worker-profile-form";

type Role = "trabalhador" | "contratante";

export default function CadastroPage() {
  return <Suspense fallback={<p>Carregando…</p>}><Formulario /></Suspense>;
}

function Formulario() {
  const busca = useSearchParams();
  const parametro = busca.get("profissional") ?? "";
  const id = /^[a-zA-Z0-9-]+$/.test(parametro) ? parametro : "";
  const muralOuPedido = id ? `/trabalhadores/${id}/pedido` : "/trabalhadores";

  const router = useRouter();
  const [role, setRole] = useState<Role>(!id && busca.get("oferecer") === "1" ? "trabalhador" : "contratante");
  const title = useRef<HTMLHeadingElement>(null);
  const shouldFocusTitle = useRef(false);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [telefone, setTelefone] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  const [completar, setCompletar] = useState(false);
  const [aguardaEmail, setAguardaEmail] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setCompletar(true);
        setEmail(data.session.user.email ?? "");
        if (!id && data.session.user.user_metadata?.onboarding_role === "trabalhador") setRole("trabalhador");
      }
    });
  }, [id]);

  useEffect(() => {
    if (!shouldFocusTitle.current) return;
    shouldFocusTitle.current = false;
    title.current?.focus();
  }, [role]);

  function chooseRole(nextRole: Role) {
    if (nextRole === role) return;
    shouldFocusTitle.current = true;
    setRole(nextRole);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    setCarregando(true);

    try {
      // 1. Cria o usuário no Supabase Auth.
      const { data: sessao } = await supabase.auth.getSession();
      if (!sessao.session) {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: senha });
        if (error) throw error;
        if (!data.session) {
          setAguardaEmail(true);
          return;
        }
        setCompletar(true);
      }

      // 2. Cria a linha de perfil (worker/contractor) via API.
      await apiFetch("/api/users/profile", {
        method: "POST",
        body: JSON.stringify({ role: "contratante", nome, telefone, cidade: "Morro Agudo - SP" }),
      });

      router.push(muralOuPedido);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao criar conta.");
    } finally {
      setCarregando(false);
    }
  }

  if (role === "trabalhador") return <main className="mx-auto w-full max-w-3xl px-4 py-8">
    <h1 ref={title} tabIndex={-1} className="mb-4 text-3xl font-bold text-petroleo">Oferecer meu trabalho</h1>
    <WorkerProfileForm onExit={() => chooseRole("contratante")} onRegistered={() => router.replace("/painel")} />
  </main>;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
      <h1 ref={title} tabIndex={-1} className="text-3xl font-bold text-petroleo">{completar ? "Completar perfil" : "Criar conta"}</h1>
      <p className="mt-2 text-zinc-700">Escolha como você quer usar o BicoCerto.</p>

      <div
        role="group"
        aria-label="Tipo de conta"
        className="mt-6 grid gap-2 rounded-2xl bg-white p-2 shadow-sm min-[32rem]:grid-cols-2"
      >
        {(["contratante", "trabalhador"] as const).map((r) => {
          const ativo = r === "contratante";
          return (
            <button
              key={r}
              type="button"
              aria-pressed={ativo}
              onClick={() => chooseRole(r)}
              className={`min-h-12 rounded-xl px-3 font-bold transition ${
                ativo
                  ? "bg-petroleo text-white"
                  : "bg-transparent text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              {r === "contratante" ? "Sou morador" : "Sou trabalhador"}
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-6 flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm"
      >
        <div className="flex flex-col gap-2">
          <label htmlFor="nome" className="font-semibold">
            Nome completo
          </label>
          <input
            id="nome"
            className="min-h-12 rounded-xl border-2 border-zinc-300 px-4 focus:border-petroleo"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="telefone" className="font-semibold">
            Telefone
          </label>
          <input
            id="telefone"
            type="tel"
            placeholder="Ex.: (16) 99999-9999"
            className="min-h-12 rounded-xl border-2 border-zinc-300 px-4 focus:border-petroleo"
            value={telefone}
            onChange={(e) => setTelefone(e.target.value)}
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="email" className="font-semibold">
            E-mail
          </label>
          <input
            disabled={completar}
            id="email"
            type="email"
            autoComplete="email"
            className="min-h-12 rounded-xl border-2 border-zinc-300 px-4 focus:border-petroleo"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="senha" className="font-semibold">
            Senha (mínimo de 6 caracteres)
          </label>
          <input
            disabled={completar}
            id="senha"
            type="password"
            autoComplete="new-password"
            className="min-h-12 rounded-xl border-2 border-zinc-300 px-4 focus:border-petroleo"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            minLength={6}
            required
          />
        </div>

        {aguardaEmail && <p role="status">Confirme o e-mail e use o botão Entrar abaixo para completar seu perfil.</p>}
        {erro && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 font-semibold text-red-800">
            {erro}
          </p>
        )}

        <button
          type="submit"
          disabled={carregando || aguardaEmail}
          className="min-h-12 rounded-full bg-ambar text-lg font-bold text-zinc-900 hover:bg-ambar-escuro disabled:opacity-50"
        >
          {carregando ? "Salvando…" : completar ? "Salvar perfil" : "Criar conta"}
        </button>
      </form>

      <p className="mt-6 text-center">
        Já tem conta?{" "}
        <Link href={id ? "/login?profissional=" + id : "/login"} className="font-bold text-petroleo underline">
          Entrar
        </Link>
      </p>
    </main>
  );
}
