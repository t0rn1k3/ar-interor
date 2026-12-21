export interface Point {
  x: number;
  y: number;
}

/** Wall corners in view points: top-left, top-right, bottom-right, bottom-left. */
export type Quad = readonly [Point, Point, Point, Point];

/** Row-major 3 × 3 matrix. */
export type Mat3 = readonly [number, number, number, number, number, number, number, number, number];

/** Typical ceiling height, used to size the pattern when the wall has not been measured. */
export const DEFAULT_WALL_HEIGHT_M = 2.6;

/** Assumed room depth when the floor has not been measured. */
export const DEFAULT_FLOOR_DEPTH_M = 4;

export const rectQuad = (left: number, top: number, right: number, bottom: number): Quad => [
  { x: left, y: top },
  { x: right, y: top },
  { x: right, y: bottom },
  { x: left, y: bottom },
];

export const moveCorner = (quad: Quad, index: number, point: Point): Quad =>
  quad.map((corner, cornerIndex) => (cornerIndex === index ? point : corner)) as unknown as Quad;

/** Dragging a corner past its neighbours would fold the wallpaper over itself, so those moves are refused. */
export const isConvex = (quad: Quad): boolean => {
  let sign = 0;
  for (let index = 0; index < 4; index += 1) {
    const a = quad[index];
    const b = quad[(index + 1) % 4];
    const c = quad[(index + 2) % 4];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1) {
      return false;
    }
    if (sign === 0) {
      sign = Math.sign(cross);
    } else if (Math.sign(cross) !== sign) {
      return false;
    }
  }
  return true;
};

/** Maps the unit square (u right, v down) onto `quad`, so (0,0) lands on the top-left corner. */
const squareToQuad = ([p0, p1, p2, p3]: Quad): Mat3 | null => {
  const dx1 = p1.x - p2.x;
  const dx2 = p3.x - p2.x;
  const dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y;
  const dy2 = p3.y - p2.y;
  const dy3 = p0.y - p1.y + p2.y - p3.y;
  const det = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(det) < 1e-9) {
    return null;
  }
  const g = (dx3 * dy2 - dx2 * dy3) / det;
  const h = (dx1 * dy3 - dx3 * dy1) / det;
  return [
    p1.x - p0.x + g * p1.x,
    p3.x - p0.x + h * p3.x,
    p0.x,
    p1.y - p0.y + g * p1.y,
    p3.y - p0.y + h * p3.y,
    p0.y,
    g,
    h,
    1,
  ];
};

const invert = ([a, b, c, d, e, f, g, h, i]: Mat3): Mat3 | null => {
  const A = e * i - f * h;
  const B = f * g - d * i;
  const C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-12) {
    return null;
  }
  return [
    A / det,
    (c * h - b * i) / det,
    (b * f - c * e) / det,
    B / det,
    (a * i - c * g) / det,
    (c * d - a * f) / det,
    C / det,
    (b * g - a * h) / det,
    (a * e - b * d) / det,
  ];
};

/** Perspective transform from a view point to the wall's (u, v) in 0…1. */
export const viewToWall = (quad: Quad): Mat3 | null => {
  const forward = squareToQuad(quad);
  return forward === null ? null : invert(forward);
};

/**
 * Where a photo shown with `resizeMode="cover"` sits in its view. The photo is
 * scaled until it fills the view and then centred, so the part that overflows is cut off.
 */
export interface CoverMapping {
  /** The photo's top-left corner in view points. Zero or negative, since the overflow starts off-screen. */
  origin: Point;
  /** The whole photo's size in view points, cut-off parts included. */
  size: { width: number; height: number };
}

/** Only the photo's proportions matter, so `image` can be in any unit. Both sizes must be positive. */
export const coverMapping = (
  image: { width: number; height: number },
  view: { width: number; height: number },
): CoverMapping => {
  const scale = Math.max(view.width / image.width, view.height / image.height);
  const size = { width: image.width * scale, height: image.height * scale };
  return {
    origin: { x: (view.width - size.width) / 2, y: (view.height - size.height) / 2 },
    size,
  };
};

/** Takes a point given as fractions of the photo's width and height to view points. */
export const imageToView = ({ origin, size }: CoverMapping, point: Point): Point => ({
  x: origin.x + point.x * size.width,
  y: origin.y + point.y * size.height,
});

/** The reverse of `imageToView`. A point inside the view lands inside 0…1, because the photo covers the view. */
export const viewToImage = ({ origin, size }: CoverMapping, point: Point): Point => ({
  x: (point.x - origin.x) / size.width,
  y: (point.y - origin.y) / size.height,
});

const distance = (a: Point, b: Point): number => Math.hypot(b.x - a.x, b.y - a.y);

/**
 * Real-world wall size for scaling the pattern. A measured wall wins; otherwise the
 * wall is taken to be ceiling height tall and as wide as the outline's proportions suggest.
 */
export const estimateWallSize = (
  quad: Quad,
  measured: { width: number; height: number } | null,
): { width: number; height: number } => {
  if (measured !== null && measured.width > 0 && measured.height > 0) {
    return measured;
  }
  const [p0, p1, p2, p3] = quad;
  const across = (distance(p0, p1) + distance(p3, p2)) / 2;
  const tall = (distance(p0, p3) + distance(p1, p2)) / 2;
  const height = DEFAULT_WALL_HEIGHT_M;
  return { width: tall > 0 ? (height * across) / tall : height, height };
};

/**
 * Real-world floor size for scaling the pattern. A measured floor wins (`height` is the
 * depth / length into the room); otherwise the floor is taken to be {@link DEFAULT_FLOOR_DEPTH_M}
 * deep and as wide as the outline's proportions suggest.
 */
export const estimateFloorSize = (
  quad: Quad,
  measured: { width: number; height: number } | null,
): { width: number; height: number } => {
  if (measured !== null && measured.width > 0 && measured.height > 0) {
    return measured;
  }
  const [p0, p1, p2, p3] = quad;
  const across = (distance(p0, p1) + distance(p3, p2)) / 2;
  const deep = (distance(p0, p3) + distance(p1, p2)) / 2;
  const height = DEFAULT_FLOOR_DEPTH_M;
  return { width: deep > 0 ? (height * across) / deep : height, height };
};
