import { Canvas, useThree } from '@react-three/fiber/native';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Matrix3, ShaderMaterial, Vector2, Vector3 } from 'three';
import { viewToWall, type Quad } from '../../ar/wallQuad';
import type { WallpaperPattern, WallpaperStyle } from '../../data/surfaceProducts';

const STYLE_INDEX: Record<WallpaperStyle, number> = {
  linen: 0,
  plaster: 1,
  stripe: 2,
  brick: 3,
  trellis: 4,
};

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Every pixel is mapped back onto the wall through the inverse perspective
// transform, so the print shrinks into the distance like real wallpaper.
const fragmentShader = /* glsl */ `
uniform mat3 uToWall;
uniform vec2 uView;
uniform vec2 uWallM;
uniform vec3 uBase;
uniform vec3 uAccent;
uniform float uStyle;
uniform float uRepeat;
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

// q is the position on the wall in metres from its top-left corner.
vec3 wallpaper(vec2 q) {
  float r = uRepeat;
  if (uStyle < 0.5) {
    vec2 g = q / r;
    float weave = 0.5 + 0.5 * sin(g.x * 6.2832) * sin(g.y * 6.2832);
    float slub = noise(vec2(g.x * 0.2, g.y * 4.0));
    return mix(uBase, uAccent, 0.3 * weave + 0.35 * slub);
  }
  if (uStyle < 1.5) {
    float t = fbm(q / r * 3.0);
    return mix(uBase, uAccent, smoothstep(0.3, 0.75, t) * 0.85);
  }
  if (uStyle < 2.5) {
    float fromStripe = abs(fract(q.x / r) - 0.5) * r;
    return mix(uBase, uAccent, lineMask(fromStripe, 0.003));
  }
  if (uStyle < 3.5) {
    float row = floor(q.y / r);
    float brickWidth = r * 3.0;
    float bx = q.x / brickWidth + 0.5 * mod(row, 2.0);
    vec2 local = vec2(fract(bx) * brickWidth, fract(q.y / r) * r);
    float toJoint = min(min(local.x, brickWidth - local.x), min(local.y, r - local.y));
    float tint = hash(vec2(floor(bx), row)) * 0.06 + noise(q * 80.0) * 0.05;
    return mix(uBase * (1.0 - tint), uAccent, lineMask(toJoint, 0.005));
  }
  vec2 g = q / r;
  vec2 f = abs(fract(vec2(g.x + g.y, g.y - g.x)) - 0.5);
  float toLine = (0.5 - max(f.x, f.y)) * r * 0.7071;
  float toDot = length(f) * r * 0.7071;
  return mix(uBase, uAccent, max(lineMask(toLine, 0.005), lineMask(toDot, 0.022)));
}

void main() {
  vec2 p = vec2(vUv.x * uView.x, (1.0 - vUv.y) * uView.y);
  vec3 h = uToWall * vec3(p, 1.0);
  vec2 uv = h.xy / h.z;

  float border = min(min(segmentDistance(p, uC0, uC1), segmentDistance(p, uC1, uC2)),
                     min(segmentDistance(p, uC2, uC3), segmentDistance(p, uC3, uC0)));
  vec3 color = wallpaper(uv * uWallM);
  // A gentle falloff from the ceiling keeps the flat print from looking pasted on.
  color *= 0.93 + 0.07 * (1.0 - uv.y);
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

type WallpaperOverlayProps = {
  quad: Quad;
  /** Size of the layer in points; `quad` is in the same space. */
  view: { width: number; height: number };
  wallSizeM: { width: number; height: number };
  swatch: string;
  pattern: WallpaperPattern;
  showOutline: boolean;
};

const WallpaperMesh = ({ quad, view, wallSizeM, swatch, pattern, showOutline }: WallpaperOverlayProps) => {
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
        uToWall: { value: new Matrix3() },
        uView: { value: new Vector2(1, 1) },
        uWallM: { value: new Vector2(1, 1) },
        uBase: { value: new Vector3() },
        uAccent: { value: new Vector3() },
        uStyle: { value: 0 },
        uRepeat: { value: 1 },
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
    const toWall = viewToWall(quad);
    material.visible = toWall !== null;
    const { uniforms } = material;
    if (toWall !== null) {
      (uniforms.uToWall.value as Matrix3).set(...toWall);
    }
    (uniforms.uView.value as Vector2).set(view.width, view.height);
    (uniforms.uWallM.value as Vector2).set(wallSizeM.width, wallSizeM.height);
    uniforms.uBase.value = rgb(swatch);
    uniforms.uAccent.value = rgb(pattern.accent);
    uniforms.uStyle.value = STYLE_INDEX[pattern.style];
    uniforms.uRepeat.value = pattern.repeatM;
    quad.forEach((corner, index) => {
      (uniforms[`uC${index}`].value as Vector2).set(corner.x, corner.y);
    });
    uniforms.uOutline.value = showOutline ? 1 : 0;
    invalidate();
  }, [quad, view, wallSizeM, swatch, pattern, showOutline, invalidate]);

  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial ref={materialRef} args={[parameters]} />
    </mesh>
  );
};

const WallpaperOverlay = (props: WallpaperOverlayProps) => (
  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Canvas
      style={styles.canvas}
      frameloop="demand"
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
      }}
    >
      <WallpaperMesh {...props} />
    </Canvas>
  </View>
);

const styles = StyleSheet.create({
  canvas: {
    flex: 1,
  },
});

export default WallpaperOverlay;
