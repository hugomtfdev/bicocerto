const { supabase } = require("../dist/config/supabase");
const { WORKER_MEDIA_BUCKET, publishedPath, stagingPath } = require("../dist/lib/image-uploads");

async function prune() {
  const { data, error } = await supabase.rpc("prepare_worker_form_cleanup", { batch_size: 100 });
  if (error) throw new Error("Could not prepare worker form cleanup");

  const bucket = supabase.storage.from(WORKER_MEDIA_BUCKET);
  let failures = 0;
  for (const { asset_id: id, remove_photo: dropPhoto } of data) {
    const keys = dropPhoto ? [stagingPath(id), publishedPath(id)] : [stagingPath(id)];
    const deleted = await bucket.remove(keys);
    if (deleted.error) {
      failures++;
      continue;
    }
    const operation = supabase.from("worker_media");
    const result = dropPhoto
      ? await operation.delete().eq("id", id).eq("status", "discarded")
      : await operation.update({ staging_pruned_at: new Date().toISOString() }).eq("id", id);
    if (result.error) failures++;
  }

  console.log("Worker media cleanup", { processed: data.length, failures });
  if (failures) process.exitCode = 1;
}

prune().catch(() => {
  console.error("Worker form cleanup failed");
  process.exitCode = 1;
});
