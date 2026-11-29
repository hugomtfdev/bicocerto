"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import Navbar from "@/components/navbar";
import { useExigirLogin } from "@/lib/use-exigir-login";

export default function ServicePostPage({ title, back, children }: { title: string; back: string; children: ReactNode }) {
  useExigirLogin();
  return <>
    <Navbar />
    <main className="mx-auto grid w-full max-w-3xl gap-4 px-4 py-7">
      <Link href={back} className="inline-flex min-h-12 w-fit items-center font-semibold text-petroleo underline">Voltar</Link>
      <h1 className="text-3xl font-bold text-petroleo">{title}</h1>
      {children}
    </main>
  </>;
}
