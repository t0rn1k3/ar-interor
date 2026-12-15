"""Room geometry on synthetic rooms with known sizes.

Run from services/ai-3d-worker:  .venv\\Scripts\\python -m unittest
"""

import unittest

import numpy as np

from room_geometry import RoomGeometryError, measure_room

DENSITY_PER_SQM = 400
NOISE_M = 0.01
HEIGHT = 2.6


def rectangle(rng, origin, u, v, noise):
    """Noisy points on the rectangle origin + a*u + b*v, a and b in [0, 1]."""
    origin, u, v = (np.asarray(x, dtype=float) for x in (origin, u, v))
    area = np.linalg.norm(np.cross(u, v))
    count = max(1, int(area * DENSITY_PER_SQM))
    a, b = rng.random((2, count, 1))
    return origin + a * u + b * v + rng.normal(0, noise, (count, 3))


def box(rng, x0, y0, z0, x1, y1, z1, faces="fbwesn", noise=NOISE_M):
    """Faces of an axis-aligned box in a z-up frame: f(loor), b (top), and
    the w(est) e(ast) s(outh) n(orth) sides."""
    dx, dy, dz = x1 - x0, y1 - y0, z1 - z0
    parts = {
        "f": ((x0, y0, z0), (dx, 0, 0), (0, dy, 0)),
        "b": ((x0, y0, z1), (dx, 0, 0), (0, dy, 0)),
        "w": ((x0, y0, z0), (0, dy, 0), (0, 0, dz)),
        "e": ((x1, y0, z0), (0, dy, 0), (0, 0, dz)),
        "s": ((x0, y0, z0), (dx, 0, 0), (0, 0, dz)),
        "n": ((x0, y1, z0), (dx, 0, 0), (0, 0, dz)),
    }
    return np.concatenate([rectangle(rng, *parts[f], noise) for f in faces])


def to_camera_frame(points_z_up, yaw_deg=27.0, tilt_deg=8.0):
    """Place a z-up room in a y-down camera frame (like MapAnything's), with
    the camera yawed and tilted so "up" is not exactly -y."""
    yaw, tilt = np.radians(yaw_deg), np.radians(tilt_deg)
    yaw_m = np.array(
        [[np.cos(yaw), -np.sin(yaw), 0], [np.sin(yaw), np.cos(yaw), 0], [0, 0, 1]]
    )
    tilt_m = np.array(
        [[1, 0, 0], [0, np.cos(tilt), -np.sin(tilt)], [0, np.sin(tilt), np.cos(tilt)]]
    )
    z_up_to_y_down = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]])
    rotation = tilt_m @ z_up_to_y_down @ yaw_m
    return points_z_up @ rotation.T + np.array([-1.7, 0.4, 2.2])


