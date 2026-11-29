const { WORKER_MEDIA_BUCKET } = require("../dist/lib/image-uploads");
const { pruneMediaBatch } = require("./prune-media-batch.cjs");

pruneMediaBatch({
  operation: "prepare_worker_form_cleanup", table: "worker_media",
  stateColumn: "status", bucketName: WORKER_MEDIA_BUCKET, label: "Worker media cleanup",
}).catch(() => {
  console.error("Worker form cleanup failed");
  process.exitCode = 1;
});
