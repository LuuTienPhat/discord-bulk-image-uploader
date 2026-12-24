import { describe, expect, it } from "vitest";
import { createUploadBatches } from "@/lib/server/batcher";
import { BatchFileRef } from "@/lib/types";

const MB = 1024 * 1024;

describe("createUploadBatches", () => {
  it("splits files respecting maximum batchSize (clamped to Discord limit 10)", () => {
    const files: BatchFileRef[] = Array.from({ length: 12 }, (_, idx) => ({
      name: `img_${idx + 1}.png`,
      sizeBytes: 100 * 1024,
    }));

    const batches = createUploadBatches(files, {
      batchSize: 5,
      maxBatchPayloadMb: 25,
    });

    expect(batches).toHaveLength(3);
    expect(batches[0].files).toHaveLength(5);
    expect(batches[1].files).toHaveLength(5);
    expect(batches[2].files).toHaveLength(2);
    expect(batches.map((b) => b.batchNumber)).toEqual([1, 2, 3]);
  });

  it("caps batchSize at 10 even if caller passes a higher number", () => {
    const files: BatchFileRef[] = Array.from({ length: 15 }, (_, idx) => ({
      name: `a_${idx}.jpg`,
      sizeBytes: 50 * 1024,
    }));

    const batches = createUploadBatches(files, {
      batchSize: 25,
      maxBatchPayloadMb: 50,
    });

    expect(batches).toHaveLength(2);
    expect(batches[0].files).toHaveLength(10);
    expect(batches[1].files).toHaveLength(5);
  });

  it("splits batches early to stay under maxBatchPayloadMb", () => {
    const files: BatchFileRef[] = [
      { name: "1.png", sizeBytes: 8 * MB },
      { name: "2.png", sizeBytes: 8 * MB },
      { name: "3.png", sizeBytes: 8 * MB }, // 8+8+8 = 24 > 20 -> goes to batch 2
      { name: "4.png", sizeBytes: 5 * MB }, // 8+5 = 13 <= 20 -> stays in batch 2
    ];

    const batches = createUploadBatches(files, {
      batchSize: 10,
      maxBatchPayloadMb: 20,
    });

    expect(batches).toHaveLength(2);
    expect(batches[0].files.map((f) => f.name)).toEqual(["1.png", "2.png"]);
    expect(batches[0].totalBytes).toBe(16 * MB);
    expect(batches[1].files.map((f) => f.name)).toEqual(["3.png", "4.png"]);
    expect(batches[1].totalBytes).toBe(13 * MB);
  });

  it("returns empty array when no files are provided", () => {
    expect(
      createUploadBatches([], { batchSize: 5, maxBatchPayloadMb: 25 }),
    ).toEqual([]);
  });
});
