import Link from "next/link";

import Navbar from "@/components/navbar";
import { CATEGORIAS, IDS_CATEGORIAS } from "@/lib/categorias";

// Passos que explicam o app pra quem chega pela primeira vez.
const PASSOS = [
  { numero: "1", titulo: "Escolha o trabalhador", texto: "Veja o perfil, o que ele faz e a nota que os clientes deram." },
  { numero: "2", titulo: "Envie o pedido", texto: "Conte o que você precisa. O trabalhador decide se aceita." },
  { numero: "3", titulo: "Combine pelo chat", texto: "Se ele aceitar, vocês conversam e combinam os detalhes." },
];

export default function Home() {
  return <>
    <Navbar />
    <main className="mx-auto w-full max-w-6xl px-6">
      <section className="grid items-center gap-10 py-14 lg:grid-cols-[1.2fr_1fr] lg:py-24">
        <div>
          <h1 className="max-w-xl text-4xl leading-tight font-bold tracking-tight text-foreground lg:text-5xl">Encontre quem faça o serviço em Morro Agudo.</h1>
          <p className="mt-4 max-w-md text-lg text-zinc-600">Conheça profissionais da cidade e combine os detalhes do serviço diretamente com eles.</p>
          <div className="mt-7 flex flex-wrap items-center gap-5">
            <Link className="acao" href="/trabalhadores">Encontrar profissional</Link>
            <Link className="font-semibold text-floresta underline underline-offset-4" href="/cadastro?oferecer=1">Oferecer meu trabalho</Link>
          </div>
        </div>
        <div className="rounded-2xl bg-folha p-6 sm:p-8">
          <h2 className="mb-3 text-xl font-semibold text-floresta">Explore por tipo de serviço</h2>
          {IDS_CATEGORIAS.map(id => <Link key={id} href={`/trabalhadores?categoria=${id}`}
            className="group flex items-center justify-between gap-3 border-t border-floresta/25 py-5">
            <div><strong className="block group-hover:underline">{CATEGORIAS[id].label}</strong>
              <span className="text-sm text-zinc-700">{CATEGORIAS[id].subcategorias.map(area => area.label).join(" · ")}</span></div>
            <span aria-hidden="true">→</span>
          </Link>)}
        </div>
      </section>
      <section className="border-t border-zinc-300 py-8">
        <h2 className="text-2xl font-semibold">Como pedir um serviço</h2>
        <ol className="mt-5 grid gap-6 md:grid-cols-3">
          {PASSOS.map(passo => <li key={passo.numero}><h3 className="font-semibold text-floresta">{passo.numero}. {passo.titulo}</h3>
            <p className="mt-1 text-zinc-600">{passo.texto}</p></li>)}
        </ol>
      </section>
    </main>
  </>;
}
