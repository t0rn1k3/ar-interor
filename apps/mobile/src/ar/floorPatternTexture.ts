import { File, Paths } from 'expo-file-system';
import type { FloorPattern, FloorStyle } from '../data/surfaceProducts';

/** One metre of pattern; UVs on detected planes already repeat once per metre. */
const TEXTURE_SIZE = 256;

type Rgb = readonly [number, number, number];

const STYLE_INDEX: Record<FloorStyle, number> = {
  plank: 0,
  herringbone: 1,
  chevron: 2,
  basketweave: 3,
  tile: 4,
  marble: 5,
};

const rgb = (hex: string): Rgb => {
  const value = Number.parseInt(hex.replace('#', ''), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const hash = (x: number, y: number): number => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

const noise = (x: number, y: number): number => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

const fbm = (x: number, y: number): number => {
  let value = 0;
  let amplitude = 0.5;
  let px = x;
  let py = y;
  for (let i = 0; i < 4; i += 1) {
    value += amplitude * noise(px, py);
    px *= 2;
    py *= 2;
    amplitude *= 0.5;
  }
  return value;
};

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const scaleRgb = (c: Rgb, factor: number): Rgb => [c[0] * factor, c[1] * factor, c[2] * factor];

/** GLSL-style `mod`: always in [0, period). */
const mod = (value: number, period: number): number => {
  const m = value % period;
  return m < 0 ? m + period : m;
};

const lineMask = (distance: number, halfWidth: number): number => {
  // Soft edge ~1 texel so joints stay visible after the texture is scaled.
  const aa = 1 / TEXTURE_SIZE;
  if (distance <= halfWidth - aa) {
    return 1;
  }
  if (distance >= halfWidth + aa) {
    return 0;
  }
  return 1 - (distance - (halfWidth - aa)) / (2 * aa);
};

/**
 * Colour of one point on the floor in metres. Kept in step with the GLSL in FloorOverlay.tsx
 * so the repeating AR albedo matches the camera preview.
 */
const flooring = (qx: number, qy: number, base: Rgb, accent: Rgb, pattern: FloorPattern): Rgb => {
  const style = STYLE_INDEX[pattern.style];
  const bw = Math.max(pattern.boardWidthM, 0.01);
  const bl = Math.max(pattern.boardLengthM, 0.01);
  const joint = 0.004;

  const woodTint = (idX: number, idY: number): Rgb => {
    const tint = hash(idX, idY) * 0.07 + noise(qx * 40, qy * 40) * 0.04;
    return scaleRgb(base, 1 - tint);
  };

  if (style < 0.5) {
    const row = Math.floor(qy / bw);
    const offset = 0.5 * bl * (row % 2);
    const col = Math.floor((qx + offset) / bl);
    const localX = mod(qx + offset, bl);
    const localY = mod(qy, bw);
    const toJoint = Math.min(Math.min(localX, bl - localX), Math.min(localY, bw - localY));
    return mix(woodTint(col, row), accent, lineMask(toJoint, joint));
  }

  if (style < 1.5) {
    const aspect = bl / bw;
    const angle = -0.7853982;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    let px = (cos * qx - sin * qy) / bw;
    let py = (sin * qx + cos * qy) / bw;
    px -= Math.floor(py);
    px = mod(px, 2 * aspect);
    py = mod(py, 1);
    let idX = Math.floor(px / aspect);
    let idY = Math.floor(py);
    if (px >= aspect) {
      const rx = px;
      const ry = py;
      py = mod(rx, 1);
      px = 2 * aspect - Math.ceil(rx) + ry;
      idX = Math.floor(rx / aspect);
      idY = Math.floor(ry);
    }
    const toJoint = Math.min(Math.min(px, aspect - px), Math.min(py, 1 - py)) * bw;
    return mix(woodTint(idX, idY), accent, lineMask(toJoint, joint));
  }

  if (style < 2.5) {
    const halfW = bl * 0.7071;
    const row = Math.floor(qy / bw);
    const pair = Math.floor(qx / (2 * halfW));
    const localX = qx - pair * 2 * halfW;
    const left = localX < halfW;
    const lx = left ? localX : localX - halfW;
    const ly = mod(qy, bw);
    const slant = left ? lx / halfW : 1 - lx / halfW;
    const tipY = slant * bw;
    const toSeam = Math.abs(localX - halfW);
    const toRow = Math.min(ly, bw - ly);
    const toEnd = Math.abs(ly - tipY);
    const toJoint = Math.min(Math.min(toSeam, toRow), toEnd * 0.5);
    const tint = hash(pair * 2 + (left ? 0 : 1), row) * 0.07;
    return mix(scaleRgb(base, 1 - tint), accent, lineMask(toJoint, joint));
  }

  if (style < 3.5) {
    const cell = bl;
    const cellX = Math.floor(qx / cell);
    const cellY = Math.floor(qy / cell);
    const localX = mod(qx, cell);
    const localY = mod(qy, cell);
    const horizontal = (cellX + cellY) % 2 === 0;
    const strip = horizontal ? Math.floor(localY / bw) : Math.floor(localX / bw);
    const along = horizontal ? localY : localX;
    const across = horizontal ? localX : localY;
    const toStrip = Math.min(mod(along, bw), bw - mod(along, bw));
    const toCell = Math.min(Math.min(localX, cell - localX), Math.min(localY, cell - localY));
    const toJoint = Math.min(toStrip, toCell);
    const tint = hash(cellX * 3 + strip, cellY) * 0.06 + noise(across * 30, along * 30) * 0.03;
    return mix(scaleRgb(base, 1 - tint), accent, lineMask(toJoint, joint));
  }

  if (style < 4.5) {
    const localX = mod(qx, bl);
    const localY = mod(qy, bw);
    const toJoint = Math.min(Math.min(localX, bl - localX), Math.min(localY, bw - localY));
    const tint = hash(Math.floor(qx / bl), Math.floor(qy / bw)) * 0.04;
    return mix(scaleRgb(base, 1 - tint), accent, lineMask(toJoint, joint * 1.5));
  }

  const tileX = Math.floor(qx / bl);
  const tileY = Math.floor(qy / bw);
  const localX = mod(qx, bl);
  const localY = mod(qy, bw);
  const toJoint = Math.min(Math.min(localX, bl - localX), Math.min(localY, bw - localY));
  const vein = fbm(qx * 2.4 + tileX * 1.7, qy * 2.4 + tileY * 1.7);
  const veinMask =
    smoothstep(0.48, 0.56, vein) * (1 - smoothstep(0.62, 0.72, vein));
  const face = mix(base, accent, veinMask * 0.85);
  return mix(face, accent, lineMask(toJoint, joint * 1.5));
};

const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

/** Positive-modulo so board rows wrap cleanly at the 1 m tile edges. */
const wrap1 = (value: number, size: number): number => {
  const m = value % size;
  return m < 0 ? m + size : m;
};

const rasterize = (swatch: string, pattern: FloorPattern): Uint8Array => {
  const base = rgb(swatch);
  const accent = rgb(pattern.accent);
  const pixels = new Uint8Array(TEXTURE_SIZE * TEXTURE_SIZE * 3);
  for (let y = 0; y < TEXTURE_SIZE; y += 1) {
    for (let x = 0; x < TEXTURE_SIZE; x += 1) {
      // Sample the centre of each texel in metres over the unit square.
      const qx = wrap1((x + 0.5) / TEXTURE_SIZE, 1);
      const qy = wrap1((y + 0.5) / TEXTURE_SIZE, 1);
      const color = flooring(qx, qy, base, accent, pattern);
      const i = (y * TEXTURE_SIZE + x) * 3;
      pixels[i] = Math.min(255, Math.max(0, Math.round(color[0])));
      pixels[i + 1] = Math.min(255, Math.max(0, Math.round(color[1])));
      pixels[i + 2] = Math.min(255, Math.max(0, Math.round(color[2])));
    }
  }
  return pixels;
};

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return c >>> 0;
});

