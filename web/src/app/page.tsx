import Link from "next/link";

// Passos que explicam o app pra quem chega pela primeira vez.
const PASSOS = [
  { numero: "1", titulo: "Escolha o trabalhador", texto: "Veja o perfil, o que ele faz e a nota que os clientes deram." },
  { numero: "2", titulo: "Envie o pedido", texto: "Conte o que você precisa. O trabalhador decide se aceita." },
  { numero: "3", titulo: "Combine pelo chat", texto: "Se ele aceitar, vocês conversam e combinam os detalhes." },
];

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <section className="bg-petroleo px-6 py-16 text-center text-white">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Bico<span className="text-ambar">Certo</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-xl text-white/90">
          Ofereça seu trabalho ou encontre quem faça um serviço em Morro Agudo.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-4">
          <Link href="/trabalhadores" className="flex min-h-12 items-center rounded-full bg-white px-6 font-bold text-petroleo">Encontrar profissional</Link>
          <Link
            href="/cadastro?oferecer=1"
            className="flex min-h-12 items-center rounded-full bg-ambar px-8 text-lg font-bold text-zinc-900 hover:bg-ambar-escuro"
          >
            Oferecer meu trabalho
          </Link>
          <Link
            href="/login"
            className="flex min-h-12 items-center rounded-full border-2 border-white px-8 text-lg font-bold hover:bg-petroleo-escuro"
          >
            Entrar
          </Link>
        </div>
      </section>

      <section className="mx-auto w-full max-w-3xl px-6 py-14">
        <h2 className="text-center text-2xl font-bold text-petroleo">Para quem oferece serviços</h2>
        <p className="mx-auto mt-3 max-w-xl text-lg text-zinc-700">Ao criar sua conta, escolha a opção de oferecer serviços. Adicione ao perfil o que você faz. Quando alguém enviar um pedido, ele aparecerá no seu painel. Aceite para conversar sobre valor, horário e local.</p>
        <h2 className="mt-10 text-center text-2xl font-bold text-petroleo">Para quem precisa de um serviço</h2>
        <ol className="mt-8 flex flex-col gap-4">
          {PASSOS.map((passo) => (
            <li key={passo.numero} className="flex items-start gap-4 rounded-2xl bg-white p-5 shadow-sm">
              <span
                aria-hidden="true"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ambar text-xl font-bold"
              >
                {passo.numero}
              </span>
              <div>
                <h3 className="text-xl font-bold">{passo.titulo}</h3>
                <p className="mt-1 text-zinc-700">{passo.texto}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
