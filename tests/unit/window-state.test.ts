import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);

interface WorkArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface WindowState {
  x: number;
  y: number;
  width: number;
  height: number;
  isMaximized: boolean;
}

interface WindowStateModule {
  computeResponsiveDefaultBounds: (
    primaryWorkArea: WorkArea,
    minWidth?: number,
    minHeight?: number,
  ) => WindowState;
  sanitizeWindowState: (
    raw: Partial<WindowState> | null | undefined,
    displays: WorkArea[],
    primaryWorkArea: WorkArea,
    minWidth?: number,
    minHeight?: number,
  ) => WindowState;
  loadWindowState: (
    filePath: string,
    displays: WorkArea[],
    primaryWorkArea: WorkArea,
    minWidth?: number,
    minHeight?: number,
  ) => WindowState;
  saveWindowState: (filePath: string, state: WindowState) => void;
}

describe("electron/window-state", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "discord-win-state-"));
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it("defaults to maximized with responsive scaled bounds fitting laptop & desktop work areas", () => {
    const mod = require("../../electron/window-state.cjs") as WindowStateModule;

    // 1080p @ 100% (workArea 1920x1040)
    const desktop = mod.computeResponsiveDefaultBounds({
      x: 0,
      y: 0,
      width: 1920,
      height: 1040,
    });
    expect(desktop.isMaximized).toBe(true);
    expect(desktop.width).toBeLessThanOrEqual(1440);
    expect(desktop.height).toBeLessThanOrEqual(920);
    expect(desktop.x).toBeGreaterThanOrEqual(0);
    expect(desktop.y).toBeGreaterThanOrEqual(0);

    // Compact laptop @ 150% scale (effective DIP workArea 1280x680)
    const compact = mod.computeResponsiveDefaultBounds(
      { x: 0, y: 0, width: 1280, height: 680 },
      1024,
      640,
    );
    expect(compact.isMaximized).toBe(true);
    expect(compact.width).toBeLessThanOrEqual(1280);
    expect(compact.height).toBeLessThanOrEqual(680);
    expect(compact.width).toBeGreaterThanOrEqual(1024);
  });

  it("restores valid saved bounds and clamps or recenters off-screen / oversized windows", () => {
    const mod = require("../../electron/window-state.cjs") as WindowStateModule;
    const primary: WorkArea = { x: 0, y: 0, width: 1920, height: 1040 };

    // Valid saved unmaximized window
    const restored = mod.sanitizeWindowState(
      { x: 120, y: 80, width: 1200, height: 800, isMaximized: false },
      [primary],
      primary,
    );
    expect(restored).toEqual({
      x: 120,
      y: 80,
      width: 1200,
      height: 800,
      isMaximized: false,
    });

    // Window previously on an unplugged secondary monitor -> recentered safely on primary
    const recentered = mod.sanitizeWindowState(
      { x: 2600, y: 150, width: 1300, height: 850, isMaximized: false },
      [primary],
      primary,
    );
    expect(recentered.x).toBeGreaterThanOrEqual(0);
    expect(recentered.x + recentered.width).toBeLessThanOrEqual(primary.width);
    expect(recentered.isMaximized).toBe(false);

    // Window saved at 1800x1000 now opened on a smaller 1280x720 display -> clamped cleanly
    const small: WorkArea = { x: 0, y: 0, width: 1280, height: 720 };
    const clamped = mod.sanitizeWindowState(
      { x: 100, y: 50, width: 1800, height: 1000, isMaximized: false },
      [small],
      small,
      960,
      600,
    );
    expect(clamped.width).toBeLessThanOrEqual(1280);
    expect(clamped.height).toBeLessThanOrEqual(720);
  });

  it("persists window state atomically and recovers gracefully from corrupted JSON", async () => {
    const mod = require("../../electron/window-state.cjs") as WindowStateModule;
    const filePath = path.join(tempDir, "window-state.json");
    const primary: WorkArea = { x: 0, y: 0, width: 1920, height: 1040 };

    mod.saveWindowState(filePath, {
      x: 150,
      y: 90,
      width: 1320,
      height: 840,
      isMaximized: false,
    });

    const loaded = mod.loadWindowState(filePath, [primary], primary);
    expect(loaded).toEqual({
      x: 150,
      y: 90,
      width: 1320,
      height: 840,
      isMaximized: false,
    });

    // Corrupted JSON falls back cleanly to maximized responsive defaults
    await fs.writeFile(filePath, "{broken", "utf8");
    const fallback = mod.loadWindowState(filePath, [primary], primary);
    expect(fallback.isMaximized).toBe(true);
  });
});
