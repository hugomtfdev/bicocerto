import type { Metadata } from "next";
import { SinalDePresenca } from "@/components/presenca";
import "./globals.css";

export const metadata: Metadata = {
  title: "BicoCerto",
  description: "Plataforma de intermediação de serviços para trabalhadores informais",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        <SinalDePresenca />
        {children}
      </body>
    </html>
  );
}
