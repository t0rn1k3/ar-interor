"""Room video to metric point cloud with MapAnything, then room sizes.

The video is cut into equal windows and the sharpest frame of each window is
kept, so the frames cover the whole recording without motion-blurred ones.
MapAnything turns those frames into one point cloud in metres, expressed in
the first frame's camera coordinates, which is what `room_geometry` expects.
"""

from __future__ import annotations

import threading
from pathlib import Path

import cv2
import numpy as np
import torch
import torchvision.transforms as tvf
from PIL import Image

from room_geometry import RoomMeasurement, measure_room

CHECKPOINT = "facebook/map-anything-apache"
NORM_TYPE = "dinov2"
RESOLUTION_SET = 518

# 40 frames took about 25 to 30 s and 13 GiB on the RTX 3080 Ti; more frames
# did not improve the scale (benchmarks/results).
FRAME_COUNT = 40
MIN_FRAMES = 8
# Frames scored for sharpness per window; the rest are only decoded.
CANDIDATES_PER_WINDOW = 6
SHARPNESS_WIDTH_PX = 320
# Kept frames are shrunk to this long side; the model resizes to 518 anyway.
KEEP_LONG_SIDE_PX = 1036
# Free VRAM left to the rest of the system when PyTorch's cap is set.
VRAM_HEADROOM_MIB = 256


class RoomReconstructionError(ValueError):
    """The video cannot be turned into a point cloud."""


_model = None
_model_lock = threading.Lock()


def measure_room_video(video_path: Path) -> RoomMeasurement:
    """Measure the room filmed in `video_path`."""
    frames = sample_frames(video_path, FRAME_COUNT)
    points, up_hint = reconstruct_points(frames)
    return measure_room(points, up_hint=up_hint)


def sample_frames(video_path: Path, count: int) -> list[np.ndarray]:
    """The sharpest frame of each of `count` equal windows, as RGB arrays."""
    capture = cv2.VideoCapture(str(video_path))
    if not capture.isOpened():
        raise RoomReconstructionError("The video could not be read.")
    try:
        total = int(capture.get(cv2.CAP_PROP_FRAME_COUNT))
        if total < MIN_FRAMES:
            raise RoomReconstructionError("The video is too short.")
        count = min(count, total)
        bounds = np.linspace(0, total, count + 1).round().astype(int)
        candidates = {
            int(i)
            for start, stop in zip(bounds[:-1], bounds[1:])
            for i in np.linspace(start, stop - 1, CANDIDATES_PER_WINDOW).round()
        }

        best: list[tuple[float, np.ndarray] | None] = [None] * count
        window = 0
        # Seeking is not frame-exact for every codec, so walk the file in order.
        for i in range(total):
            if not capture.grab():
                break
            if i not in candidates:
                continue
            ok, bgr = capture.retrieve()
            if not ok:
                continue
            while i >= bounds[window + 1]:
                window += 1
            score = _sharpness(bgr)
            if best[window] is None or score > best[window][0]:
                best[window] = (score, _shrink(bgr))
    finally:
        capture.release()

    frames = [cv2.cvtColor(b[1], cv2.COLOR_BGR2RGB) for b in best if b is not None]
    if len(frames) < MIN_FRAMES:
        raise RoomReconstructionError("The video is too short.")
    return frames


