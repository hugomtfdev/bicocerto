import sharp from "sharp";
import { supabase } from "../config/supabase";
import { HttpError } from "../middlewares/error.middleware";

export const WORKER_MEDIA_BUCKET = "bicocerto-worker-media";
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export type MediaKind = "avatar" | "portfolio";
export interface WorkerMedia {
  id: string;
  kind: MediaKind;
  description: string;
  status: "pending" | "ready" | "published" | "discarded";
}

export function stagingPath(id: string) {
  return "staging/" + id;
}

export function publishedPath(id: string) {
  return "photos/" + id + ".jpg";
}

export async function normalizeWorkerImage(file: Blob) {
  if (!file.size || file.size > MAX_IMAGE_BYTES) {
    throw new HttpError(400, "Escolha uma foto de até 2 MB.", "image_size");
  }
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 20_000_000 });
    const { format, width, height, pages } = await image.metadata();
    if ((format !== "jpeg" && format !== "png") || !width || !height ||
      width * height > 20_000_000 || (pages ?? 1) !== 1) {
      throw new Error("Unsupported image");
    }
    const result = await image.autoOrient().resize({
      width: 1600, height: 1600, fit: "inside", withoutEnlargement: true,
    }).jpeg({ quality: 78 }).timeout({ seconds: 5 }).toBuffer();
    if (result.length > MAX_IMAGE_BYTES) throw new Error("Output exceeds the size limit");
    return result;
  } catch {
    throw new HttpError(400, "Não conseguimos abrir esta foto. Escolha uma imagem JPG ou PNG de até 2 MB.", "image_format");
  }
}

export async function includeMediaUrls(rows: WorkerMedia[]) {
  const paths = rows.map(row => publishedPath(row.id));
  if (!paths.length) return [];
  const { data } = await supabase.storage.from(WORKER_MEDIA_BUCKET).createSignedUrls(paths, 300);
  const urls = new Map(data?.map(item => [item.path, item.signedUrl]));
  return rows.map(row => ({
    id: row.id, kind: row.kind, description: row.description,
    url: urls.get(publishedPath(row.id)) ?? null,
  }));
}

export async function listWorkerMedia(userId: string, states: WorkerMedia["status"][]) {
  const { data, error } = await supabase.from("worker_media")
    .select("id, kind, description, status").eq("user_id", userId).in("status", states)
    .order("created_at", { ascending: true });
  if (error) throw new HttpError(503, "Não foi possível carregar as fotos. Tente de novo.");
  return includeMediaUrls(data as WorkerMedia[]);
}
