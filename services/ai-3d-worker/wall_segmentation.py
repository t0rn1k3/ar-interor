"""Wall pixels, wall outlines and shading from one photo of a room.

A segmentation model marks the wall pixels. The mask is then refined from
the photo: occluders stay clear, missed wall-coloured pixels are reclaimed,
and the rim snaps to wood and other edges. Everything after that is plain
image geometry, no AI: the wall area is cut at the room's corners, a
four-corner outline is fitted to each wall, and the light and shadow the photo
shows on each wall is kept as a shading map.

The three maps are returned as raw bytes, one byte per pixel, rows from top to
bottom, so the app can load them straight into GPU textures.
"""

from __future__ import annotations

import base64
import os
import threading
from dataclasses import asdict, dataclass
from math import radians, tan
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageOps

# OneFormer Swin-L on ADE20K. The processor resizes the photo itself: shortest
# edge 640, longest edge 2560. Override with WALL_SEG_MODEL; SegFormer ids no
# longer load.
MODEL_NAME = os.environ.get(
    "WALL_SEG_MODEL", "shi-labs/oneformer_ade20k_swin_large"
)
# "wall" is class 0 of ADE20K; used when the model does not name its classes.
ADE20K_WALL_CLASS = 0
# ADE20K has no trim or panelling class. These ids keep wallpaper off the
# surfaces and objects that sit on or in front of a wall.
ADE20K_OCCLUDER_CLASSES = frozenset(
    {
        3,  # floor
        5,  # ceiling
        7,  # bed
        8,  # window
        10,  # cabinet
        12,  # person
        14,  # door
        15,  # table
        17,  # plant
        18,  # curtain
        19,  # chair
        22,  # painting, picture
        23,  # sofa
        24,  # shelf
        27,  # mirror
        28,  # rug
        30,  # armchair
        31,  # seat
        33,  # desk
        35,  # wardrobe
        36,  # lamp
        37,  # tub
        39,  # cushion
        41,  # box
        44,  # chest of drawers
        45,  # counter
        47,  # sink
        49,  # fireplace
        50,  # refrigerator
        53,  # stairs
        57,  # pillow
        58,  # screen door
        59,  # stairway
        62,  # bookcase
        63,  # blind
        64,  # coffee table
        65,  # toilet
        69,  # bench
        70,  # countertop
        71,  # stove
        73,  # kitchen island
        74,  # computer
        75,  # swivel chair
        81,  # towel
        82,  # light
        85,  # chandelier
        89,  # tv
        92,  # clothes
        97,  # ottoman
        99,  # buffet
        100,  # poster
        110,  # stool
        117,  # cradle
        118,  # oven
        124,  # microwave
        129,  # dishwasher
        130,  # screen
        131,  # blanket
        133,  # hood
        134,  # sconce
        135,  # vase
        139,  # fan
        141,  # crt screen
        143,  # monitor
        144,  # bulletin board
        145,  # shower
        146,  # radiator
        148,  # clock
    }
)
OCCLUDER_NAMES = frozenset(
    {
        "floor",
        "ceiling",
        "window",
        "door",
        "curtain",
        "blind",
        "radiator",
        "cabinet",
        "painting",
        "picture",
        "chair",
        "armchair",
        "sofa",
        "bed",
        "table",
        "desk",
        "shelf",
        "wardrobe",
        "plant",
        "person",
        "mirror",
        "rug",
        "lamp",
        "sconce",
        "poster",
        "screen",
        "television",
        "tv",
        "fireplace",
        "stairs",
        "stairway",
        "cushion",
        "pillow",
        "bookcase",
        "chest of drawers",
        "counter",
        "countertop",
        "seat",
        "swivel chair",
        "ottoman",
        "stool",
        "chandelier",
        "light",
        "clock",
        "vase",
        "box",
        "towel",
        "blanket",
        "fan",
        "hood",
        "sink",
        "refrigerator",
        "stove",
        "oven",
        "microwave",
        "dishwasher",
        "tub",
        "toilet",
        "shower",
        "bulletin board",
        "crt screen",
        "monitor",
        "computer",
        "coffee table",
        "buffet",
        "screen door",
        "clothes",
        "bench",
        "kitchen island",
        "cradle",
    }
)
# JPEGs are decoded no larger than the processor's longest edge.
PHOTO_LONG_SIDE_LIMIT_PX = 2560

# Long side of the returned maps. All the geometry runs at this size, and the
# `_FRACTION` lengths below are fractions of this long side.
OUTPUT_LONG_SIDE_PX = 1024
MIN_PHOTO_SIDE_PX = 64

MAX_WALLS = 4
# Wall areas smaller than this share of the image are left uncovered.
MIN_WALL_FRACTION = 0.03
# Close still uses this radius to fill pinholes. Morph open is skipped so a
# wall rim is not eaten; tiny specks are dropped by area instead.
CLEAN_RADIUS_FRACTION = 0.004
MIN_SPECK_AREA_PX = 8

