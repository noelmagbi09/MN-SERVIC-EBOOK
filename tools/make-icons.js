#!/usr/bin/env node
/**
 * Génère les icônes PWA locales (PNG) sans dépendance externe.
 * Dessin : livre ouvert stylisé, fond vert émeraude, marque-page ambre.
 *
 *   npm run icons
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const OUT_DIR = path.resolve(__dirname, '..', 'icons');

const PALETTE = {
  bgTop: [6, 95, 70],
  bgBottom: [2, 44, 34],
  pageLeft: [248, 250, 252],
  pageRight: [226, 232, 240],
  spine: [4, 120, 87],
  accent: [245, 158, 11],
  pageLine: [203, 213, 225]
};

function createCanvas(size) {
  return {
    size,
    data: new Uint8Array(size * size * 3)
  };
}

function setPixel(canvas, x, y, color) {
  if (x < 0 || y < 0 || x >= canvas.size || y >= canvas.size) return;
  const index = (y * canvas.size + x) * 3;
  canvas.data[index] = color[0];
  canvas.data[index + 1] = color[1];
  canvas.data[index + 2] = color[2];
}

function roundRect(canvas, x0, y0, width, height, radius, color) {
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(canvas.size, Math.ceil(y0 + height)); y += 1) {
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(canvas.size, Math.ceil(x0 + width)); x += 1) {
      const dx = Math.max(x0 + radius - x, 0, x - (x0 + width - radius - 1));
      const dy = Math.max(y0 + radius - y, 0, y - (y0 + height - radius - 1));
      if (dx * dx + dy * dy <= radius * radius) setPixel(canvas, x, y, color);
    }
  }
}

function gradientBackground(canvas, radius) {
  const { size } = canvas;
  for (let y = 0; y < size; y += 1) {
    const ratio = y / (size - 1);
    const color = [
      Math.round(PALETTE.bgTop[0] + (PALETTE.bgBottom[0] - PALETTE.bgTop[0]) * ratio),
      Math.round(PALETTE.bgTop[1] + (PALETTE.bgBottom[1] - PALETTE.bgTop[1]) * ratio),
      Math.round(PALETTE.bgTop[2] + (PALETTE.bgBottom[2] - PALETTE.bgTop[2]) * ratio)
    ];
    for (let x = 0; x < size; x += 1) {
      const dx = Math.max(radius - x, 0, x - (size - radius - 1));
      const dy = Math.max(radius - y, 0, y - (size - radius - 1));
      if (dx * dx + dy * dy <= radius * radius) setPixel(canvas, x, y, color);
    }
  }
}

function line(canvas, x0, y0, x1, y1, thickness, color) {
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) * 2;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const cx = x0 + (x1 - x0) * t;
    const cy = y0 + (y1 - y0) * t;
    for (let ox = -thickness; ox <= thickness; ox += 1) {
      for (let oy = -thickness; oy <= thickness; oy += 1) {
        if (ox * ox + oy * oy <= thickness * thickness) {
          setPixel(canvas, Math.round(cx + ox), Math.round(cy + oy), color);
        }
      }
    }
  }
}

function drawBook(canvas, options = {}) {
  const { size } = canvas;
  const center = size / 2;
  const scale = options.scale || 1;
  const bookWidth = size * 0.5 * scale;
  const bookHeight = size * 0.34 * scale;
  const top = center - bookHeight * 0.62;
  const radius = size * 0.03;
  const leftPageX = center - bookWidth / 2;
  const pageWidth = bookWidth / 2 - size * 0.012;

  // Pages (deux rectangles légèrement inclinés pour un effet de livre ouvert).
  roundRect(canvas, leftPageX, top, pageWidth, bookHeight, radius, PALETTE.pageLeft);
  roundRect(canvas, center + size * 0.012, top, pageWidth, bookHeight, radius, PALETTE.pageRight);

  // Reliure centrale.
  roundRect(canvas, center - size * 0.008, top - size * 0.012, size * 0.016, bookHeight + size * 0.024, size * 0.006, PALETTE.spine);

  // Lignes de texte.
  const lineColor = PALETTE.pageLine;
  const padding = size * 0.035;
  for (let i = 0; i < 4; i += 1) {
    const y = top + bookHeight * 0.28 + i * bookHeight * 0.16;
    line(canvas, leftPageX + padding, y, leftPageX + pageWidth - padding, y, Math.max(1, Math.round(size * 0.004)), lineColor);
    line(canvas, center + size * 0.012 + padding, y, center + size * 0.012 + pageWidth - padding, y, Math.max(1, Math.round(size * 0.004)), lineColor);
  }

  // Marque-page ambre.
  const bookmarkWidth = size * 0.055;
  const bookmarkX = center + bookWidth * 0.22;
  roundRect(canvas, bookmarkX, top - size * 0.03, bookmarkWidth, bookHeight * 0.55, size * 0.008, PALETTE.accent);
  // Encoche en V du marque-page.
  for (let y = 0; y < size * 0.05; y += 1) {
    const half = (size * 0.05 - y) / 2;
    for (let x = 0; x < half; x += 1) {
      setPixel(canvas, Math.round(bookmarkX + x), Math.round(top - size * 0.03 + bookHeight * 0.55 - y), PALETTE.pageRight);
      setPixel(canvas, Math.round(bookmarkX + bookmarkWidth - x), Math.round(top - size * 0.03 + bookHeight * 0.55 - y), PALETTE.pageRight);
    }
  }
}

function drawMaskableBackground(canvas) {
  const { size } = canvas;
  for (let y = 0; y < size; y += 1) {
    const ratio = y / (size - 1);
    for (let x = 0; x < size; x += 1) {
      setPixel(canvas, x, y, [
        Math.round(PALETTE.bgTop[0] + (PALETTE.bgBottom[0] - PALETTE.bgTop[0]) * ratio),
        Math.round(PALETTE.bgTop[1] + (PALETTE.bgBottom[1] - PALETTE.bgTop[1]) * ratio),
        Math.round(PALETTE.bgTop[2] + (PALETTE.bgBottom[2] - PALETTE.bgTop[2]) * ratio)
      ]);
    }
  }
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc ^= buffer[i];
    for (let j = 0; j < 8; j += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

function encodePng(canvas) {
  const { size, data } = canvas;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // profondeur 8 bits
  header[9] = 2; // couleur RGB
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (size * 3 + 1);
    raw[rowStart] = 0; // filtre "None"
    Buffer.from(data.buffer, data.byteOffset + y * size * 3, size * 3).copy(raw, rowStart + 1);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function buildIcon(size, maskable) {
  const canvas = createCanvas(size);
  if (maskable) {
    drawMaskableBackground(canvas);
    drawBook(canvas, { scale: 0.74 });
  } else {
    gradientBackground(canvas, Math.round(size * 0.22));
    drawBook(canvas);
  }
  return encodePng(canvas);
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const targets = [
    { file: 'icon-192.png', size: 192, maskable: false },
    { file: 'icon-512.png', size: 512, maskable: false },
    { file: 'icon-maskable-512.png', size: 512, maskable: true },
    { file: 'apple-touch-icon-180.png', size: 180, maskable: true },
    { file: 'favicon-64.png', size: 64, maskable: false }
  ];

  targets.forEach(({ file, size, maskable }) => {
    const buffer = buildIcon(size, maskable);
    fs.writeFileSync(path.join(OUT_DIR, file), buffer);
    console.log(`✔ icons/${file} (${size}x${size}, ${(buffer.length / 1024).toFixed(1)} Ko)`);
  });
}

main();
