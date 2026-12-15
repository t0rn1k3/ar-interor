"""Check MapAnything on this machine: how metric is it, and how many frames fit?

Uses TUM RGB-D sequences (a hand-held camera moving around an office) because
they ship two independent ground truths: Kinect depth maps and a
motion-capture camera trajectory. The colour frames are first packed into an
.mp4 and read back, so the model sees decoded video frames like it will in the
worker.

    python benchmarks/mapanything_benchmark.py accuracy --sequence data/rgbd_dataset_freiburg1_room
    python benchmarks/mapanything_benchmark.py limit --sequence data/rgbd_dataset_freiburg1_room

Sequences: https://cvg.cit.tum.de/data/datasets/rgbd-dataset/download
"""

import argparse
import gc
import json
import time
from importlib.metadata import version
from pathlib import Path

import cv2
import numpy as np
import torch
import torchvision.transforms as tvf
from PIL import Image

from mapanything.models import MapAnything
from mapanything.utils.cropping import crop_resize_if_necessary
from mapanything.utils.image import find_closest_aspect_ratio
from uniception.models.encoders.image_normalizations import IMAGE_NORMALIZATION_DICT

DEFAULT_CHECKPOINT = "facebook/map-anything-apache"
NORM_TYPE = "dinov2"
RESOLUTION_SET = 518

# What the model is given besides the frames:
#   images      nothing (what a plain phone video provides)
#   intrinsics  the camera calibration
#   poses       calibration plus metric camera poses, standing in for the
#               tracking an ARCore session would provide
INPUT_MODES = ("images", "intrinsics", "poses")

# TUM RGB-D conventions.
DEPTH_UNITS_PER_METRE = 5000.0
VIDEO_FPS = 30.0
# Colour camera calibration (fx, fy, cx, cy) from the dataset page.
TUM_INTRINSICS = {
    "freiburg1": (517.3, 516.5, 318.6, 255.3),
    "freiburg2": (520.9, 521.0, 325.1, 249.7),
    "freiburg3": (535.4, 539.2, 320.1, 247.6),
}
# Colour, depth and mocap are sampled separately; pair samples closer than this.
MAX_TIME_GAP_S = 0.02
# The depth sensor is only trustworthy in this range, so compare inside it.
MIN_GT_DEPTH_M = 0.5
MAX_GT_DEPTH_M = 5.0

RESULTS_DIR = Path(__file__).parent / "results"


# --------------------------------------------------------------------------
# Sequence loading
# --------------------------------------------------------------------------


def read_tum_list(path: Path) -> list[tuple[float, list[str]]]:
    rows = []
    for line in path.read_text().splitlines():
        if not line or line.startswith("#"):
            continue
        stamp, *rest = line.split()
        rows.append((float(stamp), rest))
    return rows


def nearest_index(sorted_stamps: np.ndarray, stamp: float) -> int | None:
    """Index of the closest timestamp, or None if nothing is close enough."""
    i = int(np.searchsorted(sorted_stamps, stamp))
    candidates = [j for j in (i - 1, i) if 0 <= j < len(sorted_stamps)]
    best = min(candidates, key=lambda j: abs(sorted_stamps[j] - stamp))
    return best if abs(sorted_stamps[best] - stamp) <= MAX_TIME_GAP_S else None


def pose_matrix(values: list[str]) -> np.ndarray:
    """Camera-to-world matrix from a TUM row: tx ty tz qx qy qz qw."""
    tx, ty, tz, qx, qy, qz, qw = (float(v) for v in values)
    pose = np.eye(4)
    pose[:3, :3] = [
        [1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy - qz * qw), 2 * (qx * qz + qy * qw)],
        [2 * (qx * qy + qz * qw), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz - qx * qw)],
        [2 * (qx * qz - qy * qw), 2 * (qy * qz + qx * qw), 1 - 2 * (qx * qx + qy * qy)],
    ]
    pose[:3, 3] = [tx, ty, tz]
    return pose