class BoxRoomTest(unittest.TestCase):
    def assert_room(self, result, wall_widths, floor_area, floor_sides):
        self.assertEqual(len(result.walls), len(wall_widths))
        self.assertTrue(
            np.allclose(sorted(w.width_m for w in result.walls), sorted(wall_widths), atol=0.05),
            [round(w.width_m, 3) for w in result.walls],
        )
        self.assertAlmostEqual(result.ceiling_height_m, HEIGHT, delta=0.03)
        for wall in result.walls:
            self.assertEqual(wall.height_m, result.ceiling_height_m)
        expected_wall_area = sum(wall_widths) * HEIGHT
        self.assertAlmostEqual(
            result.wall_area_sqm, expected_wall_area, delta=0.02 * expected_wall_area
        )
        self.assertAlmostEqual(result.floor.area_sqm, floor_area, delta=0.02 * floor_area)
        self.assertAlmostEqual(result.floor.width_m, floor_sides[0], delta=0.05)
        self.assertAlmostEqual(result.floor.length_m, floor_sides[1], delta=0.05)

    def test_empty_box_room(self):
        rng = np.random.default_rng(1)
        room = box(rng, 0, 0, 0, 4.0, 3.0, HEIGHT)
        result = measure_room(to_camera_frame(room))
        self.assert_room(result, [4.0, 3.0, 4.0, 3.0], 12.0, (3.0, 4.0))

    def furnished_room(self, seed, noise):
        rng = np.random.default_rng(seed)
        return np.concatenate(
            [
                box(rng, 0, 0, 0, 4.0, 3.0, HEIGHT, noise=noise),
                # Wardrobe against the north wall: tall enough to pass the
                # height check, so it must be rejected as an occluder.
                box(rng, 0.5, 2.4, 0, 1.7, 3.0, 2.0, faces="bwes", noise=noise),
                # Low cabinet against the east wall and a table top.
                box(rng, 3.5, 0.8, 0, 4.0, 2.0, 0.9, faces="bwsn", noise=noise),
                box(rng, 1.4, 0.8, 0.72, 2.6, 1.6, 0.75, faces="bf", noise=noise),
            ]
        )

    def test_furniture_is_not_a_wall(self):
        result = measure_room(to_camera_frame(self.furnished_room(2, NOISE_M)))
        self.assert_room(result, [4.0, 3.0, 4.0, 3.0], 12.0, (3.0, 4.0))

    def test_noisy_furnished_room(self):
        # Noise close to the plane threshold leaves a fringe around each
        # plane that must not turn into extra walls.
        result = measure_room(to_camera_frame(self.furnished_room(8, 0.035)))
        self.assert_room(result, [4.0, 3.0, 4.0, 3.0], 12.0, (3.0, 4.0))

    def test_unfilmed_wall_is_inferred(self):
        rng = np.random.default_rng(3)
        room = box(rng, 0, 0, 0, 4.5, 3.2, HEIGHT, faces="fbwes")
        result = measure_room(to_camera_frame(room, yaw_deg=-60))
        self.assert_room(result, [4.5, 3.2, 4.5, 3.2], 14.4, (3.2, 4.5))

    def test_l_shaped_room(self):
        # 5 x 4 m with a 2 x 2 m corner cut out: six walls, 16 m2 of floor.
        rng = np.random.default_rng(4)
        floor_and_ceiling = [
            box(rng, 0, 0, 0, 5.0, 2.0, HEIGHT, faces="fb"),
            box(rng, 0, 2.0, 0, 3.0, 4.0, HEIGHT, faces="fb"),
        ]
        walls = [
            box(rng, 0, 0, 0, 5.0, 0, HEIGHT, faces="s"),
            box(rng, 5.0, 0, 0, 5.0, 2.0, HEIGHT, faces="e"),
            box(rng, 3.0, 2.0, 0, 5.0, 2.0, HEIGHT, faces="s"),
            box(rng, 3.0, 2.0, 0, 3.0, 4.0, HEIGHT, faces="e"),
            box(rng, 0, 4.0, 0, 3.0, 4.0, HEIGHT, faces="s"),
            box(rng, 0, 0, 0, 0, 4.0, HEIGHT, faces="w"),
        ]
        room = np.concatenate(floor_and_ceiling + walls)
        result = measure_room(to_camera_frame(room))
        self.assert_room(result, [5.0, 2.0, 2.0, 2.0, 3.0, 4.0], 16.0, (4.0, 5.0))

    def test_areas_are_raw_without_waste_margin(self):
        rng = np.random.default_rng(5)
        result = measure_room(to_camera_frame(box(rng, 0, 0, 0, 3.0, 3.0, HEIGHT)))
        for wall in result.walls:
            self.assertAlmostEqual(wall.area_sqm, wall.width_m * wall.height_m)
        self.assertAlmostEqual(
            result.wall_area_sqm, sum(w.area_sqm for w in result.walls)
        )
        self.assertAlmostEqual(result.floor.area_sqm, 9.0, delta=0.2)

    def test_to_dict_matches_shared_type(self):
        rng = np.random.default_rng(6)
        result = measure_room(to_camera_frame(box(rng, 0, 0, 0, 4.0, 3.0, HEIGHT)))
        data = result.to_dict()
        self.assertEqual(
            set(data), {"walls", "wall_area_sqm", "floor", "ceiling_height_m"}
        )
        self.assertEqual(set(data["walls"][0]), {"width_m", "height_m", "area_sqm"})
        self.assertEqual(set(data["floor"]), {"width_m", "length_m", "area_sqm"})

    def test_too_few_points(self):
        with self.assertRaises(RoomGeometryError):
            measure_room(np.zeros((10, 3)))

    def test_floor_only_is_rejected(self):
        rng = np.random.default_rng(7)
        floor = box(rng, 0, 0, 0, 4.0, 3.0, HEIGHT, faces="f")
        with self.assertRaises(RoomGeometryError):
            measure_room(to_camera_frame(floor))


if __name__ == "__main__":
    unittest.main()
