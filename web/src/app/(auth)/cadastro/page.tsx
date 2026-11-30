"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { ApiError, apiFetch, lerPublico } from "@/lib/api";
import {
  avaliarRequisitosSenha,
  formatarTelefone,
  limparTelefone,
  traduzirErroAuth,
  validarCamposCadastro,
  type CamposErroCadastro,
} from "@/lib/validacao-cadastro";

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
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [telefone, setTelefone] = useState("");
  const [categorias, setCategorias] = useState<string[]>([]);
  const [bio, setBio] = useState("");
  const [errosCampos, setErrosCampos] = useState<CamposErroCadastro>({});
  const [tentouEnviar, setTentouEnviar] = useState(false);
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

  const requisitosSenha = avaliarRequisitosSenha(senha);
  const itensSenha = [
    { chave: "minimo6", texto: "Pelo menos 6 caracteres", atendido: requisitosSenha.minimo6 },
    { chave: "maiuscula", texto: "Pelo menos 1 letra maiúscula (A-Z)", atendido: requisitosSenha.maiuscula },
    { chave: "minuscula", texto: "Pelo menos 1 letra minúscula (a-z)", atendido: requisitosSenha.minuscula },
    {
      chave: "numeroOuSimbolo",
      texto: "Pelo menos 1 número (0-9) ou símbolo (ex.: !@#$%&*)",
      atendido: requisitosSenha.numeroOuSimbolo,
    },
  ] as const;

  function limparErroCampo(campo: keyof CamposErroCadastro) {
    setErrosCampos((prev) => {
      if (!prev[campo]) return prev;
      const proximo = { ...prev };
      delete proximo[campo];
      return proximo;
    });
  }

  function toggleCategoria(value: string) {
    setCategorias((prev) =>
      prev.includes(value) ? prev.filter((c) => c !== value) : [...prev, value]
    );
    limparErroCampo("categorias");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setTentouEnviar(true);

    const errosValidacao = validarCamposCadastro({
      role,
      nome,
      telefone,
      email,
      senha,
      categorias,
      bio,
      completar,
    });

    if (Object.keys(errosValidacao).length > 0) {
      setErrosCampos(errosValidacao);
      return;
    }

    setErrosCampos({});
    setCarregando(true);

    const telefoneLimpo = limparTelefone(telefone);
    const nomeLimpo = nome.trim();
    const emailLimpo = email.trim();
    const corpoPerfil =
      role === "trabalhador"
        ? {
            role,
            nome: nomeLimpo,
            telefone: telefoneLimpo,
            cidade: "Morro Agudo - SP",
            categorias,
            bio: bio.trim() || null,
          }
        : {
            role,
            nome: nomeLimpo,
            telefone: telefoneLimpo,
            cidade: "Morro Agudo - SP",
          };

    try {
      // 1. Valida na API e cria o usuário no Supabase Auth.
      const { data: sessao } = await supabase.auth.getSession();
      if (!sessao.session) {
        await lerPublico("/api/users/validate-signup", {
          method: "POST",
          body: JSON.stringify({
            ...corpoPerfil,
            email: emailLimpo,
            senha,
          }),
        });

        const { data, error } = await supabase.auth.signUp({ email: emailLimpo, password: senha });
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
        body: JSON.stringify(corpoPerfil),
      });

      router.push(role === "trabalhador" ? "/painel" : muralOuPedido);
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        setErrosCampos(err.fields as CamposErroCadastro);
      } else {
        setErro(traduzirErroAuth(err));
      }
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
              onClick={() => {
                setRole(r);
                limparErroCampo("categorias");
              }}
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
        noValidate
        className="mt-6 flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm"
      >
        <div className="flex flex-col gap-2">
          <label htmlFor="nome" className="font-semibold">
            Nome completo
          </label>
          <input
            id="nome"
            autoComplete="name"
            className={`min-h-12 rounded-xl border-2 px-4 focus:border-petroleo ${
              errosCampos.nome ? "border-red-600" : "border-zinc-300"
            }`}
            value={nome}
            onChange={(e) => {
              setNome(e.target.value);
              limparErroCampo("nome");
            }}
            aria-invalid={Boolean(errosCampos.nome)}
            aria-describedby={errosCampos.nome ? "erro-nome" : undefined}
            required
          />
          {errosCampos.nome && (
            <p id="erro-nome" role="alert" className="text-sm font-medium text-red-700">
              {errosCampos.nome}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="telefone" className="font-semibold">
            Telefone
          </label>
          <input
            id="telefone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="Ex.: (16) 99999-9999"
            maxLength={15}
            className={`min-h-12 rounded-xl border-2 px-4 focus:border-petroleo ${
              errosCampos.telefone ? "border-red-600" : "border-zinc-300"
            }`}
            value={telefone}
            onChange={(e) => {
              setTelefone(formatarTelefone(e.target.value));
              limparErroCampo("telefone");
            }}
            aria-invalid={Boolean(errosCampos.telefone)}
            aria-describedby={errosCampos.telefone ? "erro-telefone" : undefined}
            required
          />
          {errosCampos.telefone && (
            <p id="erro-telefone" role="alert" className="text-sm font-medium text-red-700">
              {errosCampos.telefone}
            </p>
          )}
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
            className={`min-h-12 rounded-xl border-2 px-4 focus:border-petroleo disabled:bg-zinc-100 ${
              errosCampos.email ? "border-red-600" : "border-zinc-300"
            }`}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              limparErroCampo("email");
            }}
            aria-invalid={Boolean(errosCampos.email)}
            aria-describedby={errosCampos.email ? "erro-email" : undefined}
            required
          />
          {errosCampos.email && (
            <p id="erro-email" role="alert" className="text-sm font-medium text-red-700">
              {errosCampos.email}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="senha" className="font-semibold">
            Senha (mínimo de 6 caracteres)
          </label>
          <div className="relative">
            <input
              disabled={completar}
              id="senha"
              type={mostrarSenha ? "text" : "password"}
              autoComplete="new-password"
              className={`min-h-12 w-full rounded-xl border-2 pl-4 pr-12 focus:border-petroleo disabled:bg-zinc-100 ${
                errosCampos.senha ? "border-red-600" : "border-zinc-300"
              }`}
              value={senha}
              onChange={(e) => {
                setSenha(e.target.value);
                limparErroCampo("senha");
              }}
              aria-invalid={Boolean(errosCampos.senha)}
              aria-describedby={
                [errosCampos.senha ? "erro-senha" : "", !completar ? "requisitos-senha" : ""]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
              minLength={6}
              required
            />
            <button
              type="button"
              disabled={completar}
              onClick={() => setMostrarSenha((prev) => !prev)}
              aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
              aria-pressed={mostrarSenha}
              className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-zinc-600 hover:text-petroleo disabled:opacity-50"
            >
              {mostrarSenha ? (
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-6.94" />
                  <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-3.16 4.56" />
                  <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
              ) : (
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>

          {!completar && (
            <ul id="requisitos-senha" aria-live="polite" className="mt-1 flex flex-col gap-1.5 text-sm">
              {itensSenha.map((item) => {
                const mostrarErro = !item.atendido && tentouEnviar;
                const corTexto = item.atendido
                  ? "font-medium text-emerald-700"
                  : mostrarErro
                  ? "font-medium text-red-700"
                  : "text-zinc-600";

                return (
                  <li key={item.chave} className={`flex items-start gap-2 ${corTexto}`}>
                    {item.atendido ? (
                      <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" fill="currentColor">
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : mostrarErro ? (
                      <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-red-700" fill="currentColor">
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : (
                      <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" fill="none" stroke="currentColor" strokeWidth={2}>
                        <circle cx="10" cy="10" r="7" />
                      </svg>
                    )}
                    <span>{item.texto}</span>
                  </li>
                );
              })}
            </ul>
          )}

          {errosCampos.senha && (
            <p id="erro-senha" role="alert" className="text-sm font-medium text-red-700">
              {errosCampos.senha}
            </p>
          )}
        </div>

        {role === "trabalhador" && (
          <>
            <fieldset className="flex flex-col gap-2" aria-describedby={errosCampos.categorias ? "erro-categorias" : undefined}>
              <legend className="mb-1 font-semibold">Categorias que você atende</legend>
              {CATEGORIAS.map((c) => {
                const marcada = categorias.includes(c.value);
                return (
                  <label
                    key={c.value}
                    className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 p-3 transition ${
                      marcada
                        ? "border-petroleo bg-petroleo/5"
                        : errosCampos.categorias
                        ? "border-red-600 bg-white"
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
              {errosCampos.categorias && (
                <p id="erro-categorias" role="alert" className="text-sm font-medium text-red-700">
                  {errosCampos.categorias}
                </p>
              )}
            </fieldset>

            <div className="flex flex-col gap-2">
              <label htmlFor="bio" className="font-semibold">
                Sobre seu trabalho (opcional)
              </label>
              <textarea
                id="bio"
                rows={3}
                placeholder="Ex.: Faço serviços elétricos e reparos em geral há 5 anos."
                className={`rounded-xl border-2 px-4 py-3 focus:border-petroleo ${
                  errosCampos.bio ? "border-red-600" : "border-zinc-300"
                }`}
                value={bio}
                onChange={(e) => {
                  setBio(e.target.value);
                  limparErroCampo("bio");
                }}
                aria-invalid={Boolean(errosCampos.bio)}
                aria-describedby={errosCampos.bio ? "erro-bio" : undefined}
              />
              {errosCampos.bio && (
                <p id="erro-bio" role="alert" className="text-sm font-medium text-red-700">
                  {errosCampos.bio}
                </p>
              )}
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
