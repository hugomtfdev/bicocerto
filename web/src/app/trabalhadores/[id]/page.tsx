"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import type { WorkerProfile } from "@/lib/types";
import { lerPublico } from "@/lib/api";
import { nomeCategoria, nomeSubcategoria } from "@/lib/categorias";
import Navbar from "@/components/navbar";
import Avatar from "@/components/avatar";
import Nota from "@/components/nota";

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

  const portrait = perfil?.media?.find(photo => photo.kind === "avatar" && photo.url);
  const portfolio = perfil?.media?.filter(photo => photo.kind === "portfolio" && photo.url) ?? [];
  const primeiroNome = perfil ? perfil.nome.split(" ")[0] : "";

  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
        <Link href="/trabalhadores" className="font-semibold text-petroleo underline">
          ← Voltar para a busca
        </Link>

        {erro && (
          <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 font-semibold text-red-800">
            {erro} <button className="acao" onClick={() => window.location.reload()}>Tentar novamente</button>
          </p>
        )}
        {carregando && <p className="mt-6 text-zinc-700">Carregando...</p>}

        {perfil && perfil.id === id && (
          <>
            <section className="mt-6 flex flex-col items-center rounded-2xl bg-white p-6 text-center shadow-sm">
              {portrait?.url ? <Image unoptimized src={portrait.url} alt={portrait.description}
                width={96} height={96} className="aspect-square rounded-full object-cover" />
                : <Avatar nome={perfil.nome} tamanho="grande" />}
              <h1 className="mt-4 text-3xl font-bold text-petroleo">{perfil.nome}</h1>
              <p className="mt-1 text-zinc-700">{perfil.categorias.map(nomeCategoria).join(" · ")}</p>
              <p className="mt-2 text-lg">
                <Nota nota={perfil.nota_media} total={perfil.total_avaliacoes} />
              </p>
              <p className="mt-1 text-zinc-700">
                <span aria-hidden="true">📍</span> {perfil.cidade}
              </p>

              {!!perfil.service_areas?.length && <p className="mt-2">Atende em {perfil.service_areas.join(", ")}</p>}
              {perfil.bio && <p className="mt-4 text-lg text-zinc-800">{perfil.bio}</p>}
              {portfolio.length > 0 && <section className="mt-4 grid w-full gap-3">
                <h2 className="font-bold">Fotos de trabalhos</h2>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {portfolio.map(photo => <li key={photo.id}>
                    <Image unoptimized src={photo.url!} alt={photo.description} width={280} height={180}
                      className="w-full rounded-lg object-contain" />
                  </li>)}
                </ul>
              </section>}

              {perfil.prefere_whatsapp && (
                <p className="mt-4 font-semibold text-petroleo">Prefere conversar pelo WhatsApp</p>
              )}
              <Link
                href={`/trabalhadores/${perfil.id}/pedido`}
                className="mt-6 flex min-h-14 w-full items-center justify-center rounded-full bg-ambar px-6 text-xl font-bold text-zinc-900 hover:bg-ambar-escuro"
              >
                Fazer pedido pelo BicoCerto
              </Link>
            </section>

            <section className="mt-8" aria-labelledby="titulo-servicos">
              <h2 id="titulo-servicos" className="text-2xl font-bold text-petroleo">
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

            <section className="mt-8" aria-labelledby="titulo-avaliacoes">
              <h2 id="titulo-avaliacoes" className="text-2xl font-bold text-petroleo">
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
                        <span aria-hidden="true" className="text-ambar">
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
          </>
        )}
      </main>
    </>
  );
}
