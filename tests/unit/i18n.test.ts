import { describe, expect, it } from "vitest";
import { MESSAGES, normalizeLocale } from "@/lib/client/i18n";
import { formatEta } from "@/lib/client/format";
import { DEFAULT_APP_SETTINGS } from "@/lib/types";

describe("i18n & defaults", () => {
  it("has identical translation keys across vi and en with non-empty values", () => {
    const viKeys = Object.keys(MESSAGES.vi).sort();
    const enKeys = Object.keys(MESSAGES.en).sort();
    expect(enKeys).toEqual(viKeys);

    for (const key of viKeys as Array<keyof typeof MESSAGES.vi>) {
      expect(typeof MESSAGES.vi[key]).toBe("string");
      expect(typeof MESSAGES.en[key]).toBe("string");
      expect(MESSAGES.vi[key].trim().length).toBeGreaterThan(0);
      expect(MESSAGES.en[key].trim().length).toBeGreaterThan(0);
    }
  });

  it("normalizes locale safely with vi as default", () => {
    expect(normalizeLocale("en")).toBe("en");
    expect(normalizeLocale("vi")).toBe("vi");
    expect(normalizeLocale("EN")).toBe("en");
    expect(normalizeLocale("fr")).toBe("vi");
    expect(normalizeLocale(null)).toBe("vi");
    expect(normalizeLocale(undefined)).toBe("vi");
  });

  it("formats ETA in both Vietnamese and English", () => {
    expect(formatEta(0, "vi")).toBe("0 giây");
    expect(formatEta(0, "en")).toBe("0s");
    expect(formatEta(75, "vi")).toBe("1p 15s");
    expect(formatEta(75, "en")).toBe("1m 15s");
    expect(formatEta(3665, "vi")).toBe("1g 1p 5s");
    expect(formatEta(3665, "en")).toBe("1h 1m 5s");
  });

  it("keeps DEFAULT_APP_SETTINGS maxFileSizeMb at 10 MB and batchSize at 10", () => {
    expect(DEFAULT_APP_SETTINGS.maxFileSizeMb).toBe(10);
    expect(DEFAULT_APP_SETTINGS.batchSize).toBe(10);
  });
});