# Reclaim: Lab chroma distance that still counts as the same painted wall,
# including shadow. Wood sits farther from that chroma.
WALL_CHROMA_TOLERANCE = 14.0
WOOD_HUE_MAX = 30
WOOD_SATURATION_MIN = 40
WOOD_GRAIN_RATIO = 1.25
WOOD_GRAIN_STRENGTH = 8.0
# Snap the reclaimed rim onto a photo edge this many pixels away.
SNAP_RADIUS_PX = 3
CANNY_LOW = 60
CANNY_HIGH = 140

# Room corners: long, near-vertical lines well inside the wall area.
MAX_CORNER_TILT_TAN = tan(radians(20))
MIN_SEGMENT_FRACTION = 0.04
# Lines this close to the edge of the wall area are the sides of doors,
# windows and furniture, not room corners.
INTERIOR_MARGIN_FRACTION = 0.012
MIN_SEGMENT_INSIDE = 0.7
SEGMENT_SAMPLES = 16
LINE_TOLERANCE_FRACTION = 0.006
# A room corner runs the full height of the wall, so the line segments found
# on it must cover this share of the wall there.
MIN_CORNER_COVERAGE = 0.6
MIN_CORNER_HEIGHT_FRACTION = 0.15
MIN_CORNER_GAP_FRACTION = 0.05

# Wall outlines.
EDGE_THRESHOLD_FRACTION = 0.006
RANSAC_HYPOTHESES = 300
# Share of a wall's width that must lie on one straight line for that line to
# be used as the wall's top or bottom edge.
MIN_EDGE_SUPPORT = 0.15
# A line counts as the wall's outermost boundary if no more than this share
# of the boundary lies beyond it.
MAX_EDGE_BEYOND = 0.05
SIDE_MARGIN_FRACTION = 0.015
MIN_SIDE_FRACTION = 0.02
# How far outside the image, in image sizes, an outline corner may lie.
MAX_CORNER_OVERSHOOT = 2.0
MIN_OUTLINE_COVER = 0.5

# Shading byte that leaves the wallpaper's colour unchanged.
SHADING_UNCHANGED = 128
SHADING_BLUR_FRACTION = 0.003
# Coverage is 255 on wall interior and 0 off the wall. A 3×3 mean is a 1 px
# ramp on the snapped rim so the overlay can anti-alias that edge.
COVERAGE_FULL = 255
COVERAGE_RAMP_PX = 3


class WallSegmentationError(ValueError):
    """The photo cannot be used. The message is safe to show to the user."""


@dataclass(frozen=True)
class Point:
    x: float
    y: float


@dataclass(frozen=True)
class WallOutline:
    # The value this wall's pixels have in `labels`; the first wall is 1.
    id: int
    # Top-left, top-right, bottom-right, bottom-left, as fractions of the
    # image's width and height. A corner that is out of the photo's view lies
    # outside 0..1.
    corners: list[Point]
    # Share of the image's pixels that belong to this wall.
    area_fraction: float


@dataclass(frozen=True)
class WallSegmentation:
    """All three maps hold `width * height` bytes, rows from top to bottom."""

    width: int
    height: int
    # 0 where there is no wall, otherwise the `id` of the wall.
    labels: bytes
    # The photo's brightness relative to the wall's usual brightness:
    # 128 is unchanged, lower is shadow, higher is light.
    shading: bytes
    # 255 on wall interior, 0 on wood and occluders, a 1 px ramp on the rim.
    coverage: bytes
    # Ordered left to right.
    walls: list[WallOutline]

    def to_dict(self) -> dict:
        """Same shape as `WallSegmentation` in packages/shared-types."""
        return {
            "width": self.width,
            "height": self.height,
            "labels_b64": base64.b64encode(self.labels).decode("ascii"),
            "shading_b64": base64.b64encode(self.shading).decode("ascii"),
            "coverage_b64": base64.b64encode(self.coverage).decode("ascii"),
            "walls": [asdict(wall) for wall in self.walls],
        }


@dataclass(frozen=True)
class _Side:
    """A near-vertical line, x = slope * y + offset: a room corner, or the
    left or right side of a wall's outline."""

    slope: float
    offset: float

    def x_at(self, y):
        return self.slope * y + self.offset


@dataclass(frozen=True)
class _Edge:
    """The top or bottom edge of a wall's outline: y = slope * x + offset."""

    slope: float
    offset: float


@dataclass
class _Wall:
    mask: np.ndarray
    # The room corners this wall was cut at; None where it was not cut.
    left: _Side | None
    right: _Side | None


_model = None
_processor = None
_model_lock = threading.Lock()
# OneFormer Swin-L in FP16 is about 0.42 GiB. Keep a full gibibyte free
# before putting it back beside an idle MapAnything.
WALL_MODEL_RESTORE_BYTES = 1 * 2**30


def segment_wall_photo(photo_path: Path) -> WallSegmentation:
    """Find the walls in the photo at `photo_path`."""
    photo = load_photo(photo_path)
    small = _shrink(photo)
    return segment_walls(small, predict_wall_mask(photo, small.shape[:2]))


