"""Wall splitting and outline fitting on synthetic photos with known walls.

The segmentation model is not loaded: each test hands `segment_walls` a
painted photo together with the wall mask the model would have found in it.

Run from services/ai-3d-worker:  .venv\\Scripts\\python -m unittest
"""

import base64
import unittest

import cv2
import numpy as np

from wall_segmentation import (
    ADE20K_WALL_CLASS,
    COVERAGE_FULL,
    MAX_WALLS,
    OUTPUT_LONG_SIDE_PX,
    SHADING_UNCHANGED,
    WallSegmentationError,
    _clean_mask,
    _shrink_mask,
    refine_wall_mask,
    segment_walls,
)

WIDTH, HEIGHT = 480, 360
SHAPE = (HEIGHT, WIDTH)
# Brightness of the floor, ceiling and furniture, and of a wall.
BACKGROUND = 40
WALL = 160
# How far a fitted outline corner may lie from the true one.
CORNER_TOLERANCE_PX = 1.0
# Cleaning the mask rounds its sharp corners, and a room corner is found to
# within a pixel, so labels are only compared further than this from where
# the expected label changes.
LABEL_BORDER_PX = 3


def quad(corners, shape=SHAPE):
    """The pixels whose centre lies inside the four-cornered area `corners`:
    top-left, top-right, bottom-right, bottom-left, in pixels."""
    corners = np.asarray(corners, dtype=float)
    y, x = np.mgrid[: shape[0], : shape[1]] + 0.5
    inside = np.ones(shape, dtype=bool)
    for (x0, y0), (x1, y1) in zip(corners, np.roll(corners, -1, axis=0)):
        inside &= (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0) >= 0
    return inside


def rectangle(x0, y0, x1, y1, shape=SHAPE):
    return quad([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], shape)


def photo(*areas, shape=SHAPE):
    """A grey photo: BACKGROUND with each (mask, brightness) painted over it,
    in the order given."""
    gray = np.full(shape, BACKGROUND, dtype=np.uint8)
    for mask, brightness in areas:
        gray[mask] = brightness
    return np.dstack([gray, gray, gray])


def maps(result):
    """The result's label, shading and coverage maps as (height, width) arrays."""
    shape = (result.height, result.width)
    labels = np.frombuffer(result.labels, dtype=np.uint8).reshape(shape)
    shading = np.frombuffer(result.shading, dtype=np.uint8).reshape(shape)
    coverage = np.frombuffer(result.coverage, dtype=np.uint8).reshape(shape)
    return labels, shading, coverage


