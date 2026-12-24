import { Canvas, useThree } from '@react-three/fiber/native';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  Matrix3,
  NearestFilter,
  NoColorSpace,
  RGBAFormat,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  Vector3,
} from 'three';
import { coverMapping, estimateWallSize, viewToWall, type Quad } from '../../ar/wallQuad';
import type { WallpaperPattern, WallpaperStyle } from '../../data/surfaceProducts';

const STYLE_INDEX: Record<WallpaperStyle, number> = {
  linen: 0,
  plaster: 1,
  stripe: 2,
  brick: 3,
  trellis: 4,
  paint: 5,
};

const MAX_WALLS = 4;
const NO_OUTLINES: readonly Quad[] = [];

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Every pixel is mapped back onto the wall through the inverse perspective
// transform, so the print shrinks into the distance like real wallpaper.
// With label, coverage and shading maps the print covers only wall pixels,
// the coverage ramp anti-aliases the rim, and the photo's own light and
// shadow are multiplied back in.
const fragmentShader = /* glsl */ `
uniform mat3 uToWall;
uniform mat3 uToWalls[4];
uniform vec2 uWallMs[4];
uniform float uWallCount;
uniform float uMasked;
uniform sampler2D uLabels;
uniform sampler2D uCoverage;
uniform sampler2D uShading;
uniform vec2 uMapSize;
uniform vec2 uCoverOrigin;
uniform vec2 uCoverSize;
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
  if (uStyle < 4.5) {
    vec2 g = q / r;
    vec2 f = abs(fract(vec2(g.x + g.y, g.y - g.x)) - 0.5);
    float toLine = (0.5 - max(f.x, f.y)) * r * 0.7071;
    float toDot = length(f) * r * 0.7071;
    return mix(uBase, uAccent, max(lineMask(toLine, 0.005), lineMask(toDot, 0.022)));
  }
  // Solid paint keeps the stored hex; the photo's shading still sits on top.
  return uBase;
}

float outlineAt(vec2 p) {
  float border = min(min(segmentDistance(p, uC0, uC1), segmentDistance(p, uC1, uC2)),
                     min(segmentDistance(p, uC2, uC3), segmentDistance(p, uC3, uC0)));
  return uOutline * lineMask(border, 1.25);
}

float labelAt(vec2 uv) {
  return floor(texture2D(uLabels, uv).r * 255.0 + 0.5);
}

// Labels stay nearest, so a rim pixel whose coverage is still above zero can
// sit just outside the labelled wall. Borrow a neighbour's id so that ramp
// can anti-alias instead of cutting off on the last labelled texel.
float wallIdNear(vec2 uv) {
  float wall = labelAt(uv);
  if (wall >= 0.5 && wall <= uWallCount) {
    return wall;
  }
  vec2 texel = 1.0 / max(uMapSize, vec2(1.0));
  float neighbour = labelAt(uv + vec2(texel.x, 0.0));
  if (neighbour >= 0.5 && neighbour <= uWallCount) {
    return neighbour;
  }
  neighbour = labelAt(uv - vec2(texel.x, 0.0));
  if (neighbour >= 0.5 && neighbour <= uWallCount) {
    return neighbour;
  }
  neighbour = labelAt(uv + vec2(0.0, texel.y));
  if (neighbour >= 0.5 && neighbour <= uWallCount) {
    return neighbour;
  }
  neighbour = labelAt(uv - vec2(0.0, texel.y));
  if (neighbour >= 0.5 && neighbour <= uWallCount) {
    return neighbour;
  }
  neighbour = labelAt(uv + texel);
  if (neighbour >= 0.5 && neighbour <= uWallCount) {
    return neighbour;
  }
  neighbour = labelAt(uv - texel);
  if (neighbour >= 0.5 && neighbour <= uWallCount) {
    return neighbour;
  }
  neighbour = labelAt(uv + vec2(texel.x, -texel.y));
  if (neighbour >= 0.5 && neighbour <= uWallCount) {
    return neighbour;
  }
  neighbour = labelAt(uv + vec2(-texel.x, texel.y));
  if (neighbour >= 0.5 && neighbour <= uWallCount) {
    return neighbour;
  }
  return 0.0;
}

void main() {
  vec2 p = vec2(vUv.x * uView.x, (1.0 - vUv.y) * uView.y);

  if (uMasked > 0.5) {
    // DataTextures keep the map's top row first, matching photo UV with y down.
    vec2 mapUv = (p - uCoverOrigin) / uCoverSize;
    float wall = wallIdNear(mapUv);
    // Linear sampling of the coverage map: 1 inside the wall, a short ramp on the rim.
    float cover = texture2D(uCoverage, mapUv).r;
    float outline = outlineAt(p);
    if (cover < 0.002 || wall < 0.5 || wall > uWallCount) {
      if (outline < 0.01) {
        discard;
      }
      gl_FragColor = vec4(vec3(outline), outline);
      return;
    }
    int index = int(wall) - 1;
    vec3 h = uToWalls[index] * vec3(p, 1.0);
    if (h.z <= 0.0) {
      discard;
    }
    vec2 uv = h.xy / h.z;
    vec3 color = wallpaper(uv * uWallMs[index]);
    // 128 in the map means "leave the colour as it is".
    color *= texture2D(uShading, mapUv).r * 2.0;
    color = mix(color, vec3(1.0), outline);
    float alpha = max(cover, outline);
    gl_FragColor = vec4(color * alpha, alpha);
    return;
  }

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

/** Expand a one-channel wall-finder map into RGBA so Expo GL can upload it. */
export const packWallMapRgba = (data: Uint8Array): Uint8Array => {
  const packed = new Uint8Array(data.length * 4);
  for (let index = 0; index < data.length; index += 1) {
    const value = data[index] ?? 0;
    const offset = index * 4;
    packed[offset] = value;
    packed[offset + 1] = value;
    packed[offset + 2] = value;
    packed[offset + 3] = 255;
  }
  return packed;
};

/** RGBA map from the wall finder. Labels use nearest filtering so wall ids stay discrete; coverage and shading use linear. */
export const createWallMapTexture = (
  rgba: Uint8Array,
  width: number,
  height: number,
  nearest = false,
): DataTexture => {
  const texture = new DataTexture(rgba, width, height, RGBAFormat, UnsignedByteType);
  const filter = nearest ? NearestFilter : LinearFilter;
  texture.magFilter = filter;
  texture.minFilter = filter;
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.colorSpace = NoColorSpace;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
};

const emptyMapTexture = (): DataTexture => createWallMapTexture(packWallMapRgba(new Uint8Array([0])), 1, 1);

const setWallMatrix = (matrix: Matrix3, quad: Quad | undefined): void => {
  const toWall = quad === undefined ? null : viewToWall(quad);
  if (toWall === null) {
    // A zero third row makes h.z stay 0, so the shader skips this wall.
    matrix.set(0, 0, 0, 0, 0, 0, 0, 0, 0);
    return;
  }
  matrix.set(...toWall);
};

type WallpaperOverlayProps = {
  quad: Quad;
  /** Size of the layer in points; `quad` is in the same space. */
  view: { width: number; height: number };
  wallSizeM: { width: number; height: number };
  swatch: string;
  pattern: WallpaperPattern;
  showOutline: boolean;
  /**
   * Wall-finder maps. When labels, coverage and shading are set together with
   * `outlines`, wallpaper covers only wall pixels, uses coverage as alpha, and
   * is multiplied by the photo's shading.
   */
  labels?: DataTexture | null;
  coverage?: DataTexture | null;
  shading?: DataTexture | null;
  /** View-space outline of each wall, wall 1 first. At most four are used. */
  outlines?: readonly Quad[];
};

const WallpaperMesh = ({
  quad,
  view,
  wallSizeM,
  swatch,
  pattern,
  showOutline,
  labels = null,
  coverage = null,
  shading = null,
  outlines = NO_OUTLINES,
}: WallpaperOverlayProps) => {
  const invalidate = useThree((state) => state.invalidate);
  const materialRef = useRef<ShaderMaterial>(null);
  const placeholders = useMemo(
    () => ({ labels: emptyMapTexture(), coverage: emptyMapTexture(), shading: emptyMapTexture() }),
    [],
  );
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
        uToWalls: { value: [new Matrix3(), new Matrix3(), new Matrix3(), new Matrix3()] },
        uWallMs: { value: [new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1)] },
        uWallCount: { value: 0 },
        uMasked: { value: 0 },
        uLabels: { value: placeholders.labels },
        uCoverage: { value: placeholders.coverage },
        uShading: { value: placeholders.shading },
        uMapSize: { value: new Vector2(1, 1) },
        uCoverOrigin: { value: new Vector2() },
        uCoverSize: { value: new Vector2(1, 1) },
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
    [placeholders],
  );

  useEffect(
    () => () => {
      placeholders.labels.dispose();
      placeholders.coverage.dispose();
      placeholders.shading.dispose();
    },
    [placeholders],
  );

  useEffect(() => {
    let frame = 0;
    const applyUniforms = () => {
      const material = materialRef.current;
      if (material === null) {
        // The demand canvas can mount the mesh after this effect; retry next frame.
        frame = requestAnimationFrame(applyUniforms);
        return;
      }
      const { uniforms } = material;
      const wallCount = Math.min(outlines.length, MAX_WALLS);
      const masked = labels !== null && coverage !== null && shading !== null && wallCount > 0;
      const toWall = viewToWall(quad);
      material.visible = masked || toWall !== null;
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
      uniforms.uMasked.value = masked ? 1 : 0;
      uniforms.uWallCount.value = masked ? wallCount : 0;
      uniforms.uLabels.value = labels ?? placeholders.labels;
      uniforms.uCoverage.value = coverage ?? placeholders.coverage;
      uniforms.uShading.value = shading ?? placeholders.shading;

      const matrices = uniforms.uToWalls.value as Matrix3[];
      const sizes = uniforms.uWallMs.value as Vector2[];
      for (let index = 0; index < MAX_WALLS; index += 1) {
        const outline = masked ? outlines[index] : undefined;
        setWallMatrix(matrices[index], outline);
        const size =
          outline === undefined
            ? wallSizeM
            : wallCount === 1
              ? wallSizeM
              : estimateWallSize(outline, null);
        sizes[index].set(size.width, size.height);
      }

      if (masked && labels !== null) {
        const cover = coverMapping({ width: labels.image.width, height: labels.image.height }, view);
        (uniforms.uMapSize.value as Vector2).set(labels.image.width, labels.image.height);
        (uniforms.uCoverOrigin.value as Vector2).set(cover.origin.x, cover.origin.y);
        (uniforms.uCoverSize.value as Vector2).set(cover.size.width, cover.size.height);
      }
      invalidate();
    };
    applyUniforms();
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [
    quad,
    view,
    wallSizeM,
    swatch,
    pattern,
    showOutline,
    labels,
    coverage,
    shading,
    outlines,
    placeholders,
    invalidate,
  ]);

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
      onCreated={({ gl, invalidate }) => {
        gl.setClearColor(0x000000, 0);
        invalidate();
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
