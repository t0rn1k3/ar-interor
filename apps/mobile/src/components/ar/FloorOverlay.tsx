import { Canvas, useThree } from '@react-three/fiber/native';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Matrix3, ShaderMaterial, Vector2, Vector3 } from 'three';
import { viewToWall, type Quad } from '../../ar/wallQuad';
import type { FloorPattern, FloorStyle } from '../../data/surfaceProducts';

const STYLE_INDEX: Record<FloorStyle, number> = {
  plank: 0,
  herringbone: 1,
  chevron: 2,
  basketweave: 3,
  tile: 4,
  marble: 5,
};

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Every pixel is mapped onto the floor through the inverse perspective transform,
// then scaled to metres so board and tile counts follow the room, not the screen.
const fragmentShader = /* glsl */ `
uniform mat3 uToFloor;
uniform vec2 uView;
uniform vec2 uFloorM;
uniform vec3 uBase;
uniform vec3 uAccent;
uniform float uStyle;
uniform float uBoardW;
uniform float uBoardL;
uniform vec2 uC0;
uniform vec2 uC1;
uniform vec2 uC2;
uniform vec2 uC3;
uniform float uOutline;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amplitude * noise(p);
    p *= 2.0;
    amplitude *= 0.5;
  }
  return value;
}

float lineMask(float d, float halfWidth) {
  float aa = fwidth(d);
  return 1.0 - smoothstep(halfWidth - aa, halfWidth + aa, d);
}

float segmentDistance(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

vec3 woodTint(vec2 id, vec2 q) {
  float tint = hash(id) * 0.07 + noise(q * 40.0) * 0.04;
  return uBase * (1.0 - tint);
}

// q is the position on the floor in metres from its far-left corner.
vec3 flooring(vec2 q) {
  float bw = max(uBoardW, 0.01);
  float bl = max(uBoardL, 0.01);
  float joint = 0.004;

  if (uStyle < 0.5) {
    // Straight plank: rows along the depth, staggered end joints.
    float row = floor(q.y / bw);
    float offset = 0.5 * bl * mod(row, 2.0);
    float col = floor((q.x + offset) / bl);
    vec2 local = vec2(fract((q.x + offset) / bl) * bl, fract(q.y / bw) * bw);
    float toJoint = min(min(local.x, bl - local.x), min(local.y, bw - local.y));
    return mix(woodTint(vec2(col, row), q), uAccent, lineMask(toJoint, joint));
  }

  if (uStyle < 1.5) {
    // Italian herringbone: rectangles laid at ±45°.
    float aspect = bl / bw;
    vec2 p = rot(-0.7853982) * q / bw;
    p.x -= floor(p.y);
    p = vec2(mod(p.x, 2.0 * aspect), mod(p.y, 1.0));
    vec2 id = floor(vec2(p.x / aspect, p.y));
    if (p.x >= aspect) {
      vec2 r = p;
      p.y = mod(r.x, 1.0);
      p.x = (2.0 * aspect - ceil(r.x)) + r.y;
      id = floor(vec2(r.x / aspect, floor(r.y)));
    }
    float toJoint = min(min(p.x, aspect - p.x), min(p.y, 1.0 - p.y)) * bw;
    return mix(woodTint(id, q), uAccent, lineMask(toJoint, joint));
  }

  if (uStyle < 2.5) {
    // Chevron: pointed V pairs along the depth.
    float halfW = bl * 0.7071;
    float row = floor(q.y / bw);
    float pair = floor(q.x / (2.0 * halfW));
    float localX = q.x - pair * 2.0 * halfW;
    float left = localX < halfW ? 1.0 : 0.0;
    vec2 local = left > 0.5
      ? vec2(localX, fract(q.y / bw) * bw)
      : vec2(localX - halfW, fract(q.y / bw) * bw);
    // Tip along the centre seam.
    float slant = left > 0.5 ? local.x / halfW : 1.0 - local.x / halfW;
    float tipY = slant * bw;
    float toSeam = abs(localX - halfW);
    float toRow = min(local.y, bw - local.y);
    float toEnd = abs(local.y - tipY);
    float toJoint = min(min(toSeam, toRow), toEnd * 0.5);
    float tint = hash(vec2(pair * 2.0 + (1.0 - left), row)) * 0.07;
    return mix(uBase * (1.0 - tint), uAccent, lineMask(toJoint, joint));
  }

  if (uStyle < 3.5) {
    // Basketweave: alternating horizontal / vertical board groups.
    float cell = bl;
    vec2 cellId = floor(q / cell);
    vec2 local = fract(q / cell) * cell;
    float horizontal = mod(cellId.x + cellId.y, 2.0) < 0.5 ? 1.0 : 0.0;
    float strip = horizontal > 0.5 ? floor(local.y / bw) : floor(local.x / bw);
    float along = horizontal > 0.5 ? local.y : local.x;
    float across = horizontal > 0.5 ? local.x : local.y;
    float toStrip = min(fract(along / bw) * bw, bw - fract(along / bw) * bw);
    float toCell = min(min(local.x, cell - local.x), min(local.y, cell - local.y));
    float toJoint = min(toStrip, toCell);
    float tint = hash(vec2(cellId.x * 3.0 + strip, cellId.y)) * 0.06
      + noise(vec2(across, along) * 30.0) * 0.03;
    return mix(uBase * (1.0 - tint), uAccent, lineMask(toJoint, joint));
  }

  if (uStyle < 4.5) {
    // Large tile with grout.
    vec2 local = vec2(fract(q.x / bl) * bl, fract(q.y / bw) * bw);
    float toJoint = min(min(local.x, bl - local.x), min(local.y, bw - local.y));
    float tint = hash(floor(vec2(q.x / bl, q.y / bw))) * 0.04;
    return mix(uBase * (1.0 - tint), uAccent, lineMask(toJoint, joint * 1.5));
  }

  // Marble: large tiles plus soft veins.
  vec2 tileId = floor(vec2(q.x / bl, q.y / bw));
  vec2 local = vec2(fract(q.x / bl) * bl, fract(q.y / bw) * bw);
  float toJoint = min(min(local.x, bl - local.x), min(local.y, bw - local.y));
  float vein = fbm(q * 2.4 + tileId * 1.7);
  float veinMask = smoothstep(0.48, 0.56, vein) * (1.0 - smoothstep(0.62, 0.72, vein));
  vec3 face = mix(uBase, uAccent, veinMask * 0.85);
  return mix(face, uAccent, lineMask(toJoint, joint * 1.5));
}

void main() {
  vec2 p = vec2(vUv.x * uView.x, (1.0 - vUv.y) * uView.y);
  vec3 h = uToFloor * vec3(p, 1.0);
  vec2 uv = h.xy / h.z;

  float border = min(min(segmentDistance(p, uC0, uC1), segmentDistance(p, uC1, uC2)),
                     min(segmentDistance(p, uC2, uC3), segmentDistance(p, uC3, uC0)));
  vec3 color = flooring(uv * uFloorM);
  // Slightly darker toward the far edge so the flat print reads as a floor plane.
  color *= 0.9 + 0.1 * uv.y;
  float alpha = 0.93 * smoothstep(0.0, 1.5, border);
  float outline = uOutline * lineMask(border, 1.25);
  color = mix(color, vec3(1.0), outline);
  alpha = max(alpha, outline);

  if (h.z <= 0.0 || uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    discard;
  }
  gl_FragColor = vec4(color * alpha, alpha);
}
`;

