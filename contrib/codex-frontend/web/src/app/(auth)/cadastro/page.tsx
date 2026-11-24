"use client";

import { FORM_LIMITS } from "@/lib/policies";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useSession } from "@/components/session-provider";
import { assertOnline, RequestTimeoutError, withRequestDeadline } from "@/lib/network";
import { useNetworkStatus } from "@/lib/use-network-status";
import SeletorCategorias from "@/components/seletor-categorias";
import FormError from "@/components/form-error";
import { supabase, assertSupabaseConfigured, supabaseConfigurationError } from "@/lib/supabase";
import { authErrorMessage } from "@/lib/supabase-config";
import { createLatestRequest } from "@/lib/async-requests";
import { completeProfile } from "@/lib/registration";
import { homeForRole } from "@/lib/navigation";
import type { UserProfile, UserRole, ServiceCategory } from "@/lib/types";
import { ApiError, apiFetch } from "@/lib/api";


export default function CadastroPage() {
  const router = useRouter();
  const online = useNetworkStatus();
  const { retry: atualizarSessao } = useSession();
  const [role, setRole] = useState<UserRole>("contratante");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [telefone, setTelefone] = useState("");
  const [categorias, setCategorias] = useState<ServiceCategory[]>([]);
  const [bio, setBio] = useState("");
  const [erro, setErro] = useState<string | null>(supabaseConfigurationError);
  const [carregando, setCarregando] = useState(false);

  const [recuperando, setRecuperando] = useState(false);
  const [verificando, setVerificando] = useState(true);
  const emCurso = useRef(false);
  const [request] = useState(createLatestRequest);
  const [confirmacaoPendente, setConfirmacaoPendente] = useState(false);

  useEffect(() => {
    let ativo = true;
    Promise.resolve().then(() => { assertSupabaseConfigured(); return supabase.auth.getSession(); }).then(({ data, error }) => {
      if (!ativo) return;
      if (error) setErro(error.message);
      setRecuperando(Boolean(data.session));
      setVerificando(false);
    }).catch((error) => {
      if (ativo) {
        setErro(authErrorMessage(error, "Não foi possível verificar sua sessão. Tente novamente."));
        setVerificando(false);
      }
    });
    return () => { ativo = false; request.cancel(); };
  }, [request]);

  function toggleCategoria(value: ServiceCategory) {
    setCategorias((prev) =>
      prev.includes(value) ? prev.filter((c) => c !== value) : [...prev, value]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (emCurso.current || verificando || confirmacaoPendente || !online) return;
    setErro(null);

    if (role === "trabalhador" && categorias.length === 0) {
      setErro("Marque pelo menos uma categoria que você atende.");
      return;
    }

    emCurso.current = true;
    setCarregando(true);

    await request.run(async (signal) => {
      assertSupabaseConfigured();
      assertOnline();
      // Nunca repetir sign-up quando Auth já concluiu a criação da conta.
      const { data: atual, error: sessionError } = await supabase.auth.getSession();
      signal.throwIfAborted();
      if (sessionError) throw sessionError;
      if (!atual.session) {
        if (recuperando) throw new Error("Sua sessão expirou. Entre novamente para concluir o cadastro.");
        const { data, error } = await withRequestDeadline(() => supabase.auth.signUp({ email, password: senha }), signal);
        signal.throwIfAborted();
        if (error) throw error;
        if (!data.session) {
          setConfirmacaoPendente(true);
          return null;
        }
        setRecuperando(true);
      }

      // Reconhece um perfil já concluído antes de tentar criar outro.
      return completeProfile<UserProfile>(
        () => apiFetch("/api/users/me", { signal }),
        () => apiFetch("/api/users/profile", {
          method: "POST",
          signal,
          body: JSON.stringify(
            role === "trabalhador"
              ? {
                  role,
                  nome,
                  telefone,
                  cidade: "Morro Agudo - SP",
                  categorias,
                  bio: bio.trim() || null,
                }
              : { role, nome, telefone, cidade: "Morro Agudo - SP" }
          ),
        }),
        (error) => error instanceof ApiError ? error.status : undefined,
      );

    }, {
      onSuccess: (perfil) => {
        if (!perfil) return;
        atualizarSessao();
        router.replace(homeForRole(perfil.role));
      },
      onError: (err) => setErro(err instanceof RequestTimeoutError
        ? "A criação da conta demorou demais e pode ter sido concluída. Confira seu e-mail ou tente entrar antes de repetir o cadastro."
        : authErrorMessage(err, "Erro ao criar conta.")),
      onSettled: () => { emCurso.current = false; setCarregando(false); },
    });
  }

  return (
    <main id="conteudo-principal" tabIndex={-1} className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
      <h1 className="text-3xl font-bold text-petroleo">{recuperando ? "Concluir cadastro" : "Criar conta"}</h1>
      {recuperando && <p role="status">Sua conta já está autenticada. Preencha os dados para concluir o perfil.</p>}
      <p className="mt-2 text-zinc-700">Escolha como você quer usar o BicoCerto.</p>

      <div
        role="group"
        aria-label="Tipo de conta"
        className="mt-6 grid grid-cols-2 gap-2 rounded-2xl bg-white p-2 shadow-sm"
      >
        {(["contratante", "trabalhador"] as const).map((r) => {
          const ativo = role === r;
          return (
            <button
              key={r}
              type="button"
              disabled={carregando}
              aria-pressed={ativo}
              onClick={() => setRole(r)}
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
        aria-busy={carregando} aria-describedby={erro ? "erro-cadastro" : undefined}
        className="mt-6 flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm"
      >
        <div className="flex flex-col gap-2">
          <label htmlFor="nome" className="font-semibold">
            Nome completo
          </label>
          <input
            id="nome"
            autoComplete="name"
            minLength={FORM_LIMITS.nameMin}
            className="min-h-12 campo-formulario"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="telefone" className="font-semibold">
            Telefone ou WhatsApp
          </label>
          <input
            id="telefone"
            autoComplete="tel"
            minLength={FORM_LIMITS.phoneMin}
            type="tel"
            placeholder="Ex.: (16) 99999-9999"
            className="min-h-12 campo-formulario"
            value={telefone}
            onChange={(e) => setTelefone(e.target.value)}
            required
          />
        </div>

        {!recuperando && (
          <>
            <div className="flex flex-col gap-2">
              <label htmlFor="email" className="font-semibold">
                E-mail
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                className="min-h-12 campo-formulario"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="senha" className="font-semibold">
                Senha (mínimo de {FORM_LIMITS.passwordMin} caracteres)
              </label>
              <input
                id="senha"
                type="password"
                autoComplete="new-password"
                className="min-h-12 campo-formulario"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                minLength={FORM_LIMITS.passwordMin}
                required
              />
            </div>
          </>
        )}

        {role === "trabalhador" && (
          <>
            <SeletorCategorias value={categorias} onToggle={toggleCategoria} disabled={carregando} />

            <div className="flex flex-col gap-2">
              <label htmlFor="bio" className="font-semibold">
                Sobre seu trabalho (opcional)
              </label>
              <textarea
                id="bio"
                maxLength={FORM_LIMITS.bioMax}
                rows={3}
                placeholder="Ex.: Faço serviços elétricos e reparos em geral há 5 anos."
                className="campo-formulario py-3"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>
          </>
        )}

        {confirmacaoPendente && <p role="status" className="rounded-xl bg-amber-50 p-4">Confira seu e-mail para confirmar a conta. Depois use o link Entrar para concluir seu perfil.</p>}

        <FormError id="erro-cadastro" message={erro} />

        <button
          type="submit"
          disabled={carregando || verificando || confirmacaoPendente || !online || Boolean(supabaseConfigurationError)}
          className="min-h-12 rounded-full bg-ambar text-lg font-bold text-zinc-900 hover:bg-ambar-escuro disabled:opacity-50"
        >
          {verificando ? "Verificando sessão..." : carregando ? "Salvando..." : recuperando ? "Concluir cadastro" : "Criar conta"}
        </button>
      </form>

      <p className="mt-6 text-center">
        Já tem conta?{" "}
        <Link href="/login" className="font-bold text-petroleo underline">
          Entrar
        </Link>
      </p>
    </main>
  );
}
