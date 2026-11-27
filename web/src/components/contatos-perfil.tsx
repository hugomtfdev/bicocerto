"use client";

import { useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api";
import type { PreferenciasContato } from "@/lib/types";

export default function ContatosPerfil({ inicial }: { inicial: PreferenciasContato }) {
  const [dados, setDados] = useState(inicial);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState("");
  async function salvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setMensagem("");
    try {
      await apiFetch("/api/workers/me/contatos", { method: "PUT", body: JSON.stringify(dados) });
      setMensagem("Opções de contato salvas.");
    } catch (erro) {
      setMensagem(erro instanceof Error ? erro.message : "Tente salvar novamente.");
    } finally {
      setSalvando(false);
    }
  }
  return <form onSubmit={salvar} className="rounded-2xl border-2 border-zinc-200 bg-white p-6">
    <fieldset disabled={salvando} className="grid gap-3">
      <legend className="mb-2 text-xl font-bold text-petroleo">Contato no perfil público</legend>
      <label htmlFor="numero">Confira o número com DDD que deseja divulgar</label>
      <input id="numero" type="tel" value={dados.telefone} className="min-h-12 rounded-xl border px-3"
        onChange={e => setDados({ ...dados, telefone: e.target.value })} />
      <label className="flex min-h-12 items-center gap-3"><input type="checkbox" checked={dados.divulgar_ligacao}
        onChange={e => setDados({ ...dados, divulgar_ligacao: e.target.checked })} /> Exibir Ligar</label>
      <label className="flex min-h-12 items-center gap-3"><input type="checkbox" checked={dados.divulgar_whatsapp}
        onChange={e => setDados({ ...dados, divulgar_whatsapp: e.target.checked })} /> Exibir Chamar no WhatsApp</label>
      <p>Quem abrir o WhatsApp poderá ver seu número. Desmarque as duas opções para receber apenas pedidos pelo BicoCerto.</p>
      <button className="acao">{salvando ? "Salvando…" : "Salvar contatos"}</button>
    </fieldset>
    <p role="status">{mensagem}</p>
  </form>;
}
