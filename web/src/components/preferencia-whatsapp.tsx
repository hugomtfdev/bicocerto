"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";

export default function PreferenciaWhatsApp({ inicial }: { inicial: boolean }) {
  const [preferencia, setPreferencia] = useState(inicial);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState("");

  async function alterar(ativa: boolean) {
    setSalvando(true);
    setMensagem("");
    try {
      await apiFetch("/api/workers/me", {
        method: "PUT",
        body: JSON.stringify({ prefere_whatsapp: ativa }),
      });
      setPreferencia(ativa);
      setMensagem("Preferência salva.");
    } catch {
      setMensagem("Não foi possível salvar. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  return <section className="rounded-2xl border-2 border-zinc-200 bg-white p-6">
    <label className="flex min-h-12 items-center gap-3 font-semibold text-petroleo">
      <input type="checkbox" checked={preferencia} disabled={salvando}
        onChange={e => alterar(e.target.checked)} className="h-5 w-5 shrink-0 accent-petroleo" />
      Mostrar no perfil que prefiro conversar pelo WhatsApp
    </label>
    <p role="status">{salvando ? "Salvando…" : mensagem}</p>
  </section>;
}