class Sequence:
    """One TUM RGB-D sequence: colour frames with matching depth and pose."""

    def __init__(self, root: Path):
        self.root = root
        self.name = root.name.replace("rgbd_dataset_", "tum_")
        camera = next(name for name in TUM_INTRINSICS if name in root.name)
        fx, fy, cx, cy = TUM_INTRINSICS[camera]
        self.intrinsics = np.array(
            [[fx, 0, cx], [0, fy, cy], [0, 0, 1]], dtype=np.float32
        )

        rgb = read_tum_list(root / "rgb.txt")
        depth = read_tum_list(root / "depth.txt")
        truth = read_tum_list(root / "groundtruth.txt")
        depth_stamps = np.array([stamp for stamp, _ in depth])
        truth_stamps = np.array([stamp for stamp, _ in truth])

        self.rgb_paths = [root / rest[0] for _, rest in rgb]
        self.depth_paths: list[Path | None] = []
        self.poses: list[np.ndarray | None] = []
        for stamp, _ in rgb:
            d = nearest_index(depth_stamps, stamp)
            self.depth_paths.append(root / depth[d][1][0] if d is not None else None)
            t = nearest_index(truth_stamps, stamp)
            self.poses.append(pose_matrix(truth[t][1]) if t is not None else None)

    def __len__(self) -> int:
        return len(self.rgb_paths)

    def frames_with_ground_truth(self) -> list[int]:
        return [
            i
            for i in range(len(self))
            if self.depth_paths[i] is not None and self.poses[i] is not None
        ]

    def video_path(self) -> Path:
        """Pack the colour frames into an .mp4 once and return its path."""
        path = self.root / "rgb.mp4"
        if path.exists():
            return path
        first = cv2.imread(str(self.rgb_paths[0]))
        height, width = first.shape[:2]
        writer = cv2.VideoWriter(
            str(path), cv2.VideoWriter_fourcc(*"mp4v"), VIDEO_FPS, (width, height)
        )
        if not writer.isOpened():
            raise RuntimeError(f"OpenCV could not open a video writer for {path}")
        for frame_path in self.rgb_paths:
            writer.write(cv2.imread(str(frame_path)))
        writer.release()
        return path

    def depth_m(self, index: int) -> np.ndarray:
        raw = cv2.imread(str(self.depth_paths[index]), cv2.IMREAD_UNCHANGED)
        return raw.astype(np.float32) / DEPTH_UNITS_PER_METRE


def read_video_frames(path: Path, indices: list[int]) -> list[np.ndarray]:
    """Decode the given frame numbers as RGB arrays."""
    wanted = set(indices)
    frames: dict[int, np.ndarray] = {}
    capture = cv2.VideoCapture(str(path))
    if not capture.isOpened():
        raise RuntimeError(f"OpenCV could not open {path}")
    # Seeking is not frame-exact for every codec, so walk the file in order.
    for i in range(max(indices) + 1):
        if not capture.grab():
            raise RuntimeError(f"{path} ended at frame {i}")
        if i in wanted:
            ok, bgr = capture.retrieve()
            if not ok:
                raise RuntimeError(f"Could not decode frame {i} of {path}")
            frames[i] = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    capture.release()
    return [frames[i] for i in indices]


def evenly_spaced(items: list[int], count: int) -> list[int]:
    picks = np.linspace(0, len(items) - 1, count).round().astype(int)
    return [items[i] for i in picks]


# --------------------------------------------------------------------------
# Model input and inference
# --------------------------------------------------------------------------


def crop_to_widescreen(frame: np.ndarray) -> np.ndarray:
    """Centre-crop to 16:9, the shape of phone video."""
    height, width = frame.shape[:2]
    new_height = round(width * 9 / 16)
    top = (height - new_height) // 2
    return frame[top : top + new_height]