class WallSegmentationTest(unittest.TestCase):
    def assert_outline(
        self, wall, corners, shape=SHAPE, tolerance=CORNER_TOLERANCE_PX
    ):
        """`wall`'s outline has the `corners` given in pixels of `shape`."""
        self.assertEqual(len(wall.corners), 4)
        found = np.array([(c.x, c.y) for c in wall.corners]) * (shape[1], shape[0])
        self.assertTrue(
            np.abs(found - np.asarray(corners, dtype=float)).max() <= tolerance,
            found.round(1).tolist(),
        )

    def assert_labels(self, result, *wall_masks):
        """Wall k's pixels are labelled k, the first mask being wall 1, and
        the rest of the photo 0."""
        labels, _, _ = maps(result)
        expected = np.zeros(labels.shape, dtype=np.uint8)
        for wall_id, mask in enumerate(wall_masks, start=1):
            expected[mask] = wall_id
        near = np.ones((2 * LABEL_BORDER_PX + 1,) * 2, dtype=np.uint8)
        settled = cv2.dilate(expected, near) == cv2.erode(expected, near)
        wrong = (labels != expected) & settled
        self.assertFalse(wrong.any(), f"{wrong.sum()} pixels mislabelled")
        for wall in result.walls:
            self.assertEqual(wall.area_fraction, (labels == wall.id).mean())
            self.assertAlmostEqual(
                wall.area_fraction, wall_masks[wall.id - 1].mean(), delta=0.002
            )

    def test_trapezoid_wall(self):
        # One wall seen at an angle: its top and bottom edges slope.
        corners = [(60, 50), (420, 90), (420, 270), (60, 320)]
        wall = quad(corners)
        result = segment_walls(photo((wall, WALL)), wall)
        self.assertEqual((result.width, result.height), (WIDTH, HEIGHT))
        self.assertEqual([w.id for w in result.walls], [1])
        self.assert_outline(result.walls[0], corners)
        self.assert_labels(result, wall)

    def test_two_walls_meeting_at_a_corner(self):
        # Both walls run out of the photo sideways, so their outer sides are
        # the photo's edges.
        left_corners = [(0, 30), (200, 70), (200, 290), (0, 330)]
        right_corners = [(200, 70), (WIDTH, 40), (WIDTH, 320), (200, 290)]
        left, right = quad(left_corners), quad(right_corners)
        # The walls catch the light differently; that step is the room corner.
        result = segment_walls(photo((left, 130), (right, 180)), left | right)
        self.assertEqual([w.id for w in result.walls], [1, 2])
        self.assert_outline(result.walls[0], left_corners)
        self.assert_outline(result.walls[1], right_corners)
        self.assert_labels(result, left, right)

    def test_three_walls_with_leaning_corners(self):
        # A phone tilted up or down makes the room's corners lean.
        left_corners = [(0, 20), (146, 80), (134, 280), (0, 340)]
        back_corners = [(146, 80), (334, 80), (346, 280), (134, 280)]
        right_corners = [(334, 80), (WIDTH, 20), (WIDTH, 340), (346, 280)]
        left, back, right = (
            quad(corners) for corners in (left_corners, back_corners, right_corners)
        )
        result = segment_walls(
            photo((left, 120), (back, 170), (right, 140)), left | back | right
        )
        self.assertEqual([w.id for w in result.walls], [1, 2, 3])
        self.assert_outline(result.walls[0], left_corners)
        self.assert_outline(result.walls[1], back_corners)
        self.assert_outline(result.walls[2], right_corners)
        self.assert_labels(result, left, back, right)

    def test_furniture_does_not_move_the_outline(self):
        corners = [(60, 50), (420, 90), (420, 270), (60, 320)]
        # The sofa hides most of the wall's bottom edge, so its back is the
        # longest straight line down there.
        sofa = rectangle(110, 230, 350, 340)
        cabinet = rectangle(330, 40, 390, 180)
        window = rectangle(180, 110, 260, 190)
        wall = quad(corners) & ~(sofa | cabinet | window)
        result = segment_walls(photo((wall, WALL), (window, 230)), wall)
        self.assertEqual(len(result.walls), 1)
        # The outline is that of the whole wall; the labels leave the
        # furniture and the window uncovered.
        self.assert_outline(result.walls[0], corners)
        self.assert_labels(result, wall)
        labels, _, _ = maps(result)
        for uncovered in (sofa, cabinet, window):
            self.assertLess(labels[uncovered].mean(), 0.02)

    def test_speckled_mask_is_cleaned(self):
        # The model's mask is never this tidy: it has pinholes in the wall
        # and stray wall pixels elsewhere.
        corners = [(60, 50), (420, 90), (420, 270), (60, 320)]
        wall = quad(corners)
        rng = np.random.default_rng(1)
        speckled = wall ^ (rng.random(SHAPE) < 0.002)
        self.assertGreater((speckled & ~wall).sum(), 50)
        self.assertGreater((wall & ~speckled).sum(), 50)
        result = segment_walls(photo((wall, WALL)), speckled)
        self.assertEqual(len(result.walls), 1)
        self.assert_outline(result.walls[0], corners)
        self.assert_labels(result, wall)

    def test_thin_wall_above_furniture_is_kept(self):
        # A bed or curtains can leave only a few pixels of wall above them.
        # Opening with the close radius would erase that strip.
        corners = [(30, 40), (450, 40), (450, 320), (30, 320)]
        furniture = rectangle(80, 43, 400, 320)
        wall = quad(corners) & ~furniture
        strip = rectangle(80, 40, 400, 43)
        self.assertEqual(int(strip.sum()), 3 * 320)
        result = segment_walls(photo((wall, WALL), (furniture, 90)), wall)
        self.assertEqual(len(result.walls), 1)
        labels, _, _ = maps(result)
        self.assertTrue((labels[strip] > 0).all())
        self.assertLess(labels[furniture].mean(), 0.02)
        self.assert_labels(result, wall)

    def test_door_and_picture_are_not_room_corners(self):
        # Both have long upright sides, but a door's are at the edge of the
        # wall area and a picture's are much shorter than the wall.
        corners = [(30, 40), (450, 40), (450, 320), (30, 320)]
        door = rectangle(90, 120, 170, 320)
        picture = rectangle(260, 110, 360, 210)
        wall = quad(corners) & ~door
        result = segment_walls(photo((wall, WALL), (picture, 90)), wall)
        self.assertEqual(len(result.walls), 1)
        self.assert_outline(result.walls[0], corners)
        self.assert_labels(result, wall)

    def test_corner_outside_the_photo(self):
        # The wall's top-left corner is above the photo, so only the right
        # half of its top edge can be seen.
        corners = [(40, -60), (440, 60), (440, 300), (40, 330)]
        wall = quad(corners)
        result = segment_walls(photo((wall, WALL)), wall)
        self.assertEqual(len(result.walls), 1)
        self.assert_outline(result.walls[0], corners)
        self.assertLess(result.walls[0].corners[0].y, 0)

    def test_wall_filling_the_photo(self):
        wall = np.ones(SHAPE, dtype=bool)
        result = segment_walls(photo((wall, WALL)), wall)
        self.assertEqual(len(result.walls), 1)
        self.assert_outline(
            result.walls[0],
            [(0, 0), (WIDTH, 0), (WIDTH, HEIGHT), (0, HEIGHT)],
            tolerance=1e-6,
        )
        self.assertEqual(result.walls[0].area_fraction, 1.0)

    def test_walls_apart_are_separate(self):
        # A wardrobe hides the middle of the wall from top to bottom.
        left_corners = [(20, 40), (180, 40), (180, 320), (20, 320)]
        right_corners = [(300, 60), (460, 60), (460, 300), (300, 300)]
        left, right = quad(left_corners), quad(right_corners)
        # Far too small to hang wallpaper on.
        sliver = rectangle(215, 150, 265, 200)
        result = segment_walls(
            photo((left | right | sliver, WALL)), left | right | sliver
        )
        self.assertEqual([w.id for w in result.walls], [1, 2])
        self.assert_outline(result.walls[0], left_corners)
        self.assert_outline(result.walls[1], right_corners)
        self.assert_labels(result, left, right)

    def test_largest_walls_are_kept_left_to_right(self):
        # One wall area more than is kept; the second from the left is the
        # smallest.
        spans = [(10, 80), (110, 160), (190, 270), (300, 360), (385, 475)]
        areas = [rectangle(x0, 30, x1, 330) for x0, x1 in spans]
        everything = np.logical_or.reduce(areas)
        result = segment_walls(photo((everything, WALL)), everything)
        self.assertEqual(len(spans), MAX_WALLS + 1)
        self.assertEqual([w.id for w in result.walls], list(range(1, MAX_WALLS + 1)))
        kept = [areas[0], *areas[2:]]
        self.assert_labels(result, *kept)
        for wall, (x0, x1) in zip(result.walls, [spans[0], *spans[2:]]):
            self.assert_outline(wall, [(x0, 30), (x1, 30), (x1, 330), (x0, 330)])

    def test_shading_follows_the_photo(self):
        wall = rectangle(40, 30, 440, 330)
        lamp_light = rectangle(40, 30, 440, 90)
        shadow = rectangle(40, 270, 440, 330)
        result = segment_walls(
            photo((wall, WALL), (lamp_light, 200), (shadow, 80)), wall
        )
        self.assertEqual(len(result.walls), 1)
        _, shading, _ = maps(result)
        # Most of the wall is WALL bright, so that is "unchanged".
        self.assertEqual(shading[180, 240], SHADING_UNCHANGED)
        self.assertEqual(shading[60, 240], round(SHADING_UNCHANGED * 200 / WALL))
        self.assertEqual(shading[300, 240], round(SHADING_UNCHANGED * 80 / WALL))
        # The dark surroundings do not darken the wall's rim ...
        self.assertEqual(shading[180, 41], SHADING_UNCHANGED)
        # ... and away from the wall there is nothing to shade.
        self.assertEqual(shading[180, 10], SHADING_UNCHANGED)

    def test_coverage_is_opaque_inside_and_clear_off_the_wall(self):
        wall = rectangle(40, 30, 440, 330)
        result = segment_walls(photo((wall, WALL)), wall)
        labels, _, coverage = maps(result)
        self.assertEqual(coverage[180, 240], COVERAGE_FULL)
        self.assertEqual(coverage[180, 10], 0)
        self.assertTrue((coverage[labels > 0] > 0).all())
        # The snapped rim is a 1 px ramp: neither fully covered nor empty.
        rim = coverage[180, 40]
        self.assertGreater(rim, 0)
        self.assertLess(rim, COVERAGE_FULL)

    def test_large_photo_is_shrunk(self):
        shape = (1440, 1920)
        corners = [(240, 200), (1680, 360), (1680, 1080), (240, 1280)]
        wall = quad(corners, shape)
        result = segment_walls(photo((wall, WALL), shape=shape), wall)
        self.assertEqual((result.width, result.height), (OUTPUT_LONG_SIDE_PX, 768))
        self.assertEqual(len(result.labels), result.width * result.height)
        self.assertEqual(len(result.shading), result.width * result.height)
        self.assertEqual(len(result.coverage), result.width * result.height)
        # Corners are fractions of the photo, so they do not depend on its size.
        scale = OUTPUT_LONG_SIDE_PX / 1920
        self.assert_outline(
            result.walls[0],
            np.array(corners) * scale,
            shape=(result.height, result.width),
        )

    def test_to_dict_matches_shared_type(self):
        wall = quad([(60, 50), (420, 90), (420, 270), (60, 320)])
        result = segment_walls(photo((wall, WALL)), wall)
        data = result.to_dict()
        self.assertEqual(
            set(data),
            {"width", "height", "labels_b64", "shading_b64", "coverage_b64", "walls"},
        )
        self.assertEqual(set(data["walls"][0]), {"id", "corners", "area_fraction"})
        self.assertEqual(len(data["walls"][0]["corners"]), 4)
        self.assertEqual(set(data["walls"][0]["corners"][0]), {"x", "y"})
        self.assertEqual(base64.b64decode(data["labels_b64"]), result.labels)
        self.assertEqual(base64.b64decode(data["shading_b64"]), result.shading)
        self.assertEqual(base64.b64decode(data["coverage_b64"]), result.coverage)
        self.assertEqual(len(result.labels), data["width"] * data["height"])
        self.assertEqual(len(result.coverage), data["width"] * data["height"])

    def test_no_wall(self):
        with self.assertRaises(WallSegmentationError):
            segment_walls(photo(), np.zeros(SHAPE, dtype=bool))

    def test_small_patch_is_not_a_wall(self):
        patch = rectangle(200, 150, 260, 210)
        with self.assertRaises(WallSegmentationError):
            segment_walls(photo((patch, WALL)), patch)

    def test_mask_must_match_the_photo(self):
        # A mistake in the calling code, not a photo the user can retake.
        with self.assertRaises(ValueError) as caught:
            segment_walls(photo(), np.zeros((HEIGHT, WIDTH + 1), dtype=bool))
        self.assertNotIsInstance(caught.exception, WallSegmentationError)


