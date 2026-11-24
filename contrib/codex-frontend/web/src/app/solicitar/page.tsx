import { redirect } from "next/navigation";

// A solicitação antiga ("aberta para todos") foi substituída pela escolha
// direta de um trabalhador em /trabalhadores. Quem acessar /solicitar
// vai direto para a busca de trabalhadores.
export default function SolicitarRedirectPage() {
  redirect("/trabalhadores");
}