/** Uncompressed RGB PNG bytes (same approach as Viro's procedural surfaces). */
const encodePngRgb = (size: number, pixels: Uint8Array): Uint8Array => {
  const row = size * 3 + 1;
  const raw = new Uint8Array(row * size);
  for (let y = 0; y < size; y += 1) {
    raw.set(pixels.subarray(y * size * 3, (y + 1) * size * 3), y * row + 1);
  }

  const blocks = Math.ceil(raw.length / 65535);
  const zlib = new Uint8Array(2 + raw.length + blocks * 5 + 4);
  zlib[0] = 0x78;
  zlib[1] = 0x01;
  let offset = 2;
  for (let i = 0; i < blocks; i += 1) {
    const len = Math.min(65535, raw.length - i * 65535);
    zlib[offset++] = i === blocks - 1 ? 1 : 0;
    zlib[offset++] = len & 255;
    zlib[offset++] = len >>> 8;
    zlib[offset++] = ~len & 255;
    zlib[offset++] = (~len >>> 8) & 255;
    zlib.set(raw.subarray(i * 65535, i * 65535 + len), offset);
    offset += len;
  }
  let a = 1;
  let b = 0;
  for (let i = 0; i < raw.length; i += 1) {
    a = (a + raw[i]!) % 65521;
    b = (b + a) % 65521;
  }
  const adler = ((b << 16) | a) >>> 0;
  zlib[offset++] = adler >>> 24;
  zlib[offset++] = (adler >>> 16) & 255;
  zlib[offset++] = (adler >>> 8) & 255;
  zlib[offset++] = adler & 255;

  const chunk = (type: string, data: Uint8Array): Uint8Array => {
    const out = new Uint8Array(12 + data.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, data.length);
    for (let i = 0; i < 4; i += 1) {
      out[4 + i] = type.charCodeAt(i);
    }
    out.set(data, 8);
    let crc = 0xffffffff;
    for (let i = 4; i < 8 + data.length; i += 1) {
      crc = CRC_TABLE[(crc ^ out[i]!) & 255]! ^ (crc >>> 8);
    }
    view.setUint32(8 + data.length, (crc ^ 0xffffffff) >>> 0);
    return out;
  };

  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, size);
  ihdrView.setUint32(4, size);
  ihdr.set([8, 2, 0, 0, 0], 8);

  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.subarray(0, offset)),
    chunk('IEND', new Uint8Array(0)),
  ];
  const bytes = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  parts.reduce((at, part) => {
    bytes.set(part, at);
    return at + part.length;
  }, 0);
  return bytes;
};

const pending = new Map<string, Promise<string>>();

/**
 * Writes a 1 m × 1 m floor pattern PNG into the cache and returns its file URI.
 * Callers keep the flat swatch if this rejects.
 */
export const floorPatternAlbedoUri = (
  productId: string,
  swatch: string,
  pattern: FloorPattern,
): Promise<string> => {
  const cached = pending.get(productId);
  if (cached !== undefined) {
    return cached;
  }

  const task = (async () => {
    const file = new File(Paths.cache, `floor-pattern-${productId}.png`);
    if (!file.exists) {
      const png = encodePngRgb(TEXTURE_SIZE, rasterize(swatch, pattern));
      file.create();
      await file.write(png);
    }
    return file.uri;
  })();

  pending.set(productId, task);
  task.catch(() => {
    pending.delete(productId);
  });
  return task;
};
