import type { NextFunction, Request, Response } from "express";
import { supabase } from "../config/supabase";
import type { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { HttpError } from "../middlewares/error.middleware";
import {
  PILOT_CITY, SERVICE_NEIGHBORHOODS, UUID, prepareWorkerProfile, readDraftValues, readVersion, record,
} from "../lib/worker-profile-validation";
import {
  includeMediaUrls, listWorkerMedia, MAX_IMAGE_BYTES, normalizeWorkerImage, publishedPath, stagingPath,
  WORKER_MEDIA_BUCKET, type WorkerMedia,
} from "../lib/image-uploads";

const EDITABLE_WORKER = "id, nome, email, telefone, cidade, bio, categorias, prefere_whatsapp, service_neighborhoods, profile_revision";

async function assertDraftAccess(userId: string) {
  const { data, error } = await supabase.from("contractors").select("id").eq("id", userId).maybeSingle();
  if (error) throw new HttpError(503, "Não foi possível conferir sua conta. Tente de novo.");
  if (data) throw new HttpError(403, "Esta conta é de morador. Entre com sua conta de trabalhador.");
}

function owner(req: Request) {
  return (req as AuthenticatedRequest).user;
}

export async function getWorkerDraft(req: Request, res: Response, next: NextFunction) {
  try {
    const user = owner(req);
    await assertDraftAccess(user.id);
    const { data, error } = await supabase.from("worker_form_drafts").select("step, form_values, version, updated_at, expires_at")
      .eq("user_id", user.id).gt("expires_at", new Date().toISOString()).maybeSingle();
    if (error) throw new HttpError(503, "Não foi possível abrir o rascunho. Tente de novo.");
    const media = data ? await listWorkerMedia(user.id, ["ready", "published"]) : [];
    res.set("Cache-Control", "no-store").json({ draft: data, media, areas: SERVICE_NEIGHBORHOODS });
  } catch (error) {
    next(error);
  }
}

export async function saveWorkerDraft(req: Request, res: Response, next: NextFunction) {
  try {
    const user = owner(req);
    const body = record(req.body);
    const step = readVersion(body.step, "step");
    if (step < 2 || step > 5) throw new HttpError(400, "Volte à etapa anterior e tente de novo.");
    const { data, error } = await supabase.rpc("save_worker_form_draft", {
      owner_id: user.id, draft_step: step, draft_values: readDraftValues(body.form_values),
      expected_version: body.version === null ? null : readVersion(body.version),
    });
    if (error || !data) throw new HttpError(503, "Não foi possível salvar o rascunho. Tente de novo.");
    if (data.status === "forbidden") throw new HttpError(403, "Entre com sua conta de trabalhador.");
    if (data.status === "conflict") {
      throw new HttpError(409, "Este rascunho mudou em outra sessão. Confira a versão salva antes de continuar.", "draft_conflict");
    }
    res.set("Cache-Control", "no-store").json(data.draft);
  } catch (error) {
    next(error);
  }
}

export async function discardWorkerDraft(req: Request, res: Response, next: NextFunction) {
  try {
    const user = owner(req);
    await assertDraftAccess(user.id);
    const version = readVersion(record(req.body).version);
    const { data, error } = await supabase.from("worker_form_drafts").delete()
      .eq("user_id", user.id).eq("version", version).select("version").maybeSingle();
    if (error) throw new HttpError(503, "Não foi possível apagar o rascunho. Tente de novo.");
    if (!data) throw new HttpError(409, "O rascunho mudou em outra sessão.", "draft_conflict");
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

async function getEditableWorker(userId: string) {
  const { data, error } = await supabase.from("workers").select(EDITABLE_WORKER).eq("id", userId).maybeSingle();
  if (error) throw new HttpError(503, "Não foi possível abrir seu perfil. Tente de novo.");
  if (!data) throw new HttpError(403, "Entre com sua conta de trabalhador.");
  return data;
}

export async function getPrivateWorker(req: Request, res: Response, next: NextFunction) {
  try {
    const user = owner(req);
    const profile = await getEditableWorker(user.id);
    res.set("Cache-Control", "no-store").json({ ...profile, media: await listWorkerMedia(user.id, ["published"]) });
  } catch (error) {
    next(error);
  }
}

export async function submitWorkerForm(req: Request, editing: boolean) {
  const user = owner(req);
  const body = record(req.body);
  const draftVersion = readVersion(body.draft_version, "draft_version");
  const revision = editing ? readVersion(body.expected_revision, "expected_revision") : null;
  const previous = editing ? await getEditableWorker(user.id) : undefined;
  const values = readDraftValues(body);
  const { media_ids, ...fields } = prepareWorkerProfile(values, previous);
  const { data, error } = await supabase.rpc("commit_worker_form", {
    owner_id: user.id, owner_email: user.email ?? "", editing, draft_version: draftVersion,
    expected_revision: revision, profile_values: fields,
    selected_media: editing && values.media_ids === undefined ? null : media_ids,
  });
  if (error || !data) throw new HttpError(503, "Não foi possível salvar seu perfil. Tente de novo.");
  if (data.status === "forbidden") throw new HttpError(403, "Entre com sua conta de trabalhador.");
  if (data.status === "profile_exists") throw new HttpError(409, "Esta conta já tem um perfil.", "profile_exists");
  if (data.status === "conflict") {
    throw new HttpError(409, "O perfil ou rascunho mudou em outra sessão. Confira a versão salva.", "draft_conflict");
  }
  if (data.status === "invalid_media") {
    throw new HttpError(400, "Confira as fotos escolhidas e tente de novo.", "invalid_fields", {
      media_ids: "Escolha até uma foto de perfil e quatro fotos de trabalhos.",
    });
  }
  return {
    id: data.profile.id, nome: data.profile.nome, telefone: data.profile.telefone, cidade: data.profile.cidade,
    bio: data.profile.bio, categorias: data.profile.categorias, service_neighborhoods: data.profile.service_neighborhoods,
    profile_revision: data.profile.profile_revision, role: "trabalhador",
  };
}

export async function reserveWorkerImage(req: Request, res: Response, next: NextFunction) {
  try {
    const user = owner(req);
    const { kind, description, size } = record(req.body);
    if (kind !== "avatar" && kind !== "portfolio") throw new HttpError(400, "Escolha onde a foto vai aparecer.");
    if (typeof description !== "string" || description.trim().length < 2 || description.length > 180) {
      throw new HttpError(400, "Escreva uma frase curta sobre a foto.", "invalid_fields", {
        description: "Por exemplo, torneira da cozinha que eu instalei.",
      });
    }
    if (typeof size !== "number" || !Number.isSafeInteger(size) || size <= 0 || size > MAX_IMAGE_BYTES) {
      throw new HttpError(400, "Escolha uma foto de até 2 MB.");
    }

    const { data, error } = await supabase.rpc("reserve_worker_media", {
      owner_id: user.id, asset_kind: kind, asset_description: description.trim(),
    });
    if (error || !data) throw new HttpError(503, "Não foi possível preparar a foto. Tente de novo.");
    if (data.status === "forbidden") throw new HttpError(403, "Entre com sua conta de trabalhador.");
    if (data.status === "limited") {
      res.set("Retry-After", "3600");
      throw new HttpError(429, "Você enviou várias fotos. Tente novamente mais tarde.");
    }
    const { data: signed, error: signError } = await supabase.storage.from(WORKER_MEDIA_BUCKET)
      .createSignedUploadUrl(stagingPath(data.id));
    if (signError || !signed) {
      await supabase.from("worker_media").update({ status: "discarded" }).eq("id", data.id).eq("user_id", user.id);
      throw new HttpError(503, "Não foi possível preparar a foto. Tente de novo.");
    }
    res.set("Cache-Control", "no-store").status(201).json({ id: data.id, token: signed.token, path: signed.path });
  } catch (error) {
    next(error);
  }
}

async function ownedAsset(id: string, userId: string) {
  if (!UUID.test(id)) throw new HttpError(404, "Foto não encontrada.");
  const { data, error } = await supabase.from("worker_media").select("id, kind, description, status, created_at")
    .eq("id", id).eq("user_id", userId).maybeSingle();
  if (error) throw new HttpError(503, "Não foi possível conferir a foto. Tente de novo.");
  if (!data || data.status === "discarded") throw new HttpError(404, "Foto não encontrada.");
  return data as WorkerMedia & { created_at: string };
}

export async function completeWorkerImage(req: Request, res: Response, next: NextFunction) {
  try {
    const user = owner(req);
    await assertDraftAccess(user.id);
    let asset = await ownedAsset(req.params.id, user.id);
    if (asset.status === "pending") {
      if (Date.now() - Date.parse(asset.created_at) >= 2 * 60 * 60 * 1000) {
        throw new HttpError(409, "O tempo de envio dessa foto acabou. Escolha a foto de novo.", "image_expired");
      }
      const bucket = supabase.storage.from(WORKER_MEDIA_BUCKET);
      const { data, error } = await bucket.download(stagingPath(asset.id));
      if (error || !data) throw new HttpError(409, "A foto ainda não chegou. Tente enviar de novo.", "image_pending");
      const image = await normalizeWorkerImage(data);
      const { error: uploadError } = await bucket.upload(publishedPath(asset.id), image, { contentType: "image/jpeg", upsert: true });
      if (uploadError) throw new HttpError(503, "Não foi possível salvar a foto. Tente de novo.");
      const { error: updateError } = await supabase.from("worker_media")
        .update({ status: "ready", size_bytes: image.length, updated_at: new Date().toISOString() })
        .eq("user_id", user.id).eq("id", asset.id).eq("status", "pending");
      if (updateError) throw new HttpError(503, "Não foi possível salvar a foto. Tente de novo.");
      asset = await ownedAsset(asset.id, user.id);
    }
    const [photo] = await includeMediaUrls([asset]);
    res.set("Cache-Control", "no-store").json(photo);
  } catch (error) {
    next(error);
  }
}

export async function discardWorkerImage(req: Request, res: Response, next: NextFunction) {
  try {
    const user = owner(req);
    await assertDraftAccess(user.id);
    const asset = await ownedAsset(req.params.id, user.id);
    const { error } = await supabase.from("worker_media")
      .update({ status: "discarded", updated_at: new Date().toISOString() })
      .eq("user_id", user.id).eq("id", asset.id).in("status", ["ready", "pending"]);
    if (error) throw new HttpError(503, "Não foi possível tirar a foto. Tente de novo.");
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

function fold(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
}

export async function lookupWorkerArea(req: Request, res: Response, next: NextFunction) {
  try {
    await assertDraftAccess(owner(req).id);
    const { cep } = record(req.body);
    const digits = typeof cep === "string" && /^[\d\s.-]+$/.test(cep) ? cep.replace(/\D/g, "") : "";
    if (digits.length !== 8) throw new HttpError(400, "Digite os 8 números do CEP, por exemplo 14640-000.");
    const result = await fetch("https://viacep.com.br/ws/" + digits + "/json/", {
      signal: AbortSignal.timeout(4500), redirect: "error",
    }).then(reply => reply.ok ? reply.json() : null).catch(() => null);
    if (!result || typeof result !== "object" || Array.isArray(result)) {
      throw new HttpError(503, "A busca de CEP está indisponível. Escolha sua área na lista.");
    }
    const address = result as Record<string, unknown>;
    if (address.erro || typeof address.localidade !== "string") {
      throw new HttpError(404, "Não encontramos esse CEP. Confira o número ou escolha sua área na lista.");
    }
    if (fold(address.localidade) !== "morro agudo" || address.uf !== "SP") {
      throw new HttpError(400, "Esse CEP fica fora de Morro Agudo. Você pode escolher sua área na lista.");
    }
    const neighborhood = typeof address.bairro === "string" ? fold(address.bairro) : "";
    const area = SERVICE_NEIGHBORHOODS.find(item => fold(item.name) === neighborhood);
    res.set("Cache-Control", "no-store").json({ cidade: PILOT_CITY, neighborhood: area?.id ?? null });
  } catch (error) {
    next(error);
  }
}
