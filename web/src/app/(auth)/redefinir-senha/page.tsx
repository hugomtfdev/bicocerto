"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { senhaAtendePolitica } from "@bicocerto/cadastro";
import { criarAuthRecuperacao } from "@/lib/supabase";

const campo = "mt-2 min-h-12 w-full rounded-xl border-2 border-zinc-300 px-4 focus:border-floresta";
const botao = "min-h-12 rounded-full bg-floresta px-4 font-bold text-white hover:bg-bosque disabled:opacity-50";
const linkInvalido = "O link é inválido ou expirou. Solicite outro.";
const regraSenha = "Use pelo menos 6 caracteres, incluindo maiúscula, minúscula e número.";

type Etapa = "verificando" | "solicitar" | "senha" | "concluido";
type ResultadoLink = "solicitar" | "senha" | "invalido";

export default function RedefinirSenhaPage() {
  const [auth] = useState(criarAuthRecuperacao);
  const verificacao = useRef<Promise<ResultadoLink> | null>(null);
  const [etapa, setEtapa] = useState<Etapa>("verificando");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    if (!verificacao.current) {
      const url = new URL(window.location.href);
      const params = new URLSearchParams(url.hash.slice(1));
      const access_token = params.get("access_token");
      const refresh_token = params.get("refresh_token");
      if (url.hash || url.search) window.history.replaceState(null, "", url.pathname);

      if (params.get("type") === "recovery" && access_token && refresh_token) {
        verificacao.current = auth.setSession({ access_token, refresh_token })
          .then(({ data, error }) => !error && data.session ? "senha" as const : "invalido" as const)
          .catch(() => "invalido" as const);
      } else {
        const veioDeUmLink = params.has("type") || params.has("error") || url.searchParams.has("error");
        verificacao.current = Promise.resolve(veioDeUmLink ? "invalido" : "solicitar");
      }
    }

    void verificacao.current.then((resultado) => {
      if (!ativo) return;
      setEtapa(resultado === "senha" ? "senha" : "solicitar");
      if (resultado === "invalido") setErro(linkInvalido);
    });
    return () => { ativo = false; };
  }, [auth]);

  async function solicitar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (ocupado || enviado) return;
    setOcupado(true);
    setErro("");
    try {
      await auth.resetPasswordForEmail(email.trim(), {
        redirectTo: new URL("/redefinir-senha", window.location.origin).href,
      });
      setEnviado(true);
    } catch {
      setErro("Não foi possível solicitar o link. Tente novamente.");
    } finally {
      setOcupado(false);
    }
  }

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (ocupado || etapa !== "senha") return;
    if (!senhaAtendePolitica(senha)) {
      setErro(regraSenha);
      return;
    }
    if (senha !== confirmacao) {
      setErro("As senhas precisam ser iguais.");
      return;
    }
    setOcupado(true);
    setErro("");
    try {
      const { error } = await auth.updateUser({ password: senha });
      if (error?.status === 401 || error?.code === "session_expired" || error?.code === "session_not_found") {
        setSenha("");
        setConfirmacao("");
        setEtapa("solicitar");
        setErro(linkInvalido);
        return;
      }
      if (error) {
        setErro(error.code === "same_password"
          ? "Escolha uma senha diferente da anterior."
          : "Não foi possível salvar a senha. Confira os requisitos e tente novamente.");
        return;
      }
      await auth.signOut({ scope: "global" }).catch(() => {});
      setSenha("");
      setConfirmacao("");
      setEtapa("concluido");
    } catch {
      setErro("Não foi possível salvar a senha. Tente novamente.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
      <h1 className="text-3xl font-bold text-floresta">{etapa === "senha" ? "Definir nova senha" : "Recuperar senha"}</h1>
      {etapa === "verificando" && <p role="status" className="mt-4">Verificando link…</p>}
      {etapa === "concluido" && <p role="status" className="mt-4">Senha alterada. Entre com a nova senha.</p>}
      {erro && <p role="alert" className="mt-4 font-semibold text-red-800">{erro}</p>}
      {etapa === "solicitar" && (enviado ? (
        <p role="status" className="mt-4">Se houver uma conta para esse e-mail, você receberá um link. Confira também o spam.</p>
      ) : (
        <form className="mt-6 flex flex-col gap-4 rounded-2xl bg-white p-6 shadow-sm" onSubmit={solicitar}>
          <label className="font-semibold">E-mail da conta
            <input className={campo} type="email" autoComplete="email" value={email}
              onChange={(event) => setEmail(event.target.value)} required disabled={ocupado} />
          </label>
          <button type="submit" className={botao} disabled={ocupado}>
            {ocupado ? "Enviando…" : "Enviar link de recuperação"}
          </button>
        </form>
      ))}
      {etapa === "senha" && (
        <form className="mt-6 flex flex-col gap-4 rounded-2xl bg-white p-6 shadow-sm" onSubmit={salvar}>
          <p id="regra-senha">{regraSenha}</p>
          <label className="font-semibold">Nova senha
            <input className={campo} type="password" autoComplete="new-password" value={senha}
              onChange={(event) => setSenha(event.target.value)} aria-describedby="regra-senha" required disabled={ocupado} />
          </label>
          <label className="font-semibold">Confirmar nova senha
            <input className={campo} type="password" autoComplete="new-password" value={confirmacao}
              onChange={(event) => setConfirmacao(event.target.value)} required disabled={ocupado} />
          </label>
          <button type="submit" className={botao} disabled={ocupado}>
            {ocupado ? "Salvando…" : "Salvar nova senha"}
          </button>
        </form>
      )}
      {etapa !== "verificando" && <Link href="/login" className="mt-6 self-start font-semibold text-floresta underline">Voltar ao login</Link>}
    </main>
  );
}
