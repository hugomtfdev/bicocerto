import type { Metadata } from "next";
import "./globals.css";
import NetworkStatus from "@/components/network-status";
import { SessionProvider } from "@/components/session-provider";

export const metadata: Metadata = {
  title: "BicoCerto",
  description: "Plataforma de intermediação de serviços para trabalhadores informais",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans"><SessionProvider><a href="#conteudo-principal" className="sr-only focus:not-sr-only focus:p-4 focus:font-bold">Pular para o conteúdo principal</a><NetworkStatus />{children}</SessionProvider></body>
    </html>
  );
}
