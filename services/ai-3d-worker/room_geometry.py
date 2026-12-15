"""Room sizes from a metric point cloud: plane fitting and plain maths, no AI.

Input is an (N, 3) array of points in metres, such as the MapAnything output.
Output is each wall's width and height, the ceiling height, and the floor's
size and area. All areas are raw: no waste margin is added here, because the
app adds it once when it quotes and bills.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from math import cos, radians, sin

import numpy as np
from scipy import ndimage

# MapAnything uses the OpenCV camera convention (+y points down), so with the
# phone held upright "up" in the first camera's frame is roughly -y.
DEFAULT_UP_HINT = (0.0, -1.0, 0.0)

VOXEL_SIZE_M = 0.02
MAX_POINTS = 150_000
MIN_INPUT_POINTS = 1_000

PLANE_THRESHOLD_M = 0.04
MAX_PLANES = 20
RANSAC_HYPOTHESES = 2_000
RANSAC_SCORING_POINTS = 5_000
RANSAC_BATCH = 250
MIN_PLANE_POINTS = 200
MIN_PLANE_FRACTION = 0.01
CLEAR_BAND = 2.0
PATCH_CELL_M = 0.15

UP_HINT_COS = cos(radians(30))
HORIZONTAL_COS = cos(radians(15))
VERTICAL_SIN = sin(radians(15))
# Horizontal planes smaller than this share of the largest one are clutter.
MIN_FLOOR_SUPPORT = 0.1
MIN_CEILING_HEIGHT_M = 1.8

MIN_WALL_HEIGHT_FRACTION = 0.5
MIN_WALL_LENGTH_M = 0.3
MERGE_COS = cos(radians(5))
MERGE_OFFSET_M = 0.1
PARALLEL_COS = cos(radians(20))
OCCLUDER_OVERLAP_FRACTION = 0.3


class RoomGeometryError(ValueError):
    """The point cloud does not show enough of the room to measure it."""


@dataclass(frozen=True)
class WallSize:
    width_m: float
    height_m: float
    area_sqm: float


@dataclass(frozen=True)
class FloorSize:
    width_m: float
    length_m: float
    area_sqm: float


@dataclass(frozen=True)
class RoomMeasurement:
    """Same shape as `RoomMeasurement` in packages/shared-types."""

    walls: list[WallSize]
    # Sum of all wall areas; the number wallpaper quantities are based on.
    wall_area_sqm: float
    floor: FloorSize
    ceiling_height_m: float

    def to_dict(self) -> dict:
        return asdict(self)


@dataclass
class _Plane:
    normal: np.ndarray
    offset: float
    points: np.ndarray


@dataclass
class _WallLine:
    """A wall seen from above: the line `normal @ x == offset` on the floor."""

    normal: np.ndarray  # unit 2D vector pointing into the room
    offset: float
    points: np.ndarray  # (M, 2) floor coordinates of the wall's points
    heights: np.ndarray  # (M,) height of each point along "up"

    @property
    def tangent(self) -> np.ndarray:
        # Walking along the tangent keeps the room on the left, so walls
        # sorted counter-clockwise are walked start to end.
        return np.array([self.normal[1], -self.normal[0]])

    def extent(self, tangent: np.ndarray | None = None) -> tuple[float, float]:
        along = self.points @ (self.tangent if tangent is None else tangent)
        return float(np.percentile(along, 1)), float(np.percentile(along, 99))

    @property
    def length(self) -> float:
        start, end = self.extent()
        return end - start

    def point_at(self, along: float) -> np.ndarray:
        return self.offset * self.normal + along * self.tangent


def measure_room(
    points: np.ndarray,
    up_hint: tuple[float, float, float] | np.ndarray = DEFAULT_UP_HINT,
    seed: int = 0,
) -> RoomMeasurement:
    """Measure walls, ceiling height and floor from a metric point cloud.

    `up_hint` only needs to be roughly right (within 30 degrees); the exact
    up direction is taken from the floor or ceiling plane.
    """
    rng = np.random.default_rng(seed)
    points = np.asarray(points, dtype=np.float64).reshape(-1, 3)
    points = points[np.isfinite(points).all(axis=1)]
    if len(points) < MIN_INPUT_POINTS:
        raise RoomGeometryError("Too few 3D points to measure the room.")
    points = _downsample(points, rng)

    planes = _detect_planes(points, rng)
    up = _find_up(planes, np.asarray(up_hint, dtype=np.float64))
    floor_h, ceiling_h = _floor_and_ceiling(planes, up, points)
    room_height = ceiling_h - floor_h

    basis = _floor_basis(up)
    centre = np.median(points @ basis.T, axis=0)
    walls = _wall_lines(planes, up, basis, centre)
    walls = _merge_duplicates(walls, centre)
    walls = [
        w
        for w in walls
        if np.percentile(w.heights, 98) - np.percentile(w.heights, 2)
        >= MIN_WALL_HEIGHT_FRACTION * room_height
        and w.length >= MIN_WALL_LENGTH_M
    ]
    walls = _drop_occluders(walls)
    if len(walls) < 3:
        raise RoomGeometryError(
            "Fewer than 3 walls were found; record more of the room."
        )

    widths, outline = _walk_walls(walls, centre)
    floor_area = _polygon_area(outline)
    if floor_area <= 0:
        raise RoomGeometryError("The walls found do not enclose a floor.")
    floor_width, floor_length = _min_area_rectangle(outline)

    wall_sizes = [WallSize(w, room_height, w * room_height) for w in widths]
    return RoomMeasurement(
        walls=wall_sizes,
        wall_area_sqm=sum(w.area_sqm for w in wall_sizes),
        floor=FloorSize(floor_width, floor_length, floor_area),
        ceiling_height_m=room_height,
    )


def _downsample(points: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    keys = np.floor(points / VOXEL_SIZE_M).astype(np.int64)
    _, first = np.unique(keys, axis=0, return_index=True)
    points = points[np.sort(first)]
    if len(points) > MAX_POINTS:
        points = points[rng.choice(len(points), MAX_POINTS, replace=False)]
    return points


def _fit_plane(points: np.ndarray) -> tuple[np.ndarray, float]:
    centroid = points.mean(axis=0)
    normal = np.linalg.svd(points - centroid, full_matrices=False)[2][-1]
    return normal, float(normal @ centroid)


def _ransac_plane(
    points: np.ndarray, rng: np.random.Generator
) -> tuple[np.ndarray, float, np.ndarray]:
    """Best plane by inlier count, refined by least squares on its inliers."""
    n = len(points)
    scoring = points[rng.choice(n, min(n, RANSAC_SCORING_POINTS), replace=False)]
    samples = points[rng.integers(0, n, size=(RANSAC_HYPOTHESES, 3))]
    normals = np.cross(samples[:, 1] - samples[:, 0], samples[:, 2] - samples[:, 0])
    lengths = np.linalg.norm(normals, axis=1)
    valid = lengths > 1e-9
    normals = normals[valid] / lengths[valid, None]
    offsets = np.einsum("ij,ij->i", normals, samples[valid, 0])

    best_count, best = -1, 0
    for start in range(0, len(normals), RANSAC_BATCH):
        stop = start + RANSAC_BATCH
        distances = np.abs(scoring @ normals[start:stop].T - offsets[start:stop])
        counts = (distances < PLANE_THRESHOLD_M).sum(axis=0)
        if counts.max() > best_count:
            best_count, best = int(counts.max()), start + int(counts.argmax())

    normal, offset = normals[best], offsets[best]
    for _ in range(2):
        inliers = np.abs(points @ normal - offset) < PLANE_THRESHOLD_M
        if inliers.sum() < 3:
            break
        normal, offset = _fit_plane(points[inliers])
    inliers = np.abs(points @ normal - offset) < PLANE_THRESHOLD_M
    return normal, offset, inliers


def _largest_patch(points: np.ndarray, normal: np.ndarray) -> np.ndarray:
    """Mask of the biggest connected piece of a plane's points, so stray
    points elsewhere on the same plane do not stretch its size."""
    u = np.cross(normal, np.eye(3)[np.argmin(np.abs(normal))])
    u /= np.linalg.norm(u)
    v = np.cross(normal, u)
    cells = np.floor(points @ np.stack([u, v]).T / PATCH_CELL_M).astype(np.int64)
    cells -= cells.min(axis=0)
    grid = np.zeros(cells.max(axis=0) + 1, dtype=bool)
    grid[cells[:, 0], cells[:, 1]] = True
    labels, _ = ndimage.label(grid, structure=np.ones((3, 3)))
    point_labels = labels[cells[:, 0], cells[:, 1]]
    return point_labels == np.bincount(point_labels).argmax()


def _detect_planes(points: np.ndarray, rng: np.random.Generator) -> list[_Plane]:
    min_points = max(MIN_PLANE_POINTS, int(MIN_PLANE_FRACTION * len(points)))
    planes: list[_Plane] = []
    remaining = points
    while len(planes) < MAX_PLANES and len(remaining) >= min_points:
        normal, offset, inliers = _ransac_plane(remaining, rng)
        if inliers.sum() < min_points:
            break
        plane_points = remaining[inliers]
        plane_points = plane_points[_largest_patch(plane_points, normal)]
        if len(plane_points) >= min_points:
            planes.append(_Plane(normal, offset, plane_points))
        # Clearing a wider band than the inlier threshold stops the noisy
        # fringe of a big plane from being found again as a ghost plane.
        distance = np.abs(remaining @ normal - offset)
        remaining = remaining[distance >= CLEAR_BAND * PLANE_THRESHOLD_M]
    return planes


def _find_up(planes: list[_Plane], up_hint: np.ndarray) -> np.ndarray:
    up_hint = up_hint / np.linalg.norm(up_hint)
    candidates = [p for p in planes if abs(p.normal @ up_hint) > UP_HINT_COS]
    if not candidates:
        raise RoomGeometryError("No floor or ceiling was found.")
    normal = max(candidates, key=lambda p: len(p.points)).normal
    return normal if normal @ up_hint > 0 else -normal


def _floor_and_ceiling(
    planes: list[_Plane], up: np.ndarray, points: np.ndarray
) -> tuple[float, float]:
    horizontal = [p for p in planes if abs(p.normal @ up) > HORIZONTAL_COS]
    largest = max(len(p.points) for p in horizontal)
    heights = [
        float(np.median(p.points @ up))
        for p in horizontal
        if len(p.points) >= MIN_FLOOR_SUPPORT * largest
    ]
    floor_h = min(heights)
    ceilings = [h for h in heights if h - floor_h >= MIN_CEILING_HEIGHT_M]
    if ceilings:
        return floor_h, max(ceilings)
    # Ceiling barely filmed: the tops of the walls still reach it.
    ceiling_h = float(np.percentile(points @ up, 99))
    if ceiling_h - floor_h < MIN_CEILING_HEIGHT_M:
        raise RoomGeometryError("Could not find both the floor and the ceiling.")
    return floor_h, ceiling_h


def _floor_basis(up: np.ndarray) -> np.ndarray:
    """Two unit vectors spanning the floor, as the rows of a (2, 3) array."""
    axis = np.eye(3)[np.argmin(np.abs(up))]
    e1 = np.cross(up, axis)
    e1 /= np.linalg.norm(e1)
    return np.stack([e1, np.cross(up, e1)])


def _line_from_points(
    points: np.ndarray, heights: np.ndarray, centre: np.ndarray
) -> _WallLine:
    centroid = points.mean(axis=0)
    normal = np.linalg.svd(points - centroid, full_matrices=False)[2][-1]
    offset = float(normal @ centroid)
    if normal @ centre < offset:
        normal, offset = -normal, -offset
    return _WallLine(normal, offset, points, heights)


def _wall_lines(
    planes: list[_Plane], up: np.ndarray, basis: np.ndarray, centre: np.ndarray
) -> list[_WallLine]:
    return [
        _line_from_points(p.points @ basis.T, p.points @ up, centre)
        for p in planes
        if abs(p.normal @ up) < VERTICAL_SIN
    ]


def _merge_duplicates(walls: list[_WallLine], centre: np.ndarray) -> list[_WallLine]:
    """Join planes that RANSAC split from one wall."""
    walls = list(walls)
    merged = True
    while merged:
        merged = False
        for i in range(len(walls)):
            for j in range(i + 1, len(walls)):
                a, b = walls[i], walls[j]
                if a.normal @ b.normal > MERGE_COS and (
                    abs(a.offset - b.offset) < MERGE_OFFSET_M
                ):
                    walls[i] = _line_from_points(
                        np.concatenate([a.points, b.points]),
                        np.concatenate([a.heights, b.heights]),
                        centre,
                    )
                    del walls[j]
                    merged = True
                    break
            if merged:
                break
    return walls


def _shadows(longer: _WallLine, shorter: _WallLine) -> bool:
    """True if `shorter` faces the same way and covers the same stretch as
    `longer`: furniture in front of a wall, or a room seen through a door."""
    if longer.normal @ shorter.normal < PARALLEL_COS:
        return False
    start, end = longer.extent()
    other_start, other_end = shorter.extent(longer.tangent)
    overlap = min(end, other_end) - max(start, other_start)
    return overlap > OCCLUDER_OVERLAP_FRACTION * (other_end - other_start)


def _drop_occluders(walls: list[_WallLine]) -> list[_WallLine]:
    kept: list[_WallLine] = []
    for wall in sorted(walls, key=lambda w: w.length, reverse=True):
        if not any(_shadows(other, wall) for other in kept):
            kept.append(wall)
    return kept


def _intersect(a: _WallLine, b: _WallLine) -> np.ndarray:
    return np.linalg.solve(np.stack([a.normal, b.normal]), [a.offset, b.offset])


def _walk_walls(
    walls: list[_WallLine], centre: np.ndarray
) -> tuple[list[float], np.ndarray]:
    """Walk the walls counter-clockwise and return their widths and the floor
    outline. Neighbouring walls meet at their corner; if two neighbours are
    parallel, the wall joining them was not filmed and is added between the
    ends of what was seen."""

    def angle(wall: _WallLine) -> float:
        middle = wall.point_at(sum(wall.extent()) / 2) - centre
        return float(np.arctan2(middle[1], middle[0]))

    walls = sorted(walls, key=angle)
    count = len(walls)
    junctions: list[list[np.ndarray]] = []
    for i, wall in enumerate(walls):
        following = walls[(i + 1) % count]
        if abs(wall.normal @ following.normal) < PARALLEL_COS:
            junctions.append([_intersect(wall, following)])
        else:
            junctions.append(
                [wall.point_at(wall.extent()[1]), following.point_at(following.extent()[0])]
            )

    widths: list[float] = []
    for i in range(count):
        start, end = junctions[i - 1][-1], junctions[i][0]
        widths.append(float(np.linalg.norm(end - start)))
        if len(junctions[i]) == 2:
            widths.append(float(np.linalg.norm(junctions[i][1] - junctions[i][0])))
    # Junction i - 1 ends where wall i starts; rotate so widths and outline
    # both begin with wall 0.
    outline = np.array([p for junction in junctions[-1:] + junctions[:-1] for p in junction])
    return widths, outline


def _polygon_area(outline: np.ndarray) -> float:
    x, y = outline[:, 0], outline[:, 1]
    return float(abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1))) / 2)


def _convex_hull(points: np.ndarray) -> np.ndarray:
    ordered = sorted(map(tuple, points))

    def half(sequence: list[tuple[float, float]]) -> list[tuple[float, float]]:
        hull: list[tuple[float, float]] = []
        for p in sequence:
            while len(hull) >= 2:
                (ax, ay), (bx, by) = hull[-2], hull[-1]
                if (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax) > 0:
                    break
                hull.pop()
            hull.append(p)
        return hull

    lower, upper = half(ordered), half(ordered[::-1])
    return np.array(lower[:-1] + upper[:-1])


def _min_area_rectangle(outline: np.ndarray) -> tuple[float, float]:
    """Width and length (shorter side first) of the smallest rectangle
    around the floor outline."""
    hull = _convex_hull(outline)
    best: tuple[float, float, float] | None = None
    for edge in np.roll(hull, -1, axis=0) - hull:
        u = edge / np.linalg.norm(edge)
        v = np.array([-u[1], u[0]])
        a, b = np.ptp(hull @ u), np.ptp(hull @ v)
        if best is None or a * b < best[0]:
            best = (a * b, min(a, b), max(a, b))
    assert best is not None
    return float(best[1]), float(best[2])
