import { supabase } from "../config/supabase";
import { HttpError } from "../middlewares/error.middleware";
import { publishedPath } from "./image-uploads";

export const SERVICE_POST_BUCKET = "bicocerto-service-post-media";

export type ServicePostAsset = {
  id: string; description: string | null; state: "pending" | "ready" | "discarded"; created_at: string;
};

export async function signServicePostPhotos(photos: { id: string; description: string | null }[]) {
  if (!photos.length) return [];
  const { data } = await supabase.storage.from(SERVICE_POST_BUCKET)
    .createSignedUrls(photos.map(photo => publishedPath(photo.id)), 300);
  const urls = new Map(data?.map(item => [item.path, item.signedUrl]));
  return photos.map(photo => ({ id: photo.id, description: photo.description, url: urls.get(publishedPath(photo.id)) ?? null }));
}

export async function listServicePostPhotos(postId: string) {
  const { data, error } = await supabase.from("service_request_media").select("id, description")
    .eq("request_id", postId).eq("state", "ready").order("created_at", { ascending: true });
  if (error) throw new HttpError(503, "Não foi possível abrir as fotos deste pedido. Tente de novo.");
  return signServicePostPhotos(data ?? []);
}
