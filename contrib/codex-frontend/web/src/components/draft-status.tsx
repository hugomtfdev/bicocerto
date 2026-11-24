import { DRAFT_POLICY } from "@/lib/policies";

export default function DraftStatus({ id, saved, available }: { id: string; saved: boolean; available: boolean }) {
  return <p id={id} className="text-sm text-zinc-600">
    {!available ? "O navegador bloqueou o rascunho nesta aba. Mantenha a tela aberta para preservar os campos."
      : saved ? "Rascunho recuperável nesta aba por até " + DRAFT_POLICY.maxAgeHours + " horas. É removido após confirmar ou sair da conta."
        : "Os campos editados serão guardados nesta aba; senhas não são salvas."}
  </p>;
}
