import Icone from "./icone";

// Mostra a nota média com estrela e em texto ("4,8 de 5 · 12 avaliações").
// A estrela é só enfeite; a informação está no texto, que o leitor de tela lê.
export default function Nota({ nota, total }: { nota: number | null; total: number }) {
  if (nota === null) {
    return <span className="text-secundario">Ainda sem avaliações</span>;
  }

  const notaTexto = nota.toFixed(1).replace(".", ",");

  return (
    <span className="text-foreground">
      <span aria-hidden="true" className="text-petroleo">
        <Icone nome="star" />
      </span>{" "}
      <strong>{notaTexto} de 5</strong> · {total} {total === 1 ? "avaliação" : "avaliações"}
    </span>
  );
}
