const { supabase } = require("../dist/config/supabase");
const { publishedPath, stagingPath } = require("../dist/lib/image-uploads");

async function pruneMediaBatch({ operation, table, stateColumn, bucketName, label }) {
  const { data, error } = await supabase.rpc(operation, { batch_size: 100 });
  if (error || !Array.isArray(data)) throw new Error("Could not prepare the media cleanup batch");

  const bucket = supabase.storage.from(bucketName);
  let failures = 0;
  for (const { asset_id: id, remove_photo: dropPhoto } of data) {
    const keys = dropPhoto ? [stagingPath(id), publishedPath(id)] : [stagingPath(id)];
    const deleted = await bucket.remove(keys);
    if (deleted.error) {
      failures++;
      continue;
    }
    const records = supabase.from(table);
    const result = dropPhoto
      ? await records.delete().eq("id", id).eq(stateColumn, "discarded")
      : await records.update({ staging_pruned_at: new Date().toISOString() }).eq("id", id);
    if (result.error) failures++;
  }

  console.log(label, { processed: data.length, failures });
  if (failures) process.exitCode = 1;
}

module.exports = { pruneMediaBatch };
