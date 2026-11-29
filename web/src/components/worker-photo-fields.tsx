"use client";

import Image from "next/image";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { WORKER_DRAFT, WORKER_MEDIA_BUCKET, workerFetch, workerError, type WorkerPhoto } from "@/lib/worker-form-draft";

const photoButton = "inline-flex min-h-12 cursor-pointer items-center rounded-xl border-2 border-petroleo px-3 py-2 font-semibold text-petroleo focus-within:outline-3";

export async function compressPhoto(file: File) {
  const input = URL.createObjectURL(file);
  try {
    const image = new window.Image();
    image.src = input;
    await image.decode();
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image processing unavailable");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.8));
    if (!blob || blob.size > 2 * 1024 * 1024) throw new Error("Image too large");
    return blob;
  } finally {
    URL.revokeObjectURL(input);
  }
}

export default function WorkerPhotoFields({ accountId, media, selectedIds, onAdd, onRemove, onChoose, onBusy }: {
  accountId: string; media: WorkerPhoto[]; selectedIds: string[];
  onAdd: (photo: WorkerPhoto) => void; onRemove: (id: string) => void; onChoose: (id: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [kind, setKind] = useState<WorkerPhoto["kind"]>("portfolio");
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const [removed, setRemoved] = useState<WorkerPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [uploaded, setUploaded] = useState<string | null>(null);

  async function sendPhoto() {
    setError("");
    setFeedback("");
    if (busy) return;
    if (!file) { setError("Escolha uma foto antes de enviar."); return; }
    if (description.trim().length < 2) {
      setError("Descreva a foto. Por exemplo, torneira da cozinha que eu instalei.");
      document.getElementById("worker-photo-description")?.focus();
      return;
    }
    if (kind === "portfolio" && media.filter(photo => photo.kind === "portfolio").length >= 4) {
      setError("Você já escolheu quatro fotos de trabalhos. Tire uma da lista para enviar outra.");
      return;
    }
    setBusy(true);
    onBusy(true);
    try {
      let id = uploaded;
      if (!id) {
        const blob = await compressPhoto(file).catch(() => null);
        if (!blob) { setError("Não conseguimos preparar esta foto. Escolha uma imagem de até 2 MB depois de reduzida."); return; }
        const reservation = await workerFetch<{ id: string; token: string; path: string }>(
          accountId, WORKER_DRAFT + "/media", {
            method: "POST", body: JSON.stringify({ kind, description, size: blob.size }),
          });
        const { error: failure } = await supabase.storage.from(WORKER_MEDIA_BUCKET)
          .uploadToSignedUrl(reservation.path, reservation.token, blob, { contentType: "image/jpeg" });
        if (failure) {
          await workerFetch(accountId, WORKER_DRAFT + "/media/" + reservation.id, { method: "DELETE" }).catch(() => {});
          setError("Não foi possível enviar a foto. Confira a internet e tente de novo.");
          return;
        }
        id = reservation.id;
        setUploaded(id);
      }
      const photo = await workerFetch<WorkerPhoto>(accountId, WORKER_DRAFT + "/media/" + id + "/complete", { method: "POST" });
      onAdd(photo);
      setUploaded(null);
      setFile(null);
      setDescription("");
      setFeedback("Foto adicionada. Ela aparece no seu perfil depois que você salvar.");
    } catch (failure) {
      setError(workerError(failure));
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }

  function choose(next: File | undefined) {
    if (!next) return;
    if (uploaded) void workerFetch(accountId, WORKER_DRAFT + "/media/" + uploaded, { method: "DELETE" }).catch(() => {});
    setUploaded(null);
    setFile(next);
    setError("");
    setFeedback("Foto escolhida. Descreva a imagem para continuar.");
  }

  return <section id="worker-media_ids" tabIndex={-1} className="grid gap-4">
    <p>Adicionar fotos é opcional. Confira se a imagem está pronta para ficar no seu perfil público.</p>
    <ul className="grid gap-3">
      {selectedIds.map(id => {
        const photo = media.find(item => item.id === id);
        return <li key={id} className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-zinc-600 p-3">
          {photo?.url && <Image unoptimized src={photo.url} alt={photo.description} width={88} height={88}
            className="aspect-square rounded-lg object-cover" />}
          <div className="flex-1">
            <p>{photo?.kind === "avatar" ? "Foto do perfil" : "Foto de um trabalho"}</p>
            <p>{photo?.description ?? "Foto indisponível"}</p>
          </div>
          <button className={photoButton} type="button" disabled={busy} aria-label={"Remover foto: " + (photo?.description ?? "foto indisponível")}
            onClick={() => { onRemove(id); setRemoved(photo ?? null); setFeedback("Foto retirada da lista."); }}>Remover foto</button>
        </li>;
      })}
    </ul>
    {removed && !selectedIds.includes(removed.id) && <button type="button" className={photoButton + " justify-self-start"} onClick={() => {
      if ((removed.kind === "avatar" && media.some(photo => photo.kind === "avatar")) ||
        (removed.kind === "portfolio" && media.filter(photo => photo.kind === "portfolio").length >= 4)) {
        setError("Tire uma foto da lista antes de colocar esta de volta.");
        return;
      }
      onChoose(removed.id); setRemoved(null); setFeedback("Foto colocada de volta.");
    }}>Desfazer remoção</button>}
    <div className="grid gap-1">
      <label htmlFor="worker-photo-kind" className="font-semibold">Onde a foto vai aparecer (opcional)</label>
      <p id="worker-photo-kind-help">Por exemplo, escolha uma foto de um trabalho que você fez.</p>
      <select id="worker-photo-kind" disabled={busy || Boolean(uploaded)} value={kind} aria-describedby="worker-photo-kind-help"
        onChange={event => setKind(event.target.value as WorkerPhoto["kind"])}
        className="min-h-12 rounded-xl border-2 border-zinc-600 px-3">
        <option value="portfolio">Foto de um trabalho</option><option value="avatar">Foto do perfil</option>
      </select>
    </div>
    <div className="flex flex-wrap gap-2">
      <label className={photoButton}>Tirar foto
        <input type="file" className="sr-only" aria-label="Tirar foto" accept="image/*" capture="environment" disabled={busy}
          onChange={event => { choose(event.target.files?.[0]); event.target.value = ""; }} />
      </label>
      <label className={photoButton}>Escolher foto
        <input type="file" className="sr-only" aria-label="Escolher foto" accept="image/*" disabled={busy}
          onChange={event => { choose(event.target.files?.[0]); event.target.value = ""; }} />
      </label>
    </div>
    {file && <>
      <div className="grid gap-1">
        <label className="font-semibold" htmlFor="worker-photo-description">Descrição da foto (obrigatória se enviar)</label>
        <p id="worker-photo-help">Por exemplo, torneira da cozinha que eu instalei.</p>
        <input id="worker-photo-description" aria-describedby="worker-photo-help" maxLength={180} disabled={busy || Boolean(uploaded)}
          className="min-h-12 rounded-xl border-2 border-zinc-600 px-3" value={description} onChange={event => setDescription(event.target.value)} />
      </div>
      <button type="button" className={photoButton + " justify-self-start"} disabled={busy} onClick={sendPhoto}>
        {busy ? "Enviando foto…" : uploaded ? "Tentar salvar foto novamente" : "Adicionar foto"}
      </button>
    </>}
    {error && <p role="alert" className="font-semibold text-red-800">{error}</p>}
    <p role="status">{feedback}</p>
  </section>;
}
