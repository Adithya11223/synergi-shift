import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const buildDir = path.resolve('build');
fs.mkdirSync(buildDir, { recursive: true });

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
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    raw[rowStart] = 0; // filter none
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function sdfRoundedRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  return out + Math.min(Math.max(qx, qy), 0) - r;
}

function sdfSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const len2 = vx * vx + vy * vy;
  const t = Math.max(0, Math.min(1, len2 ? (wx * vx + wy * vy) / len2 : 0));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function renderIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const pad = size * 0.06;
  const half = size / 2 - pad;
  const radius = size * 0.22;
  const s = size / 256;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const d = sdfRoundedRect(px, py, size / 2, size / 2, half, half, radius);
      const idx = (y * size + x) * 4;

      if (d > 1) {
        buf[idx + 3] = 0;
        continue;
      }

      const alpha = Math.max(0, Math.min(1, 0.5 - d));
      const t = (px + py) / (2 * size);
      // Azure gradient #0066CC -> #004E9F
      let r = Math.round(0 * (1 - t) + 0 * t);
      let g = Math.round(108 * (1 - t) + 74 * t);
      let b = Math.round(212 * (1 - t) + 156 * t);

      // Subtle mint glow bottom-right
      const gd = Math.hypot(px - size * 0.85, py - size * 0.88) / (size * 0.6);
      if (gd < 1) {
        const glow = (1 - gd) * (1 - gd) * 0.45;
        r = Math.round(r * (1 - glow) + 130 * glow);
        g = Math.round(g * (1 - glow) + 245 * glow);
        b = Math.round(b * (1 - glow) + 193 * glow);
      }

      // Inner frosted border highlight
      if (d > -2.5 * s && d <= 0) {
        const edge = 0.22;
        r = Math.round(r * (1 - edge) + 255 * edge);
        g = Math.round(g * (1 - edge) + 255 * edge);
        b = Math.round(b * (1 - edge) + 255 * edge);
      }

      // Crisp double-arrow sync glyph in white
      const stroke = 11.5 * s;
      // Top arrow ->
      const d1 = sdfSegment(px, py, 68 * s, 96 * s, 184 * s, 96 * s);
      const d2 = sdfSegment(px, py, 152 * s, 68 * s, 184 * s, 96 * s);
      const d3 = sdfSegment(px, py, 152 * s, 124 * s, 184 * s, 96 * s);
      // Bottom arrow <-
      const d4 = sdfSegment(px, py, 72 * s, 160 * s, 188 * s, 160 * s);
      const d5 = sdfSegment(px, py, 104 * s, 132 * s, 72 * s, 160 * s);
      const d6 = sdfSegment(px, py, 104 * s, 188 * s, 72 * s, 160 * s);

      const glyphDist = Math.min(d1, d2, d3, d4, d5, d6) - stroke / 2;
      if (glyphDist < 1) {
        const ga = Math.max(0, Math.min(1, 0.5 - glyphDist));
        r = Math.round(r * (1 - ga) + 255 * ga);
        g = Math.round(g * (1 - ga) + 255 * ga);
        b = Math.round(b * (1 - ga) + 255 * ga);
      }

      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = Math.round(alpha * 255);
    }
  }

  return encodePng(size, size, buf);
}

function buildIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // icon type
  header.writeUInt16LE(entries.length, 4);

  const dirParts = [];
  const dataParts = [];
  let offset = 6 + entries.length * 16;

  for (const { size, png } of entries) {
    const dir = Buffer.alloc(16);
    dir[0] = size >= 256 ? 0 : size;
    dir[1] = size >= 256 ? 0 : size;
    dir[2] = 0; // colors
    dir[3] = 0; // reserved
    dir.writeUInt16LE(1, 4); // planes
    dir.writeUInt16LE(32, 6); // bpp
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirParts.push(dir);
    dataParts.push(png);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirParts, ...dataParts]);
}

const icon512 = renderIcon(512);
const icon256 = renderIcon(256);
const icon64 = renderIcon(64);
const icon32 = renderIcon(32);

fs.writeFileSync(path.join(buildDir, 'icon.png'), icon512);
fs.writeFileSync(path.join(buildDir, 'tray.png'), icon32);
fs.writeFileSync(
  path.join(buildDir, 'icon.ico'),
  buildIco([
    { size: 32, png: icon32 },
    { size: 64, png: icon64 },
    { size: 256, png: icon256 },
  ])
);

console.log('Generated build/icon.png (512x512), build/tray.png (32x32), and build/icon.ico (32/64/256)');