def build_views(
    frames: list[np.ndarray],
    depths: list[np.ndarray] | None = None,
    intrinsics: np.ndarray | None = None,
    poses: list[np.ndarray] | None = None,
    inputs: str = "images",
) -> tuple[list[dict], list[np.ndarray], float | None]:
    """Resize frames the way MapAnything's own loader does.

    Ground-truth depth and the calibration go through the same resize and
    crop, so they stay aligned with the model's output. Returns the views, the
    resized depth maps and the true focal length at the model's resolution.
    """
    height, width = frames[0].shape[:2]
    target_size = find_closest_aspect_ratio(width / height, RESOLUTION_SET)
    norm = IMAGE_NORMALIZATION_DICT[NORM_TYPE]
    to_tensor = tvf.Compose(
        [tvf.ToTensor(), tvf.Normalize(mean=norm.mean, std=norm.std)]
    )

    views, resized_depths, focal_px = [], [], None
    for i, frame in enumerate(frames):
        extras = {}
        if depths is not None:
            extras["depthmap"] = depths[i]
        if intrinsics is not None:
            extras["intrinsics"] = intrinsics.copy()
        image, *rest = crop_resize_if_necessary(
            Image.fromarray(frame), resolution=target_size, **extras
        )
        view = dict(
            img=to_tensor(image)[None],
            true_shape=np.int32([image.size[::-1]]),
            idx=i,
            instance=str(i),
            data_norm_type=[NORM_TYPE],
        )
        if depths is not None:
            resized_depths.append(rest.pop(0))
        if intrinsics is not None:
            resized = np.asarray(rest.pop(0), dtype=np.float32)
            focal_px = float(resized[0, 0])
            if inputs in ("intrinsics", "poses"):
                view["intrinsics"] = torch.from_numpy(resized)[None]
        if inputs == "poses":
            view["camera_poses"] = torch.from_numpy(poses[i].astype(np.float32))[None]
            view["is_metric_scale"] = torch.tensor([True])
        views.append(view)
    return views, resized_depths, focal_px


def run_model(model, views: list[dict], minibatch_size: int | None):
    """Run inference; return predictions, seconds taken and peak VRAM in GiB."""
    torch.cuda.synchronize()
    torch.cuda.reset_peak_memory_stats()
    start = time.perf_counter()
    predictions = model.infer(
        views,
        memory_efficient_inference=True,
        minibatch_size=minibatch_size,
        use_amp=True,
        amp_dtype="bf16",
        apply_mask=True,
        mask_edges=True,
    )
    torch.cuda.synchronize()
    seconds = time.perf_counter() - start
    peak_gib = torch.cuda.max_memory_reserved() / 2**30
    return predictions, seconds, peak_gib


def free_gpu_memory() -> None:
    gc.collect()
    torch.cuda.empty_cache()


def environment(checkpoint: str) -> dict:
    gpu = torch.cuda.get_device_properties(0)
    return {
        "checkpoint": checkpoint,
        "mapanything": version("mapanything"),
        "torch": torch.__version__,
        "gpu": gpu.name,
        "gpu_memory_gib": round(gpu.total_memory / 2**30, 2),
    }


# --------------------------------------------------------------------------
# Accuracy
# --------------------------------------------------------------------------


def depth_metrics(
    predictions: list[dict], truth: list[np.ndarray], true_focal_px: float
) -> dict:
    """Compare predicted metric depth with sensor depth, pixel by pixel."""
    frame_ratios, predicted, measured = [], [], []
    for prediction, gt in zip(predictions, truth):
        depth = prediction["depth_z"][0, ..., 0].float().cpu().numpy()
        mask = prediction["mask"][0, ..., 0].cpu().numpy().astype(bool)
        valid = mask & (gt > MIN_GT_DEPTH_M) & (gt < MAX_GT_DEPTH_M)
        if valid.sum() < 1000:
            continue
        frame_ratios.append(float(np.median(depth[valid] / gt[valid])))
        predicted.append(depth[valid])
        measured.append(gt[valid])

    predicted = np.concatenate(predicted)
    measured = np.concatenate(measured)
    scale = float(np.median(predicted / measured))
    rel_error = np.abs(predicted - measured) / measured
    rel_error_rescaled = np.abs(predicted / scale - measured) / measured
    focal_ratios = [float(p["intrinsics"][0, 0, 0]) / true_focal_px for p in predictions]
    return {
        "frames_compared": len(frame_ratios),
        # Predicted distance / true distance: 0.80 means 20% too short.
        "scale_ratio": scale,
        "scale_ratio_per_frame_min": min(frame_ratios),
        "scale_ratio_per_frame_max": max(frame_ratios),
        "abs_rel_error": float(rel_error.mean()),
        # Error left once the overall scale is corrected, i.e. shape error.
        "abs_rel_error_after_rescale": float(rel_error_rescaled.mean()),
        # Predicted focal length / true focal length, per frame.
        "focal_ratio_median": float(np.median(focal_ratios)),
        "focal_ratio_min": min(focal_ratios),
        "focal_ratio_max": max(focal_ratios),
    }


