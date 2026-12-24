import { describe, expect, it } from "vitest";
import { parseLogFileContent } from "@/lib/client/log-parser";

describe("log-parser", () => {
  it("parses standard LogWriter lines with timestamps, levels, and messages", () => {
    const raw = [
      "[2026-12-22 15:20:01] [INFO   ] Bắt đầu phiên upload...",
      "[2026-12-22 15:20:03] [SUCCESS] Batch #1 thành công (2 ảnh).",
      "[2026-12-22 15:20:05] [WARN   ] Đã tạm dừng tiến trình.",
      "[2026-12-22 15:20:09] [ERROR  ] Batch #2 thất bại: 403 Forbidden",
      "",
    ].join("\n");

    const parsed = parseLogFileContent(raw);
    expect(parsed).toHaveLength(4);
    expect(parsed[0]).toMatchObject({
      timestamp: "2026-12-22 15:20:01",
      level: "info",
      message: "Bắt đầu phiên upload...",
    });
    expect(parsed[1].level).toBe("success");
    expect(parsed[2].level).toBe("warn");
    expect(parsed[3]).toMatchObject({
      level: "error",
      message: "Batch #2 thất bại: 403 Forbidden",
    });
  });

  it("gracefully handles unformatted/continuation lines and empty input", () => {
    expect(parseLogFileContent("")).toEqual([]);
    const parsed = parseLogFileContent("Raw line without timestamp");
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({
      timestamp: "",
      level: "info",
      message: "Raw line without timestamp",
    });
  });
});
