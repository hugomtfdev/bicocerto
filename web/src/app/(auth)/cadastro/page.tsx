"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { apiFetch } from "@/lib/api";

type Role = "trabalhador" | "contratante";

const CATEGORIAS = [
  {
    value: "manutencao_residencial",
    label: "Manutenção residencial",
    exemplos: "Elétrica, hidráulica, pequenos reparos",
  },
  {
    value: "servicos_domesticos",
    label: "Serviços domésticos",
    exemplos: "Faxina, jardinagem",
  },
] as const;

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
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [telefone, setTelefone] = useState("");
  const [categorias, setCategorias] = useState<string[]>([]);
  const [bio, setBio] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  const [completar, setCompletar] = useState(false);
  const [aguardaEmail, setAguardaEmail] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setCompletar(true);
        setEmail(data.session.user.email ?? "");
      }
    });
  }, []);

  function toggleCategoria(value: string) {
    setCategorias((prev) =>
      prev.includes(value) ? prev.filter((c) => c !== value) : [...prev, value]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    if (role === "trabalhador" && categorias.length === 0) {
      setErro("Marque pelo menos uma categoria que você atende.");
      return;
    }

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
      });

      router.push(role === "trabalhador" ? "/painel" : muralOuPedido);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao criar conta.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
      <h1 className="text-3xl font-bold text-petroleo">{completar ? "Completar perfil" : "Criar conta"}</h1>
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
            Telefone ou WhatsApp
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

        {role === "trabalhador" && (
          <>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 font-semibold">Categorias que você atende</legend>
              {CATEGORIAS.map((c) => {
                const marcada = categorias.includes(c.value);
                return (
                  <label
                    key={c.value}
                    className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 p-3 transition ${
                      marcada
                        ? "border-petroleo bg-petroleo/5"
                        : "border-zinc-300 bg-white hover:border-zinc-400"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={marcada}
                      onChange={() => toggleCategoria(c.value)}
                      className="h-5 w-5 accent-petroleo"
                    />
                    <div>
                      <span className="block font-semibold text-zinc-900">{c.label}</span>
                      <span className="text-sm text-zinc-600">{c.exemplos}</span>
                    </div>
                  </label>
                );
              })}
            </fieldset>

            <div className="flex flex-col gap-2">
              <label htmlFor="bio" className="font-semibold">
                Sobre seu trabalho (opcional)
              </label>
              <textarea
                id="bio"
                rows={3}
                placeholder="Ex.: Faço serviços elétricos e reparos em geral há 5 anos."
                className="rounded-xl border-2 border-zinc-300 px-4 py-3 focus:border-petroleo"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>
          </>
        )}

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
