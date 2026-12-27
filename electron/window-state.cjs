const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DEFAULT_MIN_WIDTH = 960;
const DEFAULT_MIN_HEIGHT = 600;
const MAX_DEFAULT_WIDTH = 1440;
const MAX_DEFAULT_HEIGHT = 920;

function toFiniteInt(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

/**
 * Computes comfortable DPI-aware restore bounds scaled to the primary display's
 * workArea, while opening maximized by default on first launch.
 */
function computeResponsiveDefaultBounds(
  primaryWorkArea,
  minWidth = DEFAULT_MIN_WIDTH,
  minHeight = DEFAULT_MIN_HEIGHT,
) {
  const wa = primaryWorkArea || { x: 0, y: 0, width: 1440, height: 920 };
  const safeMinW = Math.min(minWidth, wa.width);
  const safeMinH = Math.min(minHeight, wa.height);

  const width = Math.max(
    safeMinW,
    Math.min(MAX_DEFAULT_WIDTH, Math.round(wa.width * 0.88)),
  );
  const height = Math.max(
    safeMinH,
    Math.min(MAX_DEFAULT_HEIGHT, Math.round(wa.height * 0.88)),
  );
  const x = wa.x + Math.max(0, Math.floor((wa.width - width) / 2));
  const y = wa.y + Math.max(0, Math.floor((wa.height - height) / 2));

  return {
    x,
    y,
    width,
    height,
    isMaximized: true,
  };
}

function findMatchingDisplay(rect, displays, primaryWorkArea) {
  const list =
    Array.isArray(displays) && displays.length > 0
      ? displays
      : [primaryWorkArea];
  let best = null;
  let bestArea = 0;

  for (const wa of list) {
    if (!wa) continue;
    const overlapX = Math.max(
      0,
      Math.min(rect.x + rect.width, wa.x + wa.width) - Math.max(rect.x, wa.x),
    );
    const overlapY = Math.max(
      0,
      Math.min(rect.y + rect.height, wa.y + wa.height) - Math.max(rect.y, wa.y),
    );
    const area = overlapX * overlapY;
    if (area > bestArea) {
      bestArea = area;
      best = wa;
    }
  }

  return bestArea > 0 ? best : null;
}

/**
 * Validates saved window bounds against currently connected displays so the
 * window always adapts cleanly to display scaling or unplugged external monitors.
 */
function sanitizeWindowState(
  raw,
  displays,
  primaryWorkArea,
  minWidth = DEFAULT_MIN_WIDTH,
  minHeight = DEFAULT_MIN_HEIGHT,
) {
  const defaults = computeResponsiveDefaultBounds(
    primaryWorkArea,
    minWidth,
    minHeight,
  );
  if (!raw || typeof raw !== "object") {
    return defaults;
  }

  const isMaximized =
    typeof raw.isMaximized === "boolean" ? raw.isMaximized : true;

  const rawWidth = toFiniteInt(raw.width, defaults.width);
  const rawHeight = toFiniteInt(raw.height, defaults.height);
  const rawX = toFiniteInt(raw.x, defaults.x);
  const rawY = toFiniteInt(raw.y, defaults.y);

  const matched = findMatchingDisplay(
    { x: rawX, y: rawY, width: rawWidth, height: rawHeight },
    displays,
    primaryWorkArea,
  );
  const target = matched || primaryWorkArea || {
    x: 0,
    y: 0,
    width: 1440,
    height: 920,
  };

  const safeMinW = Math.min(minWidth, target.width);
  const safeMinH = Math.min(minHeight, target.height);
  const width = Math.max(safeMinW, Math.min(rawWidth, target.width));
  const height = Math.max(safeMinH, Math.min(rawHeight, target.height));

  let x;
  let y;
  if (!matched) {
    // Previously on an unplugged monitor -> safely re-center on primary display
    x = target.x + Math.max(0, Math.floor((target.width - width) / 2));
    y = target.y + Math.max(0, Math.floor((target.height - height) / 2));
  } else {
    const maxX = target.x + Math.max(0, target.width - width);
    const maxY = target.y + Math.max(0, target.height - height);
    x = Math.min(maxX, Math.max(target.x, rawX));
    y = Math.min(maxY, Math.max(target.y, rawY));
  }

  return {
    x,
    y,
    width,
    height,
    isMaximized,
  };
}

function loadWindowState(
  filePath,
  displays,
  primaryWorkArea,
  minWidth = DEFAULT_MIN_WIDTH,
  minHeight = DEFAULT_MIN_HEIGHT,
) {
  try {
    const rawText = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(rawText);
    return sanitizeWindowState(
      parsed,
      displays,
      primaryWorkArea,
      minWidth,
      minHeight,
    );
  } catch {
    return computeResponsiveDefaultBounds(primaryWorkArea, minWidth, minHeight);
  }
}

function saveWindowState(filePath, state) {
  if (!filePath || !state) return;
  try {
    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${filePath}.${crypto.randomBytes(4).toString("hex")}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), "utf8");
    fs.renameSync(tmp, filePath);
  } catch {
    // non-fatal if storage is temporarily unavailable
  }
}

module.exports = {
  computeResponsiveDefaultBounds,
  sanitizeWindowState,
  loadWindowState,
  saveWindowState,
};
