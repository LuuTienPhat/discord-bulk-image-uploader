import { describe, expect, it } from "vitest";
import { splitHighlightSegments } from "@/lib/client/text-highlight";

describe("text-highlight", () => {
  it("returns a single non-matching segment when query is blank", () => {
    expect(splitHighlightSegments("Discord Rate Limit 429", "")).toEqual([
      { text: "Discord Rate Limit 429", match: false },
    ]);
    expect(splitHighlightSegments("Hello", "   ")).toEqual([
      { text: "Hello", match: false },
    ]);
  });

  it("highlights all case-insensitive occurrences preserving original casing", () => {
    expect(
      splitHighlightSegments("Batch #1 và batch #2 đang chạy", "BATCH"),
    ).toEqual([
      { text: "Batch", match: true },
      { text: " #1 và ", match: false },
      { text: "batch", match: true },
      { text: " #2 đang chạy", match: false },
    ]);
  });

  it("safely escapes regex special characters in search queries", () => {
    expect(
      splitHighlightSegments("Lỗi 413 / 40005 (vượt 10 MB)", "413 / 40005"),
    ).toEqual([
      { text: "Lỗi ", match: false },
      { text: "413 / 40005", match: true },
      { text: " (vượt 10 MB)", match: false },
    ]);
    expect(splitHighlightSegments("File .log (tải về)", ".log (")).toEqual([
      { text: "File ", match: false },
      { text: ".log (", match: true },
      { text: "tải về)", match: false },
    ]);
  });
});
