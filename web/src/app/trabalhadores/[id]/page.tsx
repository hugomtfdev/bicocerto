"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { WorkerProfile } from "@/lib/types";
import { apiFetch } from "@/lib/api";
import { nomeCategoria, nomeSubcategoria } from "@/lib/categorias";
import { useExigirLogin } from "@/lib/use-exigir-login";
import Navbar from "@/components/navbar";
import Avatar from "@/components/avatar";
import Nota from "@/components/nota";
import Icone, { Estrelas } from "@/components/icone";

export default function PerfilTrabalhadorPage() {
  useExigirLogin();

  // O "[id]" do nome da pasta vira um parâmetro da URL: /trabalhadores/<id>
  const { id } = useParams<{ id: string }>();

  const [perfil, setPerfil] = useState<WorkerProfile | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<WorkerProfile>(`/api/workers/${id}`)
      .then((data) => setPerfil(data))
      .catch((err) => setErro(err instanceof Error ? err.message : "Não foi possível carregar o perfil."))
      .finally(() => setCarregando(false));
  }, [id]);

  const primeiroNome = perfil ? perfil.nome.split(" ")[0] : "";

  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
        <Link href="/trabalhadores" className="font-semibold text-petroleo underline">
          ← Voltar para a busca
        </Link>

        {erro && (
          <p role="alert" className="mt-6 rounded-xl bg-creme border-l-4 border-status-recusado px-4 py-3 font-semibold text-foreground">
            {erro}
          </p>
        )}
        {carregando && <p className="mt-6 text-secundario">Carregando...</p>}

        {perfil && (
          <>
            <section className="mt-6 flex flex-col items-center rounded-2xl bg-white p-6 text-center shadow-sm">
              <Avatar nome={perfil.nome} tamanho="grande" />
              <h1 className="mt-4 text-3xl font-bold text-petroleo">{perfil.nome}</h1>
              <p className="mt-1 text-secundario">{perfil.categorias.map(nomeCategoria).join(" · ")}</p>
              <p className="mt-2 text-lg">
                <Nota nota={perfil.nota_media} total={perfil.total_avaliacoes} />
              </p>
              <p className="mt-1 text-secundario">
                <Icone nome="map-pin" /> {perfil.cidade}
              </p>
              {perfil.bio && <p className="mt-4 text-lg text-foreground">{perfil.bio}</p>}

              <Link
                href={`/trabalhadores/${perfil.id}/pedido`}
                className="mt-6 flex min-h-14 w-full items-center justify-center rounded-pill bg-ambar px-6 text-xl font-bold text-foreground hover:bg-ambar-escuro"
              >
                Enviar pedido para {primeiroNome}
              </Link>
            </section>

            <section className="mt-8" aria-labelledby="titulo-servicos">
              <h2 id="titulo-servicos" className="text-2xl font-bold text-petroleo">
                O que {primeiroNome} faz
              </h2>
              {perfil.servicos.length === 0 ? (
                <p className="mt-3 rounded-xl bg-white p-5 text-secundario">
                  {primeiroNome} ainda não cadastrou os serviços. Você pode enviar um pedido descrevendo o que precisa.
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-3">
                  {perfil.servicos.map((s) => (
                    <li key={s.id} className="rounded-2xl bg-white p-5 shadow-sm">
                      <h3 className="text-xl font-bold">{s.titulo}</h3>
                      <p className="text-secundario">{nomeSubcategoria(s.subcategoria)}</p>
                      {s.descricao && <p className="mt-2 text-foreground">{s.descricao}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="mt-8" aria-labelledby="titulo-avaliacoes">
              <h2 id="titulo-avaliacoes" className="text-2xl font-bold text-petroleo">
                O que dizem os clientes
              </h2>
              {perfil.avaliacoes.length === 0 ? (
                <p className="mt-3 rounded-xl bg-white p-5 text-secundario">
                  {primeiroNome} ainda não recebeu avaliações.
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-3">
                  {perfil.avaliacoes.map((a, i) => (
                    <li key={i} className="rounded-2xl bg-white p-5 shadow-sm">
                      <p className="font-bold">
                        <span aria-hidden="true" className="text-petroleo">
                          <Estrelas nota={a.nota} />
                        </span>{" "}
                        Nota {a.nota} de 5
                      </p>
                      {a.comentario && <p className="mt-2 text-foreground">{a.comentario}</p>}
                      <p className="mt-2 text-secundario">{new Date(a.criado_em).toLocaleDateString("pt-BR")}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </>
  );
}