def reconstruct_points(frames: list[np.ndarray]) -> tuple[np.ndarray, np.ndarray]:
    """(N, 3) points in metres, in the first frame's camera coordinates, and
    a rough "up" direction in the same coordinates.

    "Up" is the average of the cameras' own up axes. The phone is held
    upright but tilted up and down while panning, and those tilts cancel out,
    whereas the first frame alone is often pointed at the floor.
    """
    if not torch.cuda.is_available():
        raise RuntimeError("Room measurement needs a CUDA GPU.")
    from gpu import gpu_lock
    from wall_segmentation import offload_wall_model, restore_wall_model

    views = _build_views(frames)
    with gpu_lock:
        # Peak measurement plus a resident OneFormer does not fit in 16 GB.
        offload_wall_model()
        with _model_lock:
            model = _load_model()
            try:
                predictions = model.infer(
                    views,
                    memory_efficient_inference=True,
                    use_amp=True,
                    amp_dtype="bf16",
                    apply_mask=True,
                    mask_edges=True,
                )
                points = [
                    p["pts3d"][0][p["mask"][0, ..., 0].bool()].float().cpu().numpy()
                    for p in predictions
                ]
                # Camera-to-world rotations; OpenCV cameras have +y pointing down.
                camera_ups = [
                    -p["camera_poses"][0, :3, 1].float().cpu().numpy()
                    for p in predictions
                ]
            finally:
                torch.cuda.empty_cache()
        # Idle coexistence is fine; restore only if the weights fit.
        restore_wall_model()
    up_hint = np.mean(camera_ups, axis=0)
    return np.concatenate(points), up_hint / np.linalg.norm(up_hint)


def mapanything_on_gpu() -> bool:
    """True when MapAnything is loaded and sitting on the CUDA GPU."""
    from gpu import model_device_type

    with _model_lock:
        return _model is not None and model_device_type(_model) == "cuda"


def offload_mapanything() -> None:
    """Move MapAnything to CPU so OneFormer can infer. Weights stay in RAM."""
    with _model_lock:
        _move_mapanything("cpu")


def _sharpness(bgr: np.ndarray) -> float:
    height, width = bgr.shape[:2]
    small = cv2.resize(
        bgr,
        (SHARPNESS_WIDTH_PX, round(height * SHARPNESS_WIDTH_PX / width)),
        interpolation=cv2.INTER_AREA,
    )
    gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
    return float(cv2.Laplacian(gray, cv2.CV_64F).var())


def _shrink(bgr: np.ndarray) -> np.ndarray:
    height, width = bgr.shape[:2]
    scale = KEEP_LONG_SIDE_PX / max(height, width)
    if scale >= 1:
        return bgr
    size = (round(width * scale), round(height * scale))
    return cv2.resize(bgr, size, interpolation=cv2.INTER_AREA)


def _build_views(frames: list[np.ndarray]) -> list[dict]:
    """Resize and normalise frames the way MapAnything's own loader does."""
    from mapanything.utils.cropping import crop_resize_if_necessary
    from mapanything.utils.image import find_closest_aspect_ratio
    from uniception.models.encoders.image_normalizations import (
        IMAGE_NORMALIZATION_DICT,
    )

    height, width = frames[0].shape[:2]
    target_size = find_closest_aspect_ratio(width / height, RESOLUTION_SET)
    norm = IMAGE_NORMALIZATION_DICT[NORM_TYPE]
    to_tensor = tvf.Compose(
        [tvf.ToTensor(), tvf.Normalize(mean=norm.mean, std=norm.std)]
    )
    views = []
    for i, frame in enumerate(frames):
        image = crop_resize_if_necessary(
            Image.fromarray(frame), resolution=target_size
        )[0]
        views.append(
            dict(
                img=to_tensor(image)[None],
                true_shape=np.int32([image.size[::-1]]),
                idx=i,
                instance=str(i),
                data_norm_type=[NORM_TYPE],
            )
        )
    return views


def _move_mapanything(device: str) -> None:
    """Move a loaded MapAnything; no-op if it is not loaded or already there."""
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
    global _model
    if _model is None:
        from mapanything.models import MapAnything

        # On Windows the driver quietly spills into system RAM when VRAM runs
        # out, which is unusably slow; capping PyTorch at the free VRAM turns
        # that into a clean out-of-memory error instead.
        free_bytes, total_bytes = torch.cuda.mem_get_info()
        budget = free_bytes - VRAM_HEADROOM_MIB * 2**20
        torch.cuda.set_per_process_memory_fraction(budget / total_bytes)
        _model = MapAnything.from_pretrained(CHECKPOINT).to("cuda").eval()
    else:
        _move_mapanything("cuda")
    return _model
