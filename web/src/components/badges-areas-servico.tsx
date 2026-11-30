import { areaPorValor, nomeCategoria } from "@/lib/categorias";
import type { ServiceCategory } from "@/lib/types";

// Mostra as áreas de serviço do trabalhador em destaque. Sem áreas (perfil
// antigo), mostra o nome das categorias.
export default function BadgesAreasServico({
  areas, categorias, centralizado,
}: { areas: string[]; categorias: ServiceCategory[]; centralizado?: boolean }) {
  const alinhamento = centralizado ? "justify-center" : "";
  if (areas.length === 0) {
    return <p className="text-zinc-700">{categorias.map(nomeCategoria).join(" · ")}</p>;
  }
  return (
    <ul aria-label="Áreas de serviço" className={`flex flex-wrap gap-2 ${alinhamento}`}>
      {areas.map((valor) => {
        const area = areaPorValor(valor);
        return (
          <li key={valor} className="rounded-full bg-petroleo/10 px-3 py-1 font-semibold text-petroleo">
            <span aria-hidden="true">{area?.icone ?? "•"}</span> {area?.label ?? valor}
          </li>
        );
      })}
    </ul>
  );
}