# ADE20K ids used by the refine tests. Geometry tests never load the model.
FLOOR_CLASS = 3
RADIATOR_CLASS = 146
UNLABELLED = 1
BEIGE = (214, 196, 164)
BEIGE_SHADOW = (142, 128, 106)
WOOD = (112, 72, 38)
WOOD_GRAIN = (78, 48, 24)


def colour_photo(shape=SHAPE):
    return np.zeros((*shape, 3), dtype=np.uint8)


class WallMaskRefineTest(unittest.TestCase):
    def test_painted_wall_beside_wood_is_covered_up_to_the_strip(self):
        # The hard wall class stops short of the wooden panelling, leaving a
        # beige strip. ADE20K has no panelling class, so the strip is unlabelled.
        wall = rectangle(40, 30, 400, 330)
        missed = rectangle(392, 30, 400, 330)
        wood = rectangle(400, 30, 428, 330)
        rgb = colour_photo()
        rgb[wall] = BEIGE
        rgb[wood] = WOOD
        rgb[rectangle(400, 30, 428, 330) & (np.arange(WIDTH) % 4 == 0)[None, :]] = (
            WOOD_GRAIN
        )
        classes = np.full(SHAPE, UNLABELLED, dtype=np.int32)
        classes[wall & ~missed] = ADE20K_WALL_CLASS
        refined = refine_wall_mask(rgb, classes)
        self.assertTrue(refined[wall & ~missed].all())
        self.assertTrue(refined[missed].mean() > 0.95)
        self.assertFalse(refined[wood].any())
        # The last painted column is covered; the wood starts on the next one.
        self.assertTrue(refined[180, 399])
        self.assertFalse(refined[180, 400])

        result = segment_walls(rgb, refined)
        labels, _, coverage = maps(result)
        self.assertTrue((labels[wall] > 0).mean() > 0.98)
        self.assertLess(labels[wood].mean(), 0.02)
        self.assertEqual(coverage[180, 200], COVERAGE_FULL)
        self.assertEqual(coverage[180, 414], 0)

    def test_shadowed_wall_is_reclaimed(self):
        wall = rectangle(40, 30, 440, 330)
        shadow = rectangle(40, 250, 440, 330)
        missed = rectangle(40, 250, 440, 330)
        rgb = colour_photo()
        rgb[wall] = BEIGE
        rgb[shadow] = BEIGE_SHADOW
        classes = np.full(SHAPE, UNLABELLED, dtype=np.int32)
        classes[wall & ~missed] = ADE20K_WALL_CLASS
        refined = refine_wall_mask(rgb, classes)
        self.assertTrue(refined[shadow].mean() > 0.95)

    def test_occluder_classes_stay_clear(self):
        wall = rectangle(40, 30, 440, 330)
        radiator = rectangle(80, 250, 200, 330)
        floor = rectangle(0, 330, WIDTH, HEIGHT)
        rgb = colour_photo()
        rgb[wall] = BEIGE
        rgb[radiator] = BEIGE
        rgb[floor] = (90, 70, 50)
        classes = np.full(SHAPE, UNLABELLED, dtype=np.int32)
        classes[wall] = ADE20K_WALL_CLASS
        classes[radiator] = RADIATOR_CLASS
        classes[floor] = FLOOR_CLASS
        refined = refine_wall_mask(rgb, classes)
        self.assertFalse(refined[radiator].any())
        self.assertFalse(refined[floor].any())
        self.assertTrue(refined[wall & ~radiator].mean() > 0.98)

    def test_thin_wall_rim_survives_shrink_and_clean(self):
        # INTER_AREA then > 127, and morph open, used to eat a rim only a
        # pixel or two wide once the map was shrunk.
        shape = (1536, 2048)
        wall = np.zeros(shape, dtype=bool)
        wall[200:1300, 300:1700] = True
        # A one-pixel lip on the right: after a 2x shrink it is half covered.
        wall[200:1300, 1700] = True
        shrunk = _shrink_mask(wall)
        cleaned = _clean_mask(shrunk)
        self.assertEqual(shrunk.shape, (768, 1024))
        # The lip lands on the last wall column of the shrunk map.
        self.assertTrue(cleaned[100:650, 849].any())
        self.assertGreater(cleaned.mean(), 0.98 * shrunk.mean())

    def test_refine_mask_must_match_the_photo(self):
        with self.assertRaises(ValueError):
            refine_wall_mask(colour_photo(), np.zeros((HEIGHT, WIDTH + 1), dtype=np.int32))


if __name__ == "__main__":
    unittest.main()