/** Raw sRGB channels; the shader writes them straight to the canvas without color management. */
const rgb = (hex: string): Vector3 => {
  const value = Number.parseInt(hex.replace('#', ''), 16);
  return new Vector3(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
};

type FloorOverlayProps = {
  quad: Quad;
  /** Size of the layer in points; `quad` is in the same space. */
  view: { width: number; height: number };
  /** Floor width × depth in metres (`height` is depth into the room). */
  floorSizeM: { width: number; height: number };
  swatch: string;
  pattern: FloorPattern;
  showOutline: boolean;
};

const FloorMesh = ({ quad, view, floorSizeM, swatch, pattern, showOutline }: FloorOverlayProps) => {
  const invalidate = useThree((state) => state.invalidate);
  const materialRef = useRef<ShaderMaterial>(null);
  const parameters = useMemo(
    () => ({
      vertexShader,
      fragmentShader,
      transparent: true,
      premultipliedAlpha: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uToFloor: { value: new Matrix3() },
        uView: { value: new Vector2(1, 1) },
        uFloorM: { value: new Vector2(1, 1) },
        uBase: { value: new Vector3() },
        uAccent: { value: new Vector3() },
        uStyle: { value: 0 },
        uBoardW: { value: 0.14 },
        uBoardL: { value: 1.2 },
        uC0: { value: new Vector2() },
        uC1: { value: new Vector2() },
        uC2: { value: new Vector2() },
        uC3: { value: new Vector2() },
        uOutline: { value: 0 },
      },
    }),
    [],
  );

  useEffect(() => {
    const material = materialRef.current;
    if (material === null) {
      return;
    }
    const { uniforms } = material;
    const toFloor = viewToWall(quad);
    material.visible = toFloor !== null;
    if (toFloor !== null) {
      (uniforms.uToFloor.value as Matrix3).set(...toFloor);
    }
    (uniforms.uView.value as Vector2).set(view.width, view.height);
    (uniforms.uFloorM.value as Vector2).set(floorSizeM.width, floorSizeM.height);
    uniforms.uBase.value = rgb(swatch);
    uniforms.uAccent.value = rgb(pattern.accent);
    uniforms.uStyle.value = STYLE_INDEX[pattern.style];
    uniforms.uBoardW.value = pattern.boardWidthM;
    uniforms.uBoardL.value = pattern.boardLengthM;
    quad.forEach((corner, index) => {
      (uniforms[`uC${index}`].value as Vector2).set(corner.x, corner.y);
    });
    uniforms.uOutline.value = showOutline ? 1 : 0;
    invalidate();
  }, [quad, view, floorSizeM, swatch, pattern, showOutline, invalidate]);

  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial ref={materialRef} args={[parameters]} />
    </mesh>
  );
};

const FloorOverlay = (props: FloorOverlayProps) => (
  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Canvas
      style={styles.canvas}
      frameloop="demand"
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
      }}
    >
      <FloorMesh {...props} />
    </Canvas>
  </View>
);

const styles = StyleSheet.create({
  canvas: {
    flex: 1,
  },
});

export default FloorOverlay;