def segment_walls(rgb: np.ndarray, wall_mask: np.ndarray) -> WallSegmentation:
    """Split `wall_mask` into separate walls and describe each one.

    `rgb` is the (height, width, 3) photo and `wall_mask` marks its wall
    pixels. No model is involved.
    """
    rgb = np.asarray(rgb, dtype=np.uint8)
    wall_mask = np.asarray(wall_mask, dtype=bool)
    if rgb.ndim != 3 or rgb.shape[2] != 3 or wall_mask.shape != rgb.shape[:2]:
        raise ValueError("rgb must be (H, W, 3) and wall_mask (H, W).")
    rgb, wall_mask = _shrink(rgb), _shrink_mask(wall_mask)
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)

    mask = _clean_mask(wall_mask)
    walls = _split_walls(mask, _find_room_corners(gray, mask))
    if not walls:
        raise WallSegmentationError("No wall was found in the photo.")

    height, width = mask.shape
    rng = np.random.default_rng(0)
    labels = np.zeros(mask.shape, dtype=np.uint8)
    outlines = []
    for wall_id, wall in enumerate(walls, start=1):
        labels[wall.mask] = wall_id
        outlines.append(
            WallOutline(
                id=wall_id,
                corners=[
                    Point(float(x / width), float(y / height))
                    for x, y in _fit_outline(wall, rng)
                ],
                area_fraction=float(wall.mask.mean()),
            )
        )
    shading = _shading_map(gray, labels)
    coverage = _coverage_map(labels)
    return WallSegmentation(
        width,
        height,
        labels.tobytes(),
        shading.tobytes(),
        coverage.tobytes(),
        outlines,
    )


def load_photo(photo_path: Path) -> np.ndarray:
    """The photo as an RGB array, turned the way the phone displays it."""
    try:
        with Image.open(photo_path) as image:
            # Lets JPEGs decode at a reduced size that is still big enough.
            image.draft("RGB", (PHOTO_LONG_SIDE_LIMIT_PX, PHOTO_LONG_SIDE_LIMIT_PX))
            rgb = np.asarray(ImageOps.exif_transpose(image).convert("RGB"))
    except (OSError, ValueError, Image.DecompressionBombError) as exc:
        raise WallSegmentationError("The photo could not be read.") from exc
    if min(rgb.shape[:2]) < MIN_PHOTO_SIDE_PX:
        raise WallSegmentationError("The photo is too small.")
    return rgb


def warmup_wall_model() -> None:
    """Load OneFormer and run one semantic pass before the first phone request.

    The checkpoint is already on disk after setup. Doing this at worker
    startup keeps the first `/segment-wall` inside the phone timeout.
    """
    rgb = np.zeros((640, 640, 3), dtype=np.uint8)
    predict_wall_mask(rgb, (OUTPUT_LONG_SIDE_PX, OUTPUT_LONG_SIDE_PX))


def predict_semantic_classes(rgb: np.ndarray, size: tuple[int, int]) -> np.ndarray:
    """OneFormer class ids at (height, width) = `size`."""
    import torch

    from gpu import gpu_lock

    with gpu_lock:
        _make_room_for_wall_model()
        with _model_lock:
            processor, model = _load_model()
            # The processor resizes to shortest edge 640, longest edge 2560.
            inputs = processor(
                images=rgb, task_inputs=["semantic"], return_tensors="pt"
            )
            inputs = {
                key: value.to(model.device) if hasattr(value, "to") else value
                for key, value in inputs.items()
            }
            inputs["pixel_values"] = inputs["pixel_values"].to(dtype=model.dtype)
            with torch.inference_mode():
                outputs = model(**inputs)
            pred = processor.post_process_semantic_segmentation(
                outputs, target_sizes=[tuple(size)]
            )[0]
            return pred.cpu().numpy()


def predict_wall_mask(rgb: np.ndarray, size: tuple[int, int]) -> np.ndarray:
    """Wall pixels at (height, width) = `size`, refined from the photo.

    The hard wall class is only the starting mask. Nearby pixels that still
    look like that wall are reclaimed, occluders stay clear, and the rim
    snaps to wood and other photo edges.
    """
    classes = predict_semantic_classes(rgb, size)
    with _model_lock:
        _, model = _load_model()
        wall_class = _wall_class(model)
        occluders = _occluder_classes(model)
    return refine_wall_mask(
        _resize_rgb(rgb, size),
        classes,
        wall_class=wall_class,
        occluder_classes=occluders,
    )


