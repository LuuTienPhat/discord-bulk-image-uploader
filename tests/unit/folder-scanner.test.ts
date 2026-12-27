import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { scanLocalFolder } from "@/lib/server/folder-scanner";

describe("folder-scanner", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "discord-scan-"));
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it("filters image files, ignores subdirectories, counts uploaded/ and flags oversized files", async () => {
    // Create valid images with numbers to test natural sorting (img2 before img10)
    await fs.writeFile(path.join(tempDir, "img10.png"), Buffer.alloc(1024));
    await fs.writeFile(path.join(tempDir, "img2.jpg"), Buffer.alloc(2048));
    await fs.writeFile(path.join(tempDir, "img1.webp"), Buffer.alloc(512));
    // Oversized file (> 1 MB threshold in test)
    await fs.writeFile(
      path.join(tempDir, "huge.png"),
      Buffer.alloc(2 * 1024 * 1024),
    );
    // Non-image files should be ignored
    await fs.writeFile(path.join(tempDir, "readme.txt"), "ignore me");
    await fs.writeFile(path.join(tempDir, "notes.pdf"), "ignore me");

    // Existing uploaded/ folder with 2 already-uploaded images
    const uploadedDir = path.join(tempDir, "uploaded");
    await fs.mkdir(uploadedDir);
    await fs.writeFile(path.join(uploadedDir, "old1.png"), Buffer.alloc(256));
    await fs.writeFile(path.join(uploadedDir, "old2.gif"), Buffer.alloc(256));
    await fs.writeFile(path.join(uploadedDir, "ignore.txt"), "not image");

    // Another nested folder should be ignored
    await fs.mkdir(path.join(tempDir, "nested"));
    await fs.writeFile(
      path.join(tempDir, "nested", "deep.png"),
      Buffer.alloc(256),
    );

    const result = await scanLocalFolder(tempDir, {
      maxFileSizeMb: 1,
      page: 1,
      pageSize: 48,
    });

    expect(result.summary.totalImages).toBe(4);
    expect(result.summary.pendingCount).toBe(3);
    expect(result.summary.oversizedCount).toBe(1);
    expect(result.summary.uploadedFolderCount).toBe(2);

    // Natural sort order: huge.png, img1.webp, img2.jpg, img10.png
    expect(result.items.map((i) => i.name)).toEqual([
      "huge.png",
      "img1.webp",
      "img2.jpg",
      "img10.png",
    ]);
    expect(result.items.find((i) => i.name === "huge.png")?.status).toBe(
      "oversized",
    );
    expect(result.items.find((i) => i.name === "img2.jpg")?.status).toBe(
      "pending",
    );
  });

  it("supports status filtering, search query, and pagination accurately", async () => {
    for (let i = 1; i <= 15; i++) {
      await fs.writeFile(
        path.join(tempDir, `photo_${i}.png`),
        Buffer.alloc(100),
      );
    }

    const page2 = await scanLocalFolder(tempDir, {
      maxFileSizeMb: 10,
      page: 2,
      pageSize: 6,
    });

    expect(page2.totalFiltered).toBe(15);
    expect(page2.totalPages).toBe(3);
    expect(page2.items.map((x) => x.name)).toEqual([
      "photo_7.png",
      "photo_8.png",
      "photo_9.png",
      "photo_10.png",
      "photo_11.png",
      "photo_12.png",
    ]);

    const searched = await scanLocalFolder(tempDir, {
      maxFileSizeMb: 10,
      query: "photo_1",
      page: 1,
      pageSize: 48,
    });
    expect(searched.items.map((x) => x.name)).toEqual([
      "photo_1.png",
      "photo_10.png",
      "photo_11.png",
      "photo_12.png",
      "photo_13.png",
      "photo_14.png",
      "photo_15.png",
    ]);
  });

  it("throws a clear error when directory does not exist", async () => {
    await expect(
      scanLocalFolder(path.join(tempDir, "does-not-exist"), {
        maxFileSizeMb: 10,
      }),
    ).rejects.toThrow(/does not exist|not found|ENOENT/i);
  });

  it("marks inUploadedFolder accurately for root uploaded images (moveToUploaded=false) vs moved uploaded/ images", async () => {
    await fs.writeFile(path.join(tempDir, "root_sent.png"), Buffer.alloc(128));
    await fs.writeFile(path.join(tempDir, "root_pending.png"), Buffer.alloc(128));

    const uploadedDir = path.join(tempDir, "uploaded");
    await fs.mkdir(uploadedDir);
    await fs.writeFile(
      path.join(uploadedDir, "moved_sent.png"),
      Buffer.alloc(128),
    );

    const res = await scanLocalFolder(tempDir, {
      maxFileSizeMb: 10,
      statusFilter: "uploaded",
      liveStatuses: {
        "root_sent.png": "uploaded",
        "root_pending.png": "pending",
      },
    });

    const rootItem = res.items.find((i) => i.name === "root_sent.png");
    const movedItem = res.items.find((i) => i.name === "moved_sent.png");
    expect(rootItem).toBeDefined();
    expect(rootItem?.inUploadedFolder).toBe(false);
    expect(movedItem).toBeDefined();
    expect(movedItem?.inUploadedFolder).toBe(true);
    expect(res.items.find((i) => i.name === "root_pending.png")).toBeUndefined();
  });
});
