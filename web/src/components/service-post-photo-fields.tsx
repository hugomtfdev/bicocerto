"use client";

import Image from "next/image";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { POSTS, POST_MEDIA_BUCKET, postError, postFetch, type PostPhoto } from "@/lib/service-posts";
import { compressPhoto } from "./worker-photo-fields";

const photoControl = "inline-flex min-h-12 cursor-pointer items-center rounded-xl border-2 border-petroleo px-3 py-2 font-semibold text-petroleo";
type PhotoChange = { photo: PostPhoto | null; revision: number };

export default function ServicePostPhotoFields({ postId, photos, onChange, onBusy }: {
  postId: string; photos: PostPhoto[];
  onChange: (photo: PostPhoto | null, revision: number, removed?: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const [staged, setStaged] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const route = POSTS + "/" + postId + "/media";

  async function add() {
    if (!file || busy) return;
    setBusy(true);
    onBusy(true);
    setError("");
    setNotice("");
    try {
      let id = staged;
      if (!id) {
        const blob = await compressPhoto(file).catch(() => null);
        if (!blob) throw new Error("Image preparation failed");
        const upload = await postFetch<{ id: string; path: string; token: string }>(route, {
          method: "POST", body: JSON.stringify({ size: blob.size, description }),
        });
        const { error: storageError } = await supabase.storage.from(POST_MEDIA_BUCKET)
          .uploadToSignedUrl(upload.path, upload.token, blob, { contentType: "image/jpeg" });
        if (storageError) {
          await postFetch(route + "/" + upload.id, { method: "DELETE" }).catch(() => {});
          throw new Error("Image upload failed");
        }
        id = upload.id;
        setStaged(id);
      }
      const saved = await postFetch<PhotoChange>(route + "/" + id + "/complete", { method: "POST" });
      onChange(saved.photo, saved.revision);
      setStaged(null);
      setFile(null);
      setDescription("");
      setNotice("Foto adicionada.");
    } catch (failure) {
      setError(failure instanceof Error && failure.message === "Image preparation failed"
        ? "Escolha uma imagem JPG ou PNG de até 2 MB depois de reduzida." : postError(failure));
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }

  function choose(image: File | undefined) {
    if (!image) return;
    if (staged) void postFetch(route + "/" + staged, { method: "DELETE" }).catch(() => {});
    setStaged(null);
    setFile(image);
    setError("");
    setNotice("Foto escolhida. Você pode escrever uma descrição curta.");
  }

  async function remove(id: string) {
    if (busy) return;
    setBusy(true);
    onBusy(true);
    setError("");
    try {
      const result = await postFetch<PhotoChange>(route + "/" + id, { method: "DELETE" });
      onChange(null, result.revision, id);
      setNotice("Foto removida.");
    } catch (failure) { setError(postError(failure)); }
    finally { setBusy(false); onBusy(false); }
  }

  return <section className="grid gap-3">
    <h3 className="font-bold">Fotos (opcional)</h3>
    <p>Escolha até três fotos do serviço. Confira se o que aparece na foto pode ser visto por profissionais da região.</p>
    <ul className="grid gap-2">
      {photos.map(photo => <li key={photo.id} className="flex flex-wrap items-center gap-2">
        {photo.url && <Image unoptimized width={84} height={84} alt={photo.description || "Foto do pedido"}
          className="aspect-square rounded-lg object-cover" src={photo.url} />}
        <button type="button" disabled={busy} className={photoControl} onClick={() => void remove(photo.id)}>Remover foto</button>
      </li>)}
    </ul>
    {photos.length < 3 && <div className="flex flex-wrap gap-2">
      <label className={photoControl + " focus-within:outline-3 focus-within:outline-offset-2"}>Tirar foto
        <input type="file" className="sr-only" aria-label="Tirar foto do pedido" accept="image/*" capture="environment" disabled={busy}
          onChange={event => { choose(event.target.files?.[0]); event.target.value = ""; }} />
      </label>
      <label className={photoControl + " focus-within:outline-3 focus-within:outline-offset-2"}>Escolher foto
        <input type="file" className="sr-only" aria-label="Escolher foto do pedido" accept="image/*" disabled={busy}
          onChange={event => { choose(event.target.files?.[0]); event.target.value = ""; }} />
      </label>
    </div>}
    {file && <>
      <label htmlFor="post-photo-description" className="font-semibold">Descrição da foto (opcional)</label>
      <p id="post-photo-description-help">Por exemplo, torneira da cozinha com vazamento.</p>
      <input id="post-photo-description" aria-describedby="post-photo-description-help" className="min-h-12 rounded-xl border-2 border-zinc-600 px-3"
        maxLength={180} disabled={busy || Boolean(staged)} value={description} onChange={event => setDescription(event.target.value)} />
      <button type="button" className={photoControl + " justify-self-start"} onClick={add} disabled={busy}>
        {busy ? "Enviando foto…" : staged ? "Tentar salvar foto novamente" : "Adicionar foto"}
      </button>
    </>}
    {error && <p role="alert" className="font-semibold text-red-800">{error}</p>}
    <p role="status">{notice}</p>
  </section>;
}
