import { BatchFileRef, BatchState } from "@/lib/types";

export interface BatcherOptions {
  batchSize: number;
  maxBatchPayloadMb: number;
  maxAttempts?: number;
}

const DISCORD_MAX_FILES_PER_MESSAGE = 10;

export function createUploadBatches(
  files: BatchFileRef[],
  options: BatcherOptions,
): BatchState[] {
  if (files.length === 0) return [];

  const clampedBatchSize = Math.min(
    DISCORD_MAX_FILES_PER_MESSAGE,
    Math.max(1, Math.floor(options.batchSize || 10)),
  );
  const maxPayloadBytes = Math.max(1, options.maxBatchPayloadMb) * 1024 * 1024;
  const maxAttempts = Math.max(1, options.maxAttempts ?? 1);

  const batches: BatchState[] = [];
  let currentFiles: BatchFileRef[] = [];
  let currentBytes = 0;

  const flush = () => {
    if (currentFiles.length === 0) return;
    batches.push({
      batchNumber: batches.length + 1,
      files: currentFiles,
      totalBytes: currentBytes,
      status: "pending",
      attempt: 0,
      maxAttempts,
    });
    currentFiles = [];
    currentBytes = 0;
  };

  for (const file of files) {
    const wouldExceedCount = currentFiles.length >= clampedBatchSize;
    const wouldExceedBytes =
      currentFiles.length > 0 && currentBytes + file.sizeBytes > maxPayloadBytes;

    if (wouldExceedCount || wouldExceedBytes) {
      flush();
    }

    currentFiles.push(file);
    currentBytes += file.sizeBytes;
  }

  flush();
  return batches;
}
