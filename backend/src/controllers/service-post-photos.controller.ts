import type { NextFunction, Request, Response } from "express";
import { supabase } from "../config/supabase";
import { HttpError } from "../middlewares/error.middleware";
import { MAX_IMAGE_BYTES, normalizeWorkerImage, publishedPath, stagingPath } from "../lib/image-uploads";
import { containsDirectContact, invalidField, shortText, uuid } from "../lib/service-post-validation";
import { SERVICE_POST_BUCKET, signServicePostPhotos, type ServicePostAsset } from "../lib/service-post-media";
import { record } from "../lib/worker-profile-validation";
import { actor, loadPost, postAction, requireAuthor } from "./service-posts.controller";

export async function reservePostPhoto(req: Request, res: Response, next: NextFunction) {
  try {
    const user = actor(req);
    const { description, size } = record(req.body);
    if (typeof size !== "number" || !Number.isSafeInteger(size) || size <= 0 || size > MAX_IMAGE_BYTES) {
      throw new HttpError(400, "Escolha uma foto de até 2 MB.");
    }
    const caption = shortText(description, 180, "description");
    if (containsDirectContact(caption)) invalidField("description", "Descreva apenas o serviço na foto.");
    const postId = uuid(req.params.id);
    const { id } = await postAction<{ result: string; id: string }>(res, "reserve_service_post_media", {
      actor: user, post_id: postId, asset_description: caption || null,
    });
    const { data, error } = await supabase.storage.from(SERVICE_POST_BUCKET).createSignedUploadUrl(stagingPath(id));
    if (error || !data) {
      await supabase.rpc("change_service_post_media", {
        actor: user, post_id: postId, asset_id: id, operation: "discard", length_bytes: null,
      });
      throw new HttpError(503, "Não foi possível preparar a foto. Tente de novo.");
    }
    res.status(201).json({ id, token: data.token, path: data.path });
  } catch (error) { next(error); }
}

export function changePostPhoto(operation: "complete" | "discard") {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = actor(req);
      const post = await loadPost(req.params.id);
      requireAuthor(post, user);
      if (post.status !== "rascunho" && post.status !== "aberto") {
        throw new HttpError(409, "Este pedido já foi fechado para alterações.", "conflict");
      }
      const assetId = uuid(req.params.mediaId);
      let size: number | null = null;
      if (operation === "complete") {
        const { data, error } = await supabase.from("service_request_media").select("id, description, state, created_at")
          .eq("id", assetId).eq("request_id", post.id).eq("uploader_id", user).maybeSingle();
        if (error) throw new HttpError(503, "Não foi possível conferir a foto.");
        const asset = data as ServicePostAsset | null;
        if (!asset || asset.state === "discarded") throw new HttpError(404, "Foto não encontrada.");
        if (asset.state === "pending") {
          if (Date.now() - Date.parse(asset.created_at) >= 2 * 60 * 60 * 1000) {
            throw new HttpError(409, "O tempo de envio acabou. Escolha a foto de novo.", "image_expired");
          }
          const bucket = supabase.storage.from(SERVICE_POST_BUCKET);
          const input = await bucket.download(stagingPath(assetId));
          if (input.error || !input.data) throw new HttpError(409, "A foto ainda não chegou. Tente enviar de novo.", "image_pending");
          const ready = await normalizeWorkerImage(input.data);
          const output = await bucket.upload(publishedPath(assetId), ready, { contentType: "image/jpeg", upsert: true });
          if (output.error) throw new HttpError(503, "Não foi possível salvar a foto. Tente de novo.");
          size = ready.length;
        }
      }
      const result = await postAction<{ result: string; asset: ServicePostAsset; revision: number }>(
        res, "change_service_post_media", {
          actor: user, post_id: post.id, asset_id: assetId, operation, length_bytes: size,
        });
      const [photo] = operation === "complete" ? await signServicePostPhotos([result.asset]) : [];
      res.json({ photo: photo ?? null, revision: result.revision });
    } catch (error) { next(error); }
  };
}