def refine_wall_mask(
    rgb: np.ndarray,
    class_ids: np.ndarray,
    wall_class: int = ADE20K_WALL_CLASS,
    occluder_classes: frozenset[int] | set[int] | None = None,
) -> np.ndarray:
    """Turn OneFormer class ids into a wall mask that follows the photo.

    Known occluders stay uncovered. Pixels the model missed are reclaimed
    when they still look like the painted wall, including in shadow. Growth
    stops at wood-like pixels and strong photo edges, then the rim snaps to
    that edge so wallpaper ends on the wooden line. No model is involved.
    """
    rgb = np.asarray(rgb, dtype=np.uint8)
    class_ids = np.asarray(class_ids)
    if rgb.ndim != 3 or rgb.shape[2] != 3 or class_ids.shape != rgb.shape[:2]:
        raise ValueError("rgb must be (H, W, 3) and class_ids (H, W).")
    if occluder_classes is None:
        occluder_classes = ADE20K_OCCLUDER_CLASSES

    occluders = np.isin(class_ids, list(occluder_classes))
    lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB)
    seed = (class_ids == wall_class) & ~occluders
    if not seed.any():
        return seed

    wall_lab = np.median(lab[seed].astype(np.float32), axis=0)
    wood = _wood_like(rgb, lab, wall_lab)
    similar = _wall_colored(lab, wall_lab)
    edges = _strong_edges(rgb)
    # Wood stops reclaim and snapping. Pixels the model already called wall
    # stay, so a brown painted wall is not wiped out.
    blocked = occluders | wood
    # Grow through wall-coloured pixels, but not across a strong photo edge.
    growable = ((seed | similar) & ~blocked & ~edges) | seed
    grown = _components_touching(growable, seed)
    return _snap_mask_to_edges(grown, edges, blocked, similar | seed)


def offload_wall_model() -> None:
    """Move OneFormer to CPU so MapAnything can take the GPU.

    Weights stay in RAM. The next wall request puts them back; nothing is
    downloaded again.
    """
    with _model_lock:
        _move_wall_model("cpu")


def restore_wall_model() -> bool:
    """Move OneFormer back to the GPU if it is loaded and free VRAM allows.

    Returns True when the model is on the GPU afterwards, or when there is
    no CUDA GPU to restore onto. Leaves the model on CPU when VRAM is short.
    """
    from gpu import cuda_available, free_vram_bytes, model_device_type

    with _model_lock:
        if _model is None:
            return True
        if not cuda_available():
            return True
        if model_device_type(_model) == "cuda":
            return True
        if free_vram_bytes() < WALL_MODEL_RESTORE_BYTES:
            return False
        try:
            _move_wall_model("cuda")
        except RuntimeError:
            _move_wall_model("cpu")
            return False
        return True


def _make_room_for_wall_model() -> None:
    """Clear MapAnything off the GPU when OneFormer needs to infer.

    Idle MapAnything may sit beside idle OneFormer. Inference peaks of the
    two together do not fit in this laptop's 16 GB.
    """
    from gpu import cuda_available

    if not cuda_available():
        restore_wall_model()
        return
    # Imported here so geometry tests never pull MapAnything in.
    from room_reconstruction import mapanything_on_gpu, offload_mapanything

    if mapanything_on_gpu():
        offload_mapanything()
    if not restore_wall_model():
        offload_mapanything()
        if not restore_wall_model():
            raise RuntimeError(
                "The wall model could not be moved back onto the GPU."
            )


def _move_wall_model(device: str) -> None:
    """Move a loaded OneFormer; no-op if it is not loaded or already there."""
    global _model
    if _model is None:
        return
    from gpu import empty_cuda_cache, model_device_type

    if model_device_type(_model) == device:
        return
    _model.to(device)
    if device == "cpu":
        empty_cuda_cache()


def _load_model():
    global _model, _processor
    if _model is None:
        import torch
        from transformers import (
            OneFormerForUniversalSegmentation,
            OneFormerProcessor,
        )

        device = "cuda" if torch.cuda.is_available() else "cpu"
        dtype = torch.float16 if device == "cuda" else torch.float32
        processor = OneFormerProcessor.from_pretrained(MODEL_NAME)
        model = OneFormerForUniversalSegmentation.from_pretrained(MODEL_NAME)
        _processor, _model = processor, model.to(device=device, dtype=dtype).eval()
    else:
        _move_wall_model("cuda" if _cuda_for_wall() else "cpu")
    return _processor, _model


def _cuda_for_wall() -> bool:
    import torch

    return bool(torch.cuda.is_available())


def _wall_class(model) -> int:
    """ADE20K wall id from the checkpoint, with class 0 as the last resort."""
    label2id = model.config.label2id or {}
    if "wall" in label2id:
        return int(label2id["wall"])
    for class_id, name in (model.config.id2label or {}).items():
        if name == "wall":
            return int(class_id)
    return ADE20K_WALL_CLASS


def _label_aliases(name: str) -> set[str]:
    return {part.strip().lower() for part in str(name).split(",") if part.strip()}


def _occluder_classes(model) -> frozenset[int]:
    """Class ids that must stay uncovered, from the checkpoint names."""
    found: set[int] = set()
    for class_id, name in (model.config.id2label or {}).items():
        if _label_aliases(name) & OCCLUDER_NAMES:
            found.add(int(class_id))
    for name, class_id in (model.config.label2id or {}).items():
        if _label_aliases(name) & OCCLUDER_NAMES:
            found.add(int(class_id))
    return frozenset(found) if found else ADE20K_OCCLUDER_CLASSES


def _resize_rgb(rgb: np.ndarray, size: tuple[int, int]) -> np.ndarray:
    """`rgb` at (height, width) = `size`."""
    height, width = size
    if rgb.shape[0] == height and rgb.shape[1] == width:
        return rgb
    return cv2.resize(rgb, (width, height), interpolation=cv2.INTER_AREA)