def align(source: np.ndarray, target: np.ndarray, with_scale: bool):
    """Least-squares fit of target = s * R @ source + t (Umeyama, 1991)."""
    source_mean, target_mean = source.mean(axis=0), target.mean(axis=0)
    source_c, target_c = source - source_mean, target - target_mean
    covariance = target_c.T @ source_c / len(source)
    u, singular, vt = np.linalg.svd(covariance)
    flip = np.eye(3)
    if np.linalg.det(u) * np.linalg.det(vt) < 0:
        flip[2, 2] = -1
    rotation = u @ flip @ vt
    scale = 1.0
    if with_scale:
        scale = float(np.trace(np.diag(singular) @ flip) / source_c.var(axis=0).sum())
    translation = target_mean - scale * rotation @ source_mean
    return scale, rotation, translation


def trajectory_metrics(predictions: list[dict], truth: list[np.ndarray]) -> dict:
    """Compare predicted camera positions with the motion-capture positions."""
    predicted = np.stack(
        [p["cam_trans"][0].float().cpu().numpy().astype(np.float64) for p in predictions]
    )
    measured = np.stack([pose[:3, 3] for pose in truth])

    def rmse(with_scale: bool) -> tuple[float, float]:
        scale, rotation, translation = align(predicted, measured, with_scale)
        aligned = scale * predicted @ rotation.T + translation
        return scale, float(np.sqrt(((aligned - measured) ** 2).sum(axis=1).mean()))

    fitted_scale, error_rescaled = rmse(with_scale=True)
    _, error_metric = rmse(with_scale=False)
    return {
        "path_extent_m": float(np.linalg.norm(np.ptp(measured, axis=0))),
        # Same meaning as the depth scale_ratio: predicted length / true length.
        "scale_ratio": 1.0 / fitted_scale,
        # Position error using the model's own scale (rotation + shift only).
        "position_rmse_m": error_metric,
        "position_rmse_after_rescale_m": error_rescaled,
    }


def run_accuracy(args) -> None:
    sequence = Sequence(args.sequence)
    video = sequence.video_path()
    usable = sequence.frames_with_ground_truth()
    model = MapAnything.from_pretrained(args.checkpoint).to("cuda").eval()

    runs = []
    for inputs in args.inputs:
        for count in args.frames:
            indices = evenly_spaced(usable, count)
            poses = [sequence.poses[i] for i in indices]
            views, depths, focal_px = build_views(
                read_video_frames(video, indices),
                depths=[sequence.depth_m(i) for i in indices],
                intrinsics=sequence.intrinsics,
                poses=poses,
                inputs=inputs,
            )
            size_wh = [int(v) for v in views[0]["img"].shape[:1:-1]]
            predictions, seconds, peak_gib = run_model(model, views, args.minibatch)
            depth = depth_metrics(predictions, depths, focal_px)
            # With poses given as input, the output poses are not a prediction.
            trajectory = (
                None if inputs == "poses" else trajectory_metrics(predictions, poses)
            )
            runs.append(
                {
                    "inputs": inputs,
                    "frames": count,
                    "input_size_wh": size_wh,
                    "seconds": round(seconds, 1),
                    "peak_vram_gib": round(peak_gib, 2),
                    "depth": depth,
                    "trajectory": trajectory,
                }
            )
            line = (
                f"{inputs:10s} {count:3d} frames  depth scale {depth['scale_ratio']:.3f}"
                f" (per frame {depth['scale_ratio_per_frame_min']:.2f}"
                f" to {depth['scale_ratio_per_frame_max']:.2f})"
                f"  shape error {depth['abs_rel_error_after_rescale']:.3f}"
                f"  focal {depth['focal_ratio_median']:.2f}"
            )
            if trajectory:
                line += (
                    f"  path scale {trajectory['scale_ratio']:.3f}"
                    f"  position rmse {trajectory['position_rmse_m']:.2f} m"
                )
            print(f"{line}  {seconds:.0f} s", flush=True)
            del predictions, views
            free_gpu_memory()

    save(
        f"accuracy_{args.checkpoint.split('/')[-1]}_{sequence.name}.json",
        {
            "sequence": sequence.name,
            "environment": environment(args.checkpoint),
            "runs": runs,
        },
    )


# --------------------------------------------------------------------------
# Frame limit
# --------------------------------------------------------------------------


