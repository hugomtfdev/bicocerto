"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { WorkerProfile } from "@/lib/types";
import { lerPublico } from "@/lib/api";
import { areasDoTrabalhador, nomeSubcategoria } from "@/lib/categorias";
import Navbar from "@/components/navbar";
import Avatar from "@/components/avatar";
import BadgesAreasServico from "@/components/badges-areas-servico";
import Nota from "@/components/nota";

function exibirNumero(numero: string) {
  return `(${numero.slice(0, 2)}) ${numero.slice(2, -4)}-${numero.slice(-4)}`;
}

export default function PerfilTrabalhadorPage() {


  // O "[id]" do nome da pasta vira um parâmetro da URL: /trabalhadores/<id>
  const { id } = useParams<{ id: string }>();

  const [perfil, setPerfil] = useState<WorkerProfile | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    lerPublico<WorkerProfile>(`/api/workers/${id}`, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setPerfil(data); })
      .catch(err => { if (!controller.signal.aborted) setErro(err.message); })
      .finally(() => { if (!controller.signal.aborted) setCarregando(false); });
    return () => controller.abort();
  }, [id]);

  const primeiroNome = perfil ? perfil.nome.split(" ")[0] : "";
  const contatos = perfil?.contatos;

  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <Link href="/trabalhadores" className="font-semibold text-floresta underline">
          ← Voltar para a busca
        </Link>

        {erro && (
          <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 font-semibold text-red-800">
            {erro} <button className="acao" onClick={() => window.location.reload()}>Tentar novamente</button>
          </p>
        )}
        {carregando && <p className="mt-6 text-zinc-700">Carregando...</p>}

        {perfil && perfil.id === id && (
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[.85fr_1.15fr]">
            <section className="flex flex-col items-start rounded-2xl bg-white p-6 shadow-sm lg:row-span-2">
              <Avatar nome={perfil.nome} tamanho="grande" />
              <h1 className="mt-4 text-3xl font-bold text-floresta">{perfil.nome}</h1>
              <div className="mt-2">
                <BadgesAreasServico areas={areasDoTrabalhador(perfil)} categorias={perfil.categorias} />
              </div>
              <p className="mt-2 text-lg">
                <Nota nota={perfil.nota_media} total={perfil.total_avaliacoes} />
              </p>
              <p className="mt-1 text-zinc-700">
                {perfil.cidade}
              </p>
              {perfil.bio && <p className="mt-4 text-lg text-zinc-800">{perfil.bio}</p>}

              {perfil.prefere_whatsapp && (
                <p className="mt-4 font-semibold text-floresta">Prefere conversar pelo WhatsApp</p>
              )}
              {contatos && (
                <section aria-labelledby="perfil-contatos" className="mt-4 w-full">
                  <h2 id="perfil-contatos" className="font-bold text-floresta">Contatos</h2>
                  <ul className="mt-1 flex flex-col gap-1 font-semibold text-floresta [&_a]:inline-flex [&_a]:min-h-10 [&_a]:items-center [&_a]:underline">
                    {contatos.whatsapp && <li><a href={`https://wa.me/55${contatos.whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp {exibirNumero(contatos.whatsapp)}</a></li>}
                    {contatos.instagram && <li><a href={contatos.instagram} target="_blank" rel="noopener noreferrer">Instagram</a></li>}
                    {contatos.facebook && <li><a href={contatos.facebook} target="_blank" rel="noopener noreferrer">Facebook</a></li>}
                  </ul>
                </section>
              )}
              <Link
                href={`/trabalhadores/${perfil.id}/pedido`}
                className="mt-6 flex min-h-14 w-full items-center justify-center rounded-full bg-floresta px-6 text-xl font-bold text-white hover:bg-bosque"
              >
                Fazer pedido pelo BicoCerto
              </Link>
            </section>

            <section aria-labelledby="titulo-servicos">
              <h2 id="titulo-servicos" className="text-2xl font-bold text-floresta">
                O que {primeiroNome} faz
              </h2>
              {perfil.servicos.length === 0 ? (
                <p className="mt-3 rounded-xl bg-white p-5 text-zinc-700">
                  {primeiroNome} ainda não cadastrou os serviços. Você pode enviar um pedido descrevendo o que precisa.
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-3">
                  {perfil.servicos.map((s) => (
                    <li key={s.id} className="rounded-2xl bg-white p-5 shadow-sm">
                      <h3 className="text-xl font-bold">{s.titulo}</h3>
                      <p className="text-zinc-700">{nomeSubcategoria(s.subcategoria)}</p>
                      {s.descricao && <p className="mt-2 text-zinc-800">{s.descricao}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="titulo-avaliacoes">
              <h2 id="titulo-avaliacoes" className="text-2xl font-bold text-floresta">
                O que dizem os clientes
              </h2>
              {perfil.avaliacoes.length === 0 ? (
                <p className="mt-3 rounded-xl bg-white p-5 text-zinc-700">
                  {primeiroNome} ainda não recebeu avaliações.
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-3">
                  {perfil.avaliacoes.map((a, i) => (
                    <li key={i} className="rounded-2xl bg-white p-5 shadow-sm">
                      <p className="font-bold">
                        <span aria-hidden="true" className="text-floresta">
                          {"★".repeat(a.nota)}
                        </span>{" "}
                        Nota {a.nota} de 5
                      </p>
                      {a.comentario && <p className="mt-2 text-zinc-800">{a.comentario}</p>}
                      <p className="mt-2 text-zinc-600">{new Date(a.criado_em).toLocaleDateString("pt-BR")}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </main>
    </>
  );
}
