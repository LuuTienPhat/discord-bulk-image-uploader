import fs from "fs/promises";
import path from "path";
import zlib from "zlib";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const buildDir = path.join(projectRoot, "build");

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodeRgbaPng(size, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const rowOff = y * (size * 4 + 1);
    raw[rowOff] = 0;
    rgba.copy(raw, rowOff + 1, y * size * 4, (y + 1) * size * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function insideRoundedRect(nx, ny, x0, y0, x1, y1, r) {
  if (nx < x0 || nx > x1 || ny < y0 || ny > y1) return false;
  const cx = nx < x0 + r ? x0 + r : nx > x1 - r ? x1 - r : nx;
  const cy = ny < y0 + r ? y0 + r : ny > y1 - r ? y1 - r : ny;
  const dx = nx - cx;
  const dy = ny - cy;
  return dx * dx + dy * dy <= r * r;
}

/**
 * Renders the Discord Bulk Image Uploader icon (matching src/app/icon.svg)
 * with 4x4 supersampling for crisp edges at any icon resolution.
 */
function renderIconPng(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const samples = 4;
  const invSamples = 1 / (samples * samples);

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let rAcc = 0;
      let gAcc = 0;
      let bAcc = 0;
      let aAcc = 0;

      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const u = ((px + (sx + 0.5) / samples) / size) * 64;
          const v = ((py + (sy + 0.5) / samples) / size) * 64;

          if (!insideRoundedRect(u, v, 0, 0, 64, 64, 16)) {
            continue;
          }

          // Subtle Discord Blurple vertical gradient (#6370F7 -> #4E5AE8)
          const t = v / 64;
          let r = 99 + (78 - 99) * t;
          let g = 112 + (90 - 112) * t;
          let b = 247 + (232 - 247) * t;

          // Arrow head: triangle (32,16) -> (20,28) -> (44,28)
          const inArrowHead =
            v >= 16 && v <= 28 && Math.abs(u - 32) <= v - 16;
          // Arrow shaft: x in [28,36], y in [28,42]
          const inArrowShaft = u >= 28 && u <= 36 && v >= 27.5 && v <= 42;
          // Bottom tray bar: rounded rect [16,45]..[48,50], radius 2.5
          const inTray = insideRoundedRect(u, v, 16, 45, 48, 50, 2.5);

          if (inArrowHead || inArrowShaft) {
            r = 255;
            g = 255;
            b = 255;
          } else if (inTray) {
            r = r * 0.1 + 255 * 0.9;
            g = g * 0.1 + 255 * 0.9;
            b = b * 0.1 + 255 * 0.9;
          }

          rAcc += r;
          gAcc += g;
          bAcc += b;
          aAcc += 255;
        }
      }

      const off = (py * size + px) * 4;
      if (aAcc > 0) {
        const alphaWeight = 255 / aAcc;
        rgba[off] = Math.round(rAcc * alphaWeight);
        rgba[off + 1] = Math.round(gAcc * alphaWeight);
        rgba[off + 2] = Math.round(bAcc * alphaWeight);
        rgba[off + 3] = Math.round(aAcc * invSamples);
      }
    }
  }

  return encodeRgbaPng(size, rgba);
}

function buildIcoFromPngs(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = ICO
  header.writeUInt16LE(entries.length, 4);

  const dirEntries = [];
  let offset = 6 + entries.length * 16;

  for (const { size, png } of entries) {
    const dir = Buffer.alloc(16);
    dir[0] = size >= 256 ? 0 : size;
    dir[1] = size >= 256 ? 0 : size;
    dir[2] = 0; // palette colors
    dir[3] = 0; // reserved
    dir.writeUInt16LE(1, 4); // color planes
    dir.writeUInt16LE(32, 6); // bits per pixel
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirEntries.push(dir);
    offset += png.length;
  }

  return Buffer.concat([
    header,
    ...dirEntries,
    ...entries.map((e) => e.png),
  ]);
}

await fs.mkdir(buildDir, { recursive: true });
const sizes = [16, 32, 48, 64, 256];
const rendered = sizes.map((size) => ({ size, png: renderIconPng(size) }));

const png256 = rendered.find((e) => e.size === 256).png;
const ico = buildIcoFromPngs(rendered);

await fs.writeFile(path.join(buildDir, "icon.png"), png256);
await fs.writeFile(path.join(buildDir, "icon.ico"), ico);
console.log(
  `Generated build/icon.png (${png256.length} bytes) and build/icon.ico (${ico.length} bytes)`,
);