def _wall_colored(lab: np.ndarray, wall_lab: np.ndarray) -> np.ndarray:
    """Pixels whose chroma matches the confident wall, including shadow."""
    delta = lab.astype(np.float32) - wall_lab
    chroma = np.hypot(delta[:, :, 1], delta[:, :, 2])
    return chroma <= WALL_CHROMA_TOLERANCE


def _wood_like(rgb: np.ndarray, lab: np.ndarray, wall_lab: np.ndarray) -> np.ndarray:
    """Wood panelling: different chroma from the wall, brown, or vertical grain."""
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    hue, saturation, value = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    brown = (
        ((hue <= WOOD_HUE_MAX) | (hue >= 170))
        & (saturation >= WOOD_SATURATION_MIN)
        & (value >= 30)
        & (value <= 230)
    )
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    across = cv2.blur(np.abs(cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)), (5, 5))
    down = cv2.blur(np.abs(cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)), (5, 5))
    grain = (across > down * WOOD_GRAIN_RATIO) & (across > WOOD_GRAIN_STRENGTH)
    return ~_wall_colored(lab, wall_lab) & (brown | grain)


def _strong_edges(rgb: np.ndarray) -> np.ndarray:
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    blurred = cv2.GaussianBlur(gray, (3, 3), 0)
    return cv2.Canny(blurred, CANNY_LOW, CANNY_HIGH) > 0


def _components_touching(mask: np.ndarray, seed: np.ndarray) -> np.ndarray:
    """Connected parts of `mask` that overlap `seed`."""
    count, labels = cv2.connectedComponents(mask.astype(np.uint8), connectivity=8)
    if count <= 1:
        return seed.copy()
    touching = np.unique(labels[seed])
    keep = np.zeros(mask.shape, dtype=bool)
    for label in touching:
        if label == 0:
            continue
        keep |= labels == label
    return keep | seed


def _snap_mask_to_edges(
    mask: np.ndarray,
    edges: np.ndarray,
    blocked: np.ndarray,
    allowed: np.ndarray,
) -> np.ndarray:
    """Move the mask rim onto a nearby photo edge without crossing it."""
    kernel = np.ones((3, 3), dtype=np.uint8)
    band = cv2.dilate(mask.astype(np.uint8), kernel, iterations=SNAP_RADIUS_PX).astype(
        bool
    )
    band &= ~blocked & (allowed | mask | edges)
    reachable = mask.copy()
    for _ in range(SNAP_RADIUS_PX):
        grow = cv2.dilate(reachable.astype(np.uint8), kernel).astype(bool)
        reachable = reachable | (grow & band & ~edges)
    # The edge pixel itself is the last wall pixel; the far side stays out.
    rim = cv2.dilate(reachable.astype(np.uint8), kernel).astype(bool)
    reachable |= rim & band & edges & allowed
    return reachable


def _output_size(shape: tuple[int, ...]) -> tuple[int, int] | None:
    """(width, height) to shrink an image of `shape` to, or None to keep it."""
    height, width = shape[:2]
    scale = OUTPUT_LONG_SIDE_PX / max(height, width)
    if scale >= 1:
        return None
    return max(1, round(width * scale)), max(1, round(height * scale))


def _shrink(rgb: np.ndarray) -> np.ndarray:
    size = _output_size(rgb.shape)
    if size is None:
        return rgb
    return cv2.resize(rgb, size, interpolation=cv2.INTER_AREA)


def _shrink_mask(mask: np.ndarray) -> np.ndarray:
    size = _output_size(mask.shape)
    if size is None:
        return mask
    covered = cv2.resize(
        mask.astype(np.uint8) * 255, size, interpolation=cv2.INTER_AREA
    )
    return covered > 0


def _disc_px(radius: int) -> np.ndarray:
    radius = max(1, radius)
    return cv2.getStructuringElement(
        cv2.MORPH_ELLIPSE, (2 * radius + 1, 2 * radius + 1)
    )


def _disc(fraction: float, shape: tuple[int, ...]) -> np.ndarray:
    return _disc_px(round(fraction * max(shape)))


def _clean_mask(mask: np.ndarray) -> np.ndarray:
    """Fill pinholes and drop specks without eating the wall rim."""
    # Specks are removed by area first. Morph open would also shave the rim,
    # and closing first would glue nearby specks onto the wall.
    closed = cv2.morphologyEx(
        _drop_specks(mask).astype(np.uint8),
        cv2.MORPH_CLOSE,
        _disc(CLEAN_RADIUS_FRACTION, mask.shape),
    )
    return _drop_specks(closed.astype(bool))


def _drop_specks(mask: np.ndarray) -> np.ndarray:
    """Remove tiny disconnected wall blobs that morph open used to erase."""
    count, labels, stats, _ = cv2.connectedComponentsWithStats(
        mask.astype(np.uint8), connectivity=8
    )
    if count <= 1:
        return mask
    keep = np.zeros(mask.shape, dtype=bool)
    for part in range(1, count):
        if stats[part, cv2.CC_STAT_AREA] >= MIN_SPECK_AREA_PX:
            keep |= labels == part
    return keep


