// Writes assets/models/sample-sofa.glb: a low-poly sofa sized like the seed's
// Minimalist Sofa (180 × 80 × 80 cm), in meters with its origin on the floor.
// Run with `node scripts/generate-sample-glb.mjs` from apps/mobile.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FABRIC = [
  { center: [0, 0.28, 0], size: [1.8, 0.28, 0.8] },
  { center: [0, 0.59, -0.3], size: [1.8, 0.42, 0.2] },
  { center: [-0.81, 0.53, 0], size: [0.18, 0.22, 0.8] },
  { center: [0.81, 0.53, 0], size: [0.18, 0.22, 0.8] },
  { center: [-0.365, 0.465, 0.1], size: [0.71, 0.09, 0.6] },
  { center: [0.365, 0.465, 0.1], size: [0.71, 0.09, 0.6] },
];

const LEGS = [-0.82, 0.82].flatMap((x) =>
  [-0.33, 0.33].map((z) => ({ center: [x, 0.07, z], size: [0.05, 0.14, 0.05] })),
);

// Each face: outward normal, then the two in-plane axes in counter-clockwise order.
const FACES = [
  { normal: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { normal: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { normal: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { normal: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { normal: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { normal: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
];

const buildBoxes = (boxes) => {
  const positions = [];
  const normals = [];
  const indices = [];
  for (const { center, size } of boxes) {
    const half = size.map((value) => value / 2);
    for (const { normal, u, v } of FACES) {
      const base = positions.length / 3;
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        for (let axis = 0; axis < 3; axis += 1) {
          positions.push(
            center[axis] + (normal[axis] + u[axis] * su + v[axis] * sv) * half[axis],
          );
          normals.push(normal[axis]);
        }
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  return { positions, normals, indices };
};

const parts = [
  { name: 'Fabric', color: [0.86, 0.82, 0.76, 1], roughness: 0.9, geometry: buildBoxes(FABRIC) },
  { name: 'Oak legs', color: [0.55, 0.4, 0.26, 1], roughness: 0.6, geometry: buildBoxes(LEGS) },
];

const chunks = [];
let byteLength = 0;
const bufferViews = [];
const accessors = [];

const addView = (typed, target) => {
  const bytes = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
  bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: bytes.length, target });
  chunks.push(bytes);
  byteLength += bytes.length;
  const padding = (4 - (byteLength % 4)) % 4;
  if (padding > 0) {
    chunks.push(Buffer.alloc(padding));
    byteLength += padding;
  }
  return bufferViews.length - 1;
};

const ARRAY_BUFFER = 34962;
const ELEMENT_ARRAY_BUFFER = 34963;
const FLOAT = 5126;
const UNSIGNED_SHORT = 5123;

const primitives = parts.map(({ geometry }, material) => {
  const { positions, normals, indices } = geometry;
  const min = [0, 1, 2].map((axis) => Math.min(...positions.filter((_, i) => i % 3 === axis)));
  const max = [0, 1, 2].map((axis) => Math.max(...positions.filter((_, i) => i % 3 === axis)));
  const count = positions.length / 3;

  accessors.push({
    bufferView: addView(new Float32Array(positions), ARRAY_BUFFER),
    componentType: FLOAT,
    count,
    type: 'VEC3',
    min,
    max,
  });
  const position = accessors.length - 1;
  accessors.push({
    bufferView: addView(new Float32Array(normals), ARRAY_BUFFER),
    componentType: FLOAT,
    count,
    type: 'VEC3',
  });
  const normal = accessors.length - 1;
  accessors.push({
    bufferView: addView(new Uint16Array(indices), ELEMENT_ARRAY_BUFFER),
    componentType: UNSIGNED_SHORT,
    count: indices.length,
    type: 'SCALAR',
  });

  return { attributes: { POSITION: position, NORMAL: normal }, indices: accessors.length - 1, material };
});

const gltf = {
  asset: { version: '2.0', generator: 'ar-interior generate-sample-glb' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ name: 'Sample sofa', mesh: 0 }],
  meshes: [{ name: 'Sample sofa', primitives }],
  materials: parts.map(({ name, color, roughness }) => ({
    name,
    pbrMetallicRoughness: { baseColorFactor: color, metallicFactor: 0, roughnessFactor: roughness },
  })),
  accessors,
  bufferViews,
  buffers: [{ byteLength }],
};

const pad = (buffer, fill) => {
  const padding = (4 - (buffer.length % 4)) % 4;
  return padding === 0 ? buffer : Buffer.concat([buffer, Buffer.alloc(padding, fill)]);
};

const json = pad(Buffer.from(JSON.stringify(gltf)), 0x20);
const bin = pad(Buffer.concat(chunks), 0);
const chunkHeader = (length, type) => {
  const header = Buffer.alloc(8);
  header.writeUInt32LE(length, 0);
  header.writeUInt32LE(type, 4);
  return header;
};
const totalLength = 12 + 8 + json.length + 8 + bin.length;
const fileHeader = Buffer.alloc(12);
fileHeader.writeUInt32LE(0x46546c67, 0);
fileHeader.writeUInt32LE(2, 4);
fileHeader.writeUInt32LE(totalLength, 8);

const output = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'models', 'sample-sofa.glb');
mkdirSync(dirname(output), { recursive: true });
writeFileSync(
  output,
  Buffer.concat([fileHeader, chunkHeader(json.length, 0x4e4f534a), json, chunkHeader(bin.length, 0x004e4942), bin]),
);
console.log(`Wrote ${output} (${totalLength} bytes)`);
