import { describe, expect, it } from "vitest";
import path from "path";
import os from "os";
import {
  getImageMimeType,
  isAllowedImageFile,
  isLocalhostHost,
  resolveSafeImagePath,
  resolveSafeLogPath,
} from "@/lib/server/path-security";

describe("path-security", () => {
  const baseDir = path.join(os.tmpdir(), "discord-uploader-test-root");

  it("recognizes only allowed image extensions case-insensitively", () => {
    expect(isAllowedImageFile("photo.png")).toBe(true);
    expect(isAllowedImageFile("PHOTO.JPG")).toBe(true);
    expect(isAllowedImageFile("anim.webp")).toBe(true);
    expect(isAllowedImageFile("banner.GIF")).toBe(true);
    expect(isAllowedImageFile("pic.jpeg")).toBe(true);
    expect(isAllowedImageFile("script.js")).toBe(false);
    expect(isAllowedImageFile(".env.local")).toBe(false);
    expect(isAllowedImageFile("archive.zip")).toBe(false);
  });

  it("resolves a valid image file inside the target directory", () => {
    const resolved = resolveSafeImagePath(baseDir, "sample-01.png");
    expect(resolved).toBe(path.resolve(baseDir, "sample-01.png"));
  });

  it("allows reading from the uploaded/ subfolder when explicitly requested", () => {
    const resolved = resolveSafeImagePath(baseDir, "sample-01.png", true);
    expect(resolved).toBe(path.resolve(baseDir, "uploaded", "sample-01.png"));
  });

  it("blocks path traversal attempts and nested separators in fileName", () => {
    expect(() => resolveSafeImagePath(baseDir, "../secret.png")).toThrow();
    expect(() => resolveSafeImagePath(baseDir, "..\\secret.png")).toThrow();
    expect(() => resolveSafeImagePath(baseDir, "sub/image.png")).toThrow();
    expect(() => resolveSafeImagePath(baseDir, "sub\\image.png")).toThrow();
    expect(() => resolveSafeImagePath(baseDir, "notes.txt")).toThrow();
    expect(() => resolveSafeImagePath("", "image.png")).toThrow();
  });

  it("validates log filenames strictly to .log basenames inside logsDir", () => {
    const logsDir = path.join(baseDir, "logs");
    expect(resolveSafeLogPath(logsDir, "upload_test_20261222.log")).toBe(
      path.resolve(logsDir, "upload_test_20261222.log"),
    );
    expect(() => resolveSafeLogPath(logsDir, "../package.json")).toThrow();
    expect(() => resolveSafeLogPath(logsDir, "nested/run.log")).toThrow();
    expect(() => resolveSafeLogPath(logsDir, "run.txt")).toThrow();
  });

  it("maps allowed image extensions to accurate MIME types", () => {
    expect(getImageMimeType("a.png")).toBe("image/png");
    expect(getImageMimeType("a.jpg")).toBe("image/jpeg");
    expect(getImageMimeType("a.JPEG")).toBe("image/jpeg");
    expect(getImageMimeType("a.gif")).toBe("image/gif");
    expect(getImageMimeType("a.webp")).toBe("image/webp");
  });

  it("accepts only localhost / loopback Host headers", () => {
    expect(isLocalhostHost("127.0.0.1:3000")).toBe(true);
    expect(isLocalhostHost("localhost:3000")).toBe(true);
    expect(isLocalhostHost("[::1]:3000")).toBe(true);
    expect(isLocalhostHost("127.0.0.1")).toBe(true);
    expect(isLocalhostHost("192.168.1.50:3000")).toBe(false);
    expect(isLocalhostHost("evil.example.com")).toBe(false);
    expect(isLocalhostHost(null)).toBe(false);
  });
});