def _find_room_corners(gray: np.ndarray, mask: np.ndarray) -> list[_Side]:
    """The lines where two walls meet, ordered left to right."""
    height = mask.shape[0]
    candidates = _corner_candidates(_vertical_segments(gray, mask), mask)
    corners: list[_Side] = []
    # Longest first, so the clearest corners are kept.
    for _, side in sorted(candidates, key=lambda c: c[0], reverse=True):
        if len(corners) == MAX_WALLS - 1:
            break
        if any(_too_close(side, other, mask.shape) for other in corners):
            continue
        if _splits_wall(mask, corners, side):
            corners.append(side)
    return sorted(corners, key=lambda side: side.x_at(height / 2))


def _vertical_segments(gray: np.ndarray, mask: np.ndarray) -> np.ndarray:
    """(N, 4) near-vertical line segments inside the wall area, each as
    x1, y1, x2, y2 with y1 < y2."""
    found = cv2.createLineSegmentDetector(cv2.LSD_REFINE_STD).detect(gray)[0]
    if found is None:
        return np.empty((0, 4))
    # The detector puts pixel centres on whole numbers; here they are at .5.
    segments = found.reshape(-1, 4).astype(np.float64) + 0.5
    upside_down = segments[:, 1] > segments[:, 3]
    segments[upside_down] = segments[upside_down][:, [2, 3, 0, 1]]
    across = segments[:, 2] - segments[:, 0]
    down = segments[:, 3] - segments[:, 1]
    segments = segments[
        (down >= MIN_SEGMENT_FRACTION * max(mask.shape))
        & (np.abs(across) <= MAX_CORNER_TILT_TAN * down)
    ]

    height, width = mask.shape
    interior = cv2.erode(
        mask.astype(np.uint8), _disc(INTERIOR_MARGIN_FRACTION, mask.shape)
    )
    steps = np.linspace(0, 1, SEGMENT_SAMPLES)
    x = segments[:, [0]] + steps * (segments[:, [2]] - segments[:, [0]])
    y = segments[:, [1]] + steps * (segments[:, [3]] - segments[:, [1]])
    columns = np.clip(x.astype(int), 0, width - 1)
    rows = np.clip(y.astype(int), 0, height - 1)
    return segments[interior[rows, columns].mean(axis=1) >= MIN_SEGMENT_INSIDE]


def _corner_candidates(
    segments: np.ndarray, mask: np.ndarray
) -> list[tuple[int, _Side]]:
    """Join segments that lie on one line, and keep the lines that run most
    of the wall's height. Returns (rows covered, line) pairs."""
    tolerance = LINE_TOLERANCE_FRACTION * max(mask.shape)
    min_rows = MIN_CORNER_HEIGHT_FRACTION * mask.shape[0]
    lengths = np.hypot(
        segments[:, 2] - segments[:, 0], segments[:, 3] - segments[:, 1]
    )
    remaining = segments[np.argsort(-lengths)]
    candidates = []
    while len(remaining):
        # Seed a line with the longest segment left, then refit it to every
        # segment lying on it.
        on_line = np.zeros(len(remaining), dtype=bool)
        on_line[0] = True
        for _ in range(2):
            side = _side_through(remaining[on_line])
            on_line = (
                np.abs(remaining[:, 0] - side.x_at(remaining[:, 1])) <= tolerance
            ) & (np.abs(remaining[:, 2] - side.x_at(remaining[:, 3])) <= tolerance)
            on_line[0] = True
        side = _side_through(remaining[on_line])
        covered, wall_rows = _corner_coverage(remaining[on_line], side, mask)
        if covered >= min_rows and covered >= MIN_CORNER_COVERAGE * wall_rows:
            candidates.append((covered, side))
        remaining = remaining[~on_line]
    return candidates


def _side_through(segments: np.ndarray) -> _Side:
    """Least-squares line through the segments' ends; long segments count more."""
    x = segments[:, [0, 2]].ravel()
    y = segments[:, [1, 3]].ravel()
    lengths = np.hypot(
        segments[:, 2] - segments[:, 0], segments[:, 3] - segments[:, 1]
    )
    slope, offset = np.polyfit(y, x, 1, w=np.sqrt(np.repeat(lengths, 2)))
    return _Side(float(slope), float(offset))


def _corner_coverage(
    segments: np.ndarray, side: _Side, mask: np.ndarray
) -> tuple[int, int]:
    """How many of the image rows where `side` crosses wall are covered by
    `segments`, and how many such rows there are."""
    height, width = mask.shape
    rows = np.arange(height)
    columns = np.floor(side.x_at(rows + 0.5)).astype(int)
    in_image = (columns >= 0) & (columns < width)
    on_wall = np.zeros(height, dtype=bool)
    on_wall[in_image] = mask[rows[in_image], columns[in_image]]
    covered = np.zeros(height, dtype=bool)
    for _, top, _, bottom in segments:
        covered[max(0, int(np.floor(top))) : int(np.ceil(bottom))] = True
    return int((covered & on_wall).sum()), int(on_wall.sum())


