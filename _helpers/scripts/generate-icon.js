#!/usr/bin/env node
/**
 * FastExtensionSwitcher - generation of the marketplace icon.
 *
 * Draws the 128x128 PNG icon without any image dependency: the pixels are
 * computed by hand and encoded with the zlib module of Node.js.
 *
 * Usage:
 *   node _helpers/scripts/generate-icon.js
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const SIZE = 128;

/** Rounded rectangle coverage test. */
function insideRoundedRect(x, y, left, top, width, height, radius) {
  const right = left + width;
  const bottom = top + height;
  if (x < left || x > right || y < top || y > bottom) {
    return false;
  }
  const cx = Math.min(Math.max(x, left + radius), right - radius);
  const cy = Math.min(Math.max(y, top + radius), bottom - radius);
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= radius * radius;
}

/** Computes the RGBA value of a pixel. */
function pixel(x, y) {
  const background = [15, 23, 42, 255];
  const panel = [30, 41, 59, 255];
  const track = [51, 65, 85, 255];
  const knob = [56, 189, 248, 255];
  const accent = [34, 197, 94, 255];

  let color = background;

  // Card.
  if (insideRoundedRect(x, y, 12, 12, 104, 104, 22)) {
    color = panel;
  }

  // Toggle track.
  if (insideRoundedRect(x, y, 30, 46, 68, 36, 18)) {
    color = track;
  }

  // Toggle knob on the right side.
  if (insideRoundedRect(x, y, 74, 52, 24, 24, 12)) {
    color = knob;
  }

  // Green power mark on the left side.
  const dx = x - 50;
  const dy = y - 64;
  const radius = Math.sqrt(dx * dx + dy * dy);
  if (radius > 13 && radius < 17 && dy < 2) {
    color = accent;
  }
  if (Math.abs(dx) < 3 && dy > -17 && dy < 0) {
    color = accent;
  }

  return color;
}

/** Encodes the RGBA buffer as a PNG. */
function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }

  const chunk = (type, data) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length, 0);
    const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(typeAndData) >>> 0, 0);
    return Buffer.concat([length, typeAndData, crc]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

let crcTable = null;
function crc32(buffer) {
  if (!crcTable) {
    crcTable = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      crcTable[n] = c;
    }
  }
  let crc = -1;
  for (let i = 0; i < buffer.length; i++) {
    crc = (crc >>> 8) ^ crcTable[(crc ^ buffer[i]) & 0xff];
  }
  return crc ^ -1;
}

const rgba = Buffer.alloc(SIZE * SIZE * 4);
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const [r, g, b, a] = pixel(x, y);
    const offset = (y * SIZE + x) * 4;
    rgba[offset] = r;
    rgba[offset + 1] = g;
    rgba[offset + 2] = b;
    rgba[offset + 3] = a;
  }
}

const target = path.resolve(__dirname, '..', '..', 'resources');
fs.mkdirSync(target, { recursive: true });
fs.writeFileSync(path.join(target, 'icon.png'), encodePng(SIZE, SIZE, rgba));
console.log(`[generate-icon] resources/icon.png written (${SIZE}x${SIZE}).`);
