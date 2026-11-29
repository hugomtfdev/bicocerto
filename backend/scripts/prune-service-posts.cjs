const { SERVICE_POST_BUCKET } = require("../dist/lib/service-post-media");
const { pruneMediaBatch } = require("./prune-media-batch.cjs");

pruneMediaBatch({
  operation: "prepare_service_post_cleanup", table: "service_request_media",
  stateColumn: "state", bucketName: SERVICE_POST_BUCKET, label: "Service post media cleanup",
}).catch(() => {
  console.error("Service post cleanup failed");
  process.exitCode = 1;
});