def _too_close(a: _Side, b: _Side, shape: tuple[int, int]) -> bool:
    height = shape[0]
    cross = (a.x_at(0) - b.x_at(0)) * (a.x_at(height) - b.x_at(height)) <= 0
    gap = abs(a.x_at(height / 2) - b.x_at(height / 2))
    return cross or gap < MIN_CORNER_GAP_FRACTION * max(shape)


def _splits_wall(mask: np.ndarray, corners: list[_Side], side: _Side) -> bool:
    """True if cutting at `side` leaves a wall-sized area on both sides of it."""
    sides = sorted([*corners, side], key=lambda s: s.x_at(mask.shape[0] / 2))
    strips = _strip_index(mask.shape, sides)
    areas = np.bincount(strips[mask], minlength=len(sides) + 1)
    position = sides.index(side)
    min_area = MIN_WALL_FRACTION * mask.size
    return areas[position] >= min_area and areas[position + 1] >= min_area


def _strip_index(shape: tuple[int, int], corners: list[_Side]) -> np.ndarray:
    """For each pixel, how many of the room corners lie to its left."""
    height, width = shape
    x = np.arange(width) + 0.5
    y = np.arange(height) + 0.5
    strips = np.zeros(shape, dtype=np.int64)
    for side in corners:
        strips += x[None, :] >= side.x_at(y)[:, None]
    return strips


def _split_walls(mask: np.ndarray, corners: list[_Side]) -> list[_Wall]:
    """Cut the wall area at the room corners. Keeps the connected areas that
    are big enough, at most MAX_WALLS of them, ordered left to right."""
    strips = _strip_index(mask.shape, corners)
    min_area = MIN_WALL_FRACTION * mask.size
    found: list[tuple[int, float, _Wall]] = []
    for strip in range(len(corners) + 1):
        count, parts, stats, centres = cv2.connectedComponentsWithStats(
            (mask & (strips == strip)).astype(np.uint8), connectivity=8
        )
        for part in range(1, count):
            area = int(stats[part, cv2.CC_STAT_AREA])
            if area < min_area:
                continue
            wall = _Wall(
                mask=parts == part,
                left=corners[strip - 1] if strip > 0 else None,
                right=corners[strip] if strip < len(corners) else None,
            )
            found.append((area, float(centres[part, 0]), wall))
    largest = sorted(found, key=lambda f: f[0], reverse=True)[:MAX_WALLS]
    return [wall for _, _, wall in sorted(largest, key=lambda f: f[1])]


def _fit_outline(wall: _Wall, rng: np.random.Generator) -> np.ndarray:
    """The wall's four corners in pixels, as a (4, 2) array: top-left,
    top-right, bottom-right, bottom-left.

    The top and bottom edges are the straight lines most of the wall's upper
    and lower boundary lie on, so furniture and pictures that break the
    boundary are ignored. The sides are the room corners the wall was cut at,
    or upright lines at the wall's left and right ends.
    """
    mask = wall.mask
    height = mask.shape[0]
    long_side = max(mask.shape)
    columns = np.flatnonzero(mask.any(axis=0))
    rows = np.flatnonzero(mask.any(axis=1))
    x_min, x_max = float(columns[0]), float(columns[-1] + 1)
    y_min, y_max = float(rows[0]), float(rows[-1] + 1)
    box = np.array(
        [[x_min, y_min], [x_max, y_min], [x_max, y_max], [x_min, y_max]]
    )

    margin = SIDE_MARGIN_FRACTION * long_side
    left, right = _Side(0.0, x_min), _Side(0.0, x_max)
    if wall.left is not None and _touches(mask, wall.left, margin):
        left = wall.left
    if wall.right is not None and _touches(mask, wall.right, margin):
        right = wall.right

    # Per column, the upper edge of the first wall pixel and the lower edge
    # of the last one.
    x = columns + 0.5
    top_y = mask.argmax(axis=0)[columns].astype(np.float64)
    bottom_y = (height - mask[::-1].argmax(axis=0)[columns]).astype(np.float64)

    def near_side(y: np.ndarray) -> np.ndarray:
        # There the boundary follows the side of the wall, not its top or
        # bottom.
        return (np.abs(x - left.x_at(y)) < margin) | (
            np.abs(x - right.x_at(y)) < margin
        )

    threshold = EDGE_THRESHOLD_FRACTION * long_side
    # Where the wall runs out of the photo the boundary is the photo's edge,
    # which says nothing about where the wall really ends.
    top = _fit_edge(
        x, top_y, (top_y > 0) & ~near_side(top_y), -1, y_min, threshold, rng
    )
    bottom = _fit_edge(
        x, bottom_y, (bottom_y < height) & ~near_side(bottom_y), 1, y_max, threshold, rng
    )
    quad = np.array(
        [_meet(top, left), _meet(top, right), _meet(bottom, right), _meet(bottom, left)]
    )
    return quad if _is_usable(quad, mask) else box


def _touches(mask: np.ndarray, side: _Side, reach: float) -> bool:
    rows, columns = np.nonzero(mask)
    return bool(np.abs(columns + 0.5 - side.x_at(rows + 0.5)).min() <= reach)


