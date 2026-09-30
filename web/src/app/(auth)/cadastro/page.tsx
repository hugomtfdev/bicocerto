"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { apiFetch } from "@/lib/api";

type Role = "trabalhador" | "contratante";

const CATEGORIAS = [
  { value: "manutencao_residencial", label: "Manutenção residencial" },
  { value: "servicos_domesticos", label: "Serviços domésticos" },
] as const;

export default function CadastroPage() {
  const router = useRouter();
  const [role, setRole] = useState<Role>("contratante");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [telefone, setTelefone] = useState("");
  const [categorias, setCategorias] = useState<string[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  function toggleCategoria(value: string) {
    setCategorias((prev) =>
      prev.includes(value) ? prev.filter((c) => c !== value) : [...prev, value]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setCarregando(true);

    try {
      // 1. Cria o usuário no Supabase Auth.
      const { error: signUpError } = await supabase.auth.signUp({ email, password: senha });
      if (signUpError) throw signUpError;

      // 2. Cria a linha de perfil (worker/contractor) via API.
      await apiFetch("/api/users/profile", {
        method: "POST",
        body: JSON.stringify(
          role === "trabalhador"
            ? { role, nome, telefone, cidade: "Morro Agudo - SP", categorias }
            : { role, nome, telefone, cidade: "Morro Agudo - SP" }
        ),
      });

      router.push(role === "trabalhador" ? "/painel" : "/solicitar");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao criar conta.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-16">
      <h1 className="text-2xl font-semibold">Criar conta</h1>

      <div className="mt-6 flex rounded-full bg-zinc-100 p-1 text-sm">
        {(["contratante", "trabalhador"] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRole(r)}
            className={`flex-1 rounded-full py-2 transition ${
              role === r ? "bg-white shadow font-medium" : "text-zinc-500"
            }`}
          >
            {r === "contratante" ? "Sou contratante" : "Sou trabalhador"}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <input
          className="rounded-lg border border-zinc-300 px-4 py-2"
          placeholder="Nome completo"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          required
        />
        <input
          className="rounded-lg border border-zinc-300 px-4 py-2"
          placeholder="Telefone"
          value={telefone}
          onChange={(e) => setTelefone(e.target.value)}
          required
        />
        <input
          className="rounded-lg border border-zinc-300 px-4 py-2"
          type="email"
          placeholder="E-mail"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          className="rounded-lg border border-zinc-300 px-4 py-2"
          type="password"
          placeholder="Senha"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          minLength={6}
          required
        />

        {role === "trabalhador" && (
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm text-zinc-600">Categorias que você atende</legend>
            {CATEGORIAS.map((c) => (
              <label key={c.value} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={categorias.includes(c.value)}
                  onChange={() => toggleCategoria(c.value)}
                />
                {c.label}
              </label>
            ))}
          </fieldset>
        )}

        {erro && <p className="text-sm text-red-600">{erro}</p>}

        <button
          type="submit"
          disabled={carregando}
          className="mt-2 rounded-full bg-zinc-900 py-3 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          {carregando ? "Criando conta..." : "Criar conta"}
        </button>
      </form>
    </main>
  );
}
