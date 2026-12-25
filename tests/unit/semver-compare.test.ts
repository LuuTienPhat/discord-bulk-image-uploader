import { describe, expect, it } from "vitest";
import {
  compareSemver,
  isNewerVersion,
  normalizeVersionTag,
} from "@/lib/server/semver-compare";

describe("semver-compare", () => {
  it("strips leading v/V prefixes and whitespace cleanly", () => {
    expect(normalizeVersionTag("v1.2.3")).toBe("1.2.3");
    expect(normalizeVersionTag("V2.0.0")).toBe("2.0.0");
    expect(normalizeVersionTag("  1.0.10  ")).toBe("1.0.10");
  });

  it("compares semantic versions accurately including multi-digit numbers", () => {
    expect(compareSemver("1.0.0", "1.0.0")).toBe(0);
    expect(compareSemver("1.0.1", "1.0.0")).toBeGreaterThan(0);
    expect(compareSemver("1.0.10", "1.0.2")).toBeGreaterThan(0);
    expect(compareSemver("1.1.0", "1.0.99")).toBeGreaterThan(0);
    expect(compareSemver("2.0.0", "1.99.99")).toBeGreaterThan(0);
    expect(compareSemver("1.0.0", "1.0.1")).toBeLessThan(0);
  });

  it("detects newer release tags while ignoring equal/older or prerelease tags", () => {
    expect(isNewerVersion("1.0.0", "v1.0.1")).toBe(true);
    expect(isNewerVersion("1.0.0", "v1.1.0")).toBe(true);
    expect(isNewerVersion("1.2.0", "v1.2.0")).toBe(false);
    expect(isNewerVersion("1.2.0", "v1.1.9")).toBe(false);
    expect(isNewerVersion("1.0.0", "1.0.0-beta.1")).toBe(false);
  });
});