def _fit_edge(
    x: np.ndarray,
    y: np.ndarray,
    usable: np.ndarray,
    outward: int,
    level_y: float,
    threshold: float,
    rng: np.random.Generator,
) -> _Edge:
    """RANSAC line through the boundary points (x, y) marked `usable`.

    `outward` is -1 for a top edge and +1 for a bottom edge. Furniture and
    pictures only ever cut into a wall, so a line with hardly any boundary
    beyond it is the real end of the wall and is preferred; otherwise the
    line holding the most boundary wins. When no line holds enough of the
    wall's width, the edge is level at `level_y`.
    """
    level = _Edge(0.0, level_y)
    min_support = max(2, MIN_EDGE_SUPPORT * len(x))
    x, y = x[usable], y[usable]
    if len(x) < min_support:
        return level

    first, second = rng.integers(0, len(x), size=(2, RANSAC_HYPOTHESES))
    # Two points close together give a poor direction.
    apart = np.abs(x[second] - x[first]) >= max(1.0, np.ptp(x) / 8)
    first, second = first[apart], second[apart]
    if not len(first):
        return level
    slopes = (y[second] - y[first]) / (x[second] - x[first])
    offsets = y[first] - slopes * x[first]

    def beyond(slope, offset):
        """How far each point lies past the line, on its outward side."""
        across = y - np.multiply.outer(slope, x) - np.expand_dims(offset, -1)
        return outward * across / np.expand_dims(np.hypot(1, slope), -1)

    distances = beyond(slopes, offsets)
    support = (np.abs(distances) < threshold).sum(axis=1)
    outermost = (distances > threshold).sum(axis=1) <= MAX_EDGE_BEYOND * len(x)
    preferred = outermost & (support >= min_support)
    best = np.where(preferred, support, 0).argmax() if preferred.any() else support.argmax()
    slope, offset = slopes[best], offsets[best]
    for _ in range(2):
        inliers = np.abs(beyond(slope, offset)) < threshold
        if inliers.sum() < 2:
            return level
        slope, offset = np.polyfit(x[inliers], y[inliers], 1)
    if (np.abs(beyond(slope, offset)) < threshold).sum() < min_support:
        return level
    return _Edge(float(slope), float(offset))


def _meet(edge: _Edge, side: _Side) -> tuple[float, float]:
    """Where an outline's top or bottom edge crosses one of its sides."""
    spread = 1 - edge.slope * side.slope
    if abs(spread) < 1e-9:
        return float("nan"), float("nan")
    x = (side.slope * edge.offset + side.offset) / spread
    return x, edge.slope * x + edge.offset


def _is_usable(quad: np.ndarray, mask: np.ndarray) -> bool:
    """True if the outline is a sensible wall shape: corners not absurdly far
    away, not folded over itself, and about as big as the wall."""
    if not np.isfinite(quad).all():
        return False
    size = np.array([mask.shape[1], mask.shape[0]], dtype=np.float64)
    reach = MAX_CORNER_OVERSHOOT * size
    if (quad < -reach).any() or (quad > size + reach).any():
        return False
    min_side = MIN_SIDE_FRACTION * max(mask.shape)
    if quad[3, 1] - quad[0, 1] < min_side or quad[2, 1] - quad[1, 1] < min_side:
        return False
    edges = np.roll(quad, -1, axis=0) - quad
    following = np.roll(edges, -1, axis=0)
    turns = edges[:, 0] * following[:, 1] - edges[:, 1] * following[:, 0]
    if (turns <= 0).any():
        return False
    x, y = quad[:, 0], quad[:, 1]
    area = abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1))) / 2
    return bool(area >= MIN_OUTLINE_COVER * mask.sum())


def _shading_map(gray: np.ndarray, labels: np.ndarray) -> np.ndarray:
    """Each wall pixel's brightness relative to its wall's median brightness,
    as bytes where SHADING_UNCHANGED means "the same as the median"."""
    relative = np.zeros(gray.shape, dtype=np.float32)
    for wall_id in range(1, int(labels.max()) + 1):
        wall = labels == wall_id
        relative[wall] = gray[wall] / max(float(np.median(gray[wall])), 1.0)
    is_wall = (labels > 0).astype(np.float32)

    # Blur over wall pixels only, so dark furniture next to a wall does not
    # bleed into it. Pixels just outside a wall get the wall's nearby shading,
    # which keeps the wall's rim clean when the app samples between pixels.
    sigma = SHADING_BLUR_FRACTION * max(gray.shape)
    blurred = cv2.GaussianBlur(relative, (0, 0), sigma)
    weight = cv2.GaussianBlur(is_wall, (0, 0), sigma)
    shading = np.where(weight > 1e-3, blurred / np.maximum(weight, 1e-3), 1.0)
    return np.clip(np.rint(shading * SHADING_UNCHANGED), 0, 255).astype(np.uint8)


def _coverage_map(labels: np.ndarray) -> np.ndarray:
    """255 on wall interior, 0 off the wall, a 1 px ramp on the snapped rim."""
    wall = (labels > 0).astype(np.float32)
    ramp = cv2.blur(wall, (COVERAGE_RAMP_PX, COVERAGE_RAMP_PX))
    return np.rint(ramp * COVERAGE_FULL).astype(np.uint8)
