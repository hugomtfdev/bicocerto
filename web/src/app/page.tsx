import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <h1 className="text-4xl font-bold tracking-tight">BicoCerto</h1>
      <p className="mt-3 max-w-md text-zinc-600">
        Conectando trabalhadores informais a moradores de Morro Agudo que precisam de
        manutenção residencial ou serviços domésticos.
      </p>

      <div className="mt-8 flex gap-4">
        <Link
          href="/cadastro"
          className="rounded-full bg-zinc-900 px-6 py-3 text-sm font-medium text-white hover:bg-zinc-700"
        >
          Criar conta
        </Link>
        <Link
          href="/login"
          className="rounded-full border border-zinc-300 px-6 py-3 text-sm font-medium hover:bg-zinc-100"
        >
          Entrar
        </Link>
      </div>
    </main>
  );
}
