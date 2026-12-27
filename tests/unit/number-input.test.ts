import { describe, expect, it } from "vitest";
import {
  commitNumericBlur,
  sanitizeNumericDraft,
  stepNumericValue,
} from "@/lib/client/number-input";

describe("number-input helpers", () => {
  describe("batchSize (min=1, max=10)", () => {
    const opts = { min: 1, max: 10, fallbackValue: 1 };

    it("never displays leading zeros like 010 when typing or pasting", () => {
      expect(sanitizeNumericDraft("010", opts)).toEqual({
        draft: "10",
        value: 10,
      });
      expect(sanitizeNumericDraft("005", opts)).toEqual({
        draft: "5",
        value: 5,
      });
      expect(sanitizeNumericDraft("0", opts)).toEqual({
        draft: "",
        value: null,
      });
      expect(sanitizeNumericDraft("000", opts)).toEqual({
        draft: "",
        value: null,
      });
    });

    it("allows clearing the field temporarily while editing so typing 10 works cleanly", () => {
      expect(sanitizeNumericDraft("", opts)).toEqual({
        draft: "",
        value: null,
      });
      expect(sanitizeNumericDraft("1", opts)).toEqual({
        draft: "1",
        value: 1,
      });
      expect(sanitizeNumericDraft("10", opts)).toEqual({
        draft: "10",
        value: 10,
      });
    });

    it("clamps values greater than 10 immediately to 10", () => {
      expect(sanitizeNumericDraft("11", opts)).toEqual({
        draft: "10",
        value: 10,
      });
      expect(sanitizeNumericDraft("99", opts)).toEqual({
        draft: "10",
        value: 10,
      });
      expect(sanitizeNumericDraft("105", opts)).toEqual({
        draft: "10",
        value: 10,
      });
    });

    it("strips non-digit characters cleanly", () => {
      expect(sanitizeNumericDraft("abc7xyz", opts)).toEqual({
        draft: "7",
        value: 7,
      });
      expect(sanitizeNumericDraft("-3", opts)).toEqual({
        draft: "3",
        value: 3,
      });
    });

    it("commits minimum value 1 when blurred empty or below min", () => {
      expect(commitNumericBlur("", opts)).toEqual({ draft: "1", value: 1 });
      expect(commitNumericBlur("0", opts)).toEqual({ draft: "1", value: 1 });
      expect(commitNumericBlur("010", opts)).toEqual({ draft: "10", value: 10 });
      expect(commitNumericBlur("99", opts)).toEqual({ draft: "10", value: 10 });
    });

    it("steps up and down cleanly within [1, 10]", () => {
      expect(stepNumericValue(1, -1, opts)).toBe(1);
      expect(stepNumericValue(5, 1, opts)).toBe(6);
      expect(stepNumericValue(10, 1, opts)).toBe(10);
    });
  });

  describe("maxFileSizeMb (min=1, max=100, fallbackValue=10)", () => {
    const opts = { min: 1, max: 100, fallbackValue: 10 };

    it("restores default 10 MB when cleared and blurred", () => {
      expect(commitNumericBlur("", opts)).toEqual({ draft: "10", value: 10 });
      expect(commitNumericBlur("0", opts)).toEqual({ draft: "10", value: 10 });
    });

    it("strips leading zeros and clamps to max 100", () => {
      expect(sanitizeNumericDraft("010", opts)).toEqual({
        draft: "10",
        value: 10,
      });
      expect(sanitizeNumericDraft("250", opts)).toEqual({
        draft: "100",
        value: 100,
      });
    });
  });

  describe("delay fields allowing zero (min=0, max=600000)", () => {
    const opts = { min: 0, max: 600000, fallbackValue: 0 };

    it("allows literal 0 while stripping redundant leading zeros", () => {
      expect(sanitizeNumericDraft("0", opts)).toEqual({ draft: "0", value: 0 });
      expect(sanitizeNumericDraft("00", opts)).toEqual({ draft: "0", value: 0 });
      expect(sanitizeNumericDraft("0450", opts)).toEqual({
        draft: "450",
        value: 450,
      });
    });
  });

  describe("powerCountdownSeconds (min=10, max=600, fallbackValue=60)", () => {
    const opts = { min: 10, max: 600, fallbackValue: 60 };

    it("clamps typed values below min (e.g. 4) to 10 while restoring default 60 when cleared empty", () => {
      expect(commitNumericBlur("4", opts)).toEqual({ draft: "10", value: 10 });
      expect(commitNumericBlur("9", opts)).toEqual({ draft: "10", value: 10 });
      expect(commitNumericBlur("", opts)).toEqual({ draft: "60", value: 60 });
      expect(commitNumericBlur("999", opts)).toEqual({
        draft: "600",
        value: 600,
      });
    });
  });
});