def run_limit(args) -> None:
    # On Windows the driver quietly spills into system RAM when VRAM runs out,
    # which is unusably slow. Capping PyTorch at the VRAM that is actually
    # free turns that into a clean out-of-memory error instead.
    free_bytes, total_bytes = torch.cuda.mem_get_info()
    budget_bytes = free_bytes - args.headroom_mib * 2**20
    torch.cuda.set_per_process_memory_fraction(budget_bytes / total_bytes)

    sequence = Sequence(args.sequence)
    video = sequence.video_path()
    every_frame = list(range(len(sequence)))
    model = MapAnything.from_pretrained(args.checkpoint).to("cuda").eval()
    model_gib = torch.cuda.memory_allocated() / 2**30

    def attempt(count: int) -> dict:
        frames = read_video_frames(video, evenly_spaced(every_frame, count))
        if args.widescreen:
            frames = [crop_to_widescreen(frame) for frame in frames]
        views, _, _ = build_views(frames)
        result = {
            "frames": count,
            "input_size_wh": [int(v) for v in views[0]["img"].shape[:1:-1]],
        }
        try:
            predictions, seconds, peak_gib = run_model(model, views, args.minibatch)
            result |= {
                "fits": True,
                "seconds": round(seconds, 1),
                "peak_vram_gib": round(peak_gib, 2),
            }
            del predictions
        except torch.OutOfMemoryError:
            result["fits"] = False
        del views
        free_gpu_memory()
        print(json.dumps(result), flush=True)
        return result

    runs = []
    largest_ok, smallest_failed = 0, None
    for count in args.frames:
        if count > len(sequence):
            break
        run = attempt(count)
        runs.append(run)
        if not run["fits"]:
            smallest_failed = count
            break
        largest_ok = count
        if run["seconds"] > args.max_seconds:
            break

    # Narrow the gap between the last run that fitted and the first that did not.
    while smallest_failed and smallest_failed - largest_ok > max(2, largest_ok // 20):
        middle = (largest_ok + smallest_failed) // 2
        run = attempt(middle)
        runs.append(run)
        if run["fits"]:
            largest_ok = middle
        else:
            smallest_failed = middle

    shape = "16x9" if args.widescreen else "4x3"
    minibatch = f"minibatch{args.minibatch}" if args.minibatch else "adaptive"
    save(
        f"limit_{shape}_{minibatch}_{sequence.name}.json",
        {
            "sequence": sequence.name,
            "environment": environment(args.checkpoint),
            "vram_budget_gib": round(budget_bytes / 2**30, 2),
            "model_vram_gib": round(model_gib, 2),
            "minibatch_size": args.minibatch or "adaptive",
            "largest_frame_count_that_fits": largest_ok,
            "smallest_frame_count_that_fails": smallest_failed,
            "runs": sorted(runs, key=lambda run: run["frames"]),
        },
    )


def save(name: str, payload: dict) -> None:
    RESULTS_DIR.mkdir(exist_ok=True)
    path = RESULTS_DIR / name
    path.write_text(json.dumps(payload, indent=2) + "\n")
    print(f"Saved {path}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    commands = parser.add_subparsers(dest="command", required=True)

    accuracy = commands.add_parser("accuracy", help="scale error against ground truth")
    accuracy.add_argument("--frames", type=int, nargs="+", default=[20, 40, 60, 80])
    accuracy.add_argument(
        "--inputs", nargs="+", choices=INPUT_MODES, default=list(INPUT_MODES)
    )
    accuracy.set_defaults(run=run_accuracy)

    limit = commands.add_parser("limit", help="how many frames fit in VRAM")
    limit.add_argument(
        "--frames",
        type=int,
        nargs="+",
        default=[20, 40, 60, 80, 100, 150, 200, 300, 400, 600, 800, 1000],
    )
    limit.add_argument("--widescreen", action="store_true", help="crop frames to 16:9")
    limit.add_argument("--headroom-mib", type=int, default=256)
    limit.add_argument(
        "--max-seconds",
        type=float,
        default=600,
        help="stop trying more frames once one run takes longer than this",
    )
    limit.set_defaults(run=run_limit)

    for command in (accuracy, limit):
        command.add_argument("--sequence", type=Path, required=True)
        command.add_argument("--checkpoint", default=DEFAULT_CHECKPOINT)
        command.add_argument(
            "--minibatch",
            type=int,
            default=None,
            help="dense-head minibatch size; default lets MapAnything choose",
        )

    args = parser.parse_args()
    if not torch.cuda.is_available():
        raise SystemExit("This benchmark needs a CUDA GPU.")
    args.run(args)


if __name__ == "__main__":
    main()
