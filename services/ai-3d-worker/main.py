import logging
import os
import tempfile
import threading
import time
from collections.abc import AsyncIterator
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from dataclasses import dataclass
from pathlib import Path
from typing import Literal
from uuid import uuid4

import uvicorn
from fastapi import FastAPI, HTTPException, UploadFile, status
from pydantic import BaseModel, HttpUrl

from room_geometry import RoomGeometryError
from room_reconstruction import RoomReconstructionError, measure_room_video
from wall_segmentation import (
    WallSegmentationError,
    segment_wall_photo,
    warmup_wall_model,
)

# Where finished models are published. Override per environment.
OUTPUT_BASE_URL = os.environ.get(
    "GLB_OUTPUT_BASE_URL", "https://example.com/output"
).rstrip("/")

MAX_VIDEO_BYTES = int(os.environ.get("MAX_VIDEO_MB", "500")) * 2**20
MAX_PHOTO_BYTES = int(os.environ.get("MAX_PHOTO_MB", "25")) * 2**20
UPLOAD_CHUNK_BYTES = 2**20
VIDEO_SUFFIXES = {".mp4", ".mov", ".m4v", ".3gp", ".webm", ".mkv"}
PHOTO_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp"}
# Finished jobs are forgotten after this long, so polling must happen sooner.
JOB_TTL_S = 3600
# Starlette renamed its constants for these two. The old names now warn, and
# the new ones are missing from the older versions requirements.txt allows.
HTTP_413_TOO_LARGE = 413
HTTP_422_UNPROCESSABLE = 422

logger = logging.getLogger("ai-3d-worker")


@asynccontextmanager
async def _lifespan(_app: FastAPI) -> AsyncIterator[None]:
    # Load before the server accepts requests, so the first phone photo does
    # not wait for the checkpoint. OneFormer and MapAnything still take turns
    # on the GPU once requests start.
    logger.info("Loading OneFormer for wall segmentation")
    warmup_wall_model()
    logger.info("OneFormer is ready")
    yield


app = FastAPI(title="AI 3D Worker", lifespan=_lifespan)


class Generate3DRequest(BaseModel):
    # HttpUrl rejects anything that is not a well-formed http(s) URL.
    product_image_url: HttpUrl


class Generate3DResponse(BaseModel):
    task_id: str
    task_status: Literal["processing", "completed", "failed"]
    glb_output_url: str


class WallSize(BaseModel):
    width_m: float
    height_m: float
    area_sqm: float


class FloorSize(BaseModel):
    width_m: float
    length_m: float
    area_sqm: float


class RoomMeasurement(BaseModel):
    """Same shape as `RoomMeasurement` in packages/shared-types. Areas are
    raw: the app adds the waste margin when it quotes and bills."""

    walls: list[WallSize]
    wall_area_sqm: float
    floor: FloorSize
    ceiling_height_m: float


class MeasureRoomJob(BaseModel):
    job_id: str
    status: Literal["processing", "completed", "failed"]
    # Set once status is "completed".
    result: RoomMeasurement | None = None
    # Set once status is "failed"; safe to show to the user.
    error: str | None = None


class Point(BaseModel):
    x: float
    y: float


class WallOutline(BaseModel):
    # The value this wall's pixels have in `labels_b64`; the first wall is 1.
    id: int
    # Top-left, top-right, bottom-right, bottom-left, as fractions of the
    # image's width and height. A corner that is out of the photo's view lies
    # outside 0..1.
    corners: list[Point]
    # Share of the image's pixels that belong to this wall.
    area_fraction: float


class WallSegmentation(BaseModel):
    """Same shape as `WallSegmentation` in packages/shared-types. All three
    maps are base64 of `width * height` bytes, one per pixel, rows top to
    bottom."""

    width: int
    height: int
    # 0 where there is no wall, otherwise the `id` of the wall.
    labels_b64: str
    # The photo's brightness relative to the wall's usual brightness:
    # 128 is unchanged, lower is shadow, higher is light.
    shading_b64: str
    # 255 on wall interior, 0 on wood and occluders, a 1 px ramp on the rim.
    coverage_b64: str
    # Ordered left to right.
    walls: list[WallOutline]


@dataclass
class _Job:
    status: Literal["processing", "completed", "failed"] = "processing"
    result: dict | None = None
    error: str | None = None
    finished_at: float | None = None


_jobs: dict[str, _Job] = {}
_jobs_lock = threading.Lock()
# One GPU, so measurements run one at a time; later uploads wait in the queue.
_measure_queue = ThreadPoolExecutor(max_workers=1, thread_name_prefix="measure")
# Photos get their own queue so decoding is not stuck behind a room video.
# GPU inference still takes turns with measurement: `gpu.gpu_lock` is held
# for OneFormer and for MapAnything, and the idle model is moved to CPU.
_segment_queue = ThreadPoolExecutor(max_workers=1, thread_name_prefix="segment")


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/generate-3d", response_model=Generate3DResponse)
def generate_3d(request: Generate3DRequest) -> Generate3DResponse:
    # Stub: no model is generated yet. The output URL is derived from a fresh
    # task id, never from the caller-supplied image URL.
    task_id = uuid4().hex
    return Generate3DResponse(
        task_id=task_id,
        task_status="processing",
        glb_output_url=f"{OUTPUT_BASE_URL}/{task_id}.glb",
    )


@app.post(
    "/measure-room",
    response_model=MeasureRoomJob,
    status_code=status.HTTP_202_ACCEPTED,
)
def start_room_measurement(video: UploadFile) -> MeasureRoomJob:
    """Accept a room video and start measuring it; poll the returned job."""
    video_path = _save_upload(
        video,
        what="video",
        suffixes=VIDEO_SUFFIXES,
        default_suffix=".mp4",
        max_bytes=MAX_VIDEO_BYTES,
    )
    job_id = uuid4().hex
    with _jobs_lock:
        _forget_old_jobs()
        _jobs[job_id] = _Job()
    _measure_queue.submit(_run_measurement, job_id, video_path)
    return MeasureRoomJob(job_id=job_id, status="processing")


@app.get("/measure-room/{job_id}", response_model=MeasureRoomJob)
def get_room_measurement(job_id: str) -> MeasureRoomJob:
    with _jobs_lock:
        job = _jobs.get(job_id)
        if job is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Unknown job id.")
        return MeasureRoomJob(
            job_id=job_id, status=job.status, result=job.result, error=job.error
        )


@app.post("/segment-wall", response_model=WallSegmentation)
def segment_wall(photo: UploadFile) -> WallSegmentation:
    """Find the walls in a photo of a room. Answers once they are found."""
    photo_path = _save_upload(
        photo,
        what="photo",
        suffixes=PHOTO_SUFFIXES,
        default_suffix=".jpg",
        max_bytes=MAX_PHOTO_BYTES,
    )
    try:
        # Waiting here keeps the photo on disk until the queue is done with it.
        found = _segment_queue.submit(segment_wall_photo, photo_path).result()
    except WallSegmentationError as exc:
        raise HTTPException(HTTP_422_UNPROCESSABLE, str(exc)) from exc
    except Exception as exc:
        logger.exception("Wall segmentation failed")
        raise HTTPException(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            "The walls could not be found. Please try again.",
        ) from exc
    finally:
        photo_path.unlink(missing_ok=True)
    return WallSegmentation.model_validate(found.to_dict())


def _save_upload(
    upload: UploadFile,
    *,
    what: str,
    suffixes: set[str],
    default_suffix: str,
    max_bytes: int,
) -> Path:
    """Write an uploaded `what` ("video" or "photo") to a temporary file.

    The suffix only has to be one the decoder accepts; whether the bytes
    really are a video or a photo is found out when they are decoded.
    """
    suffix = Path(upload.filename or "").suffix.lower()
    if suffix not in suffixes:
        suffix = default_suffix
    fd, name = tempfile.mkstemp(prefix=f"room-{what}-", suffix=suffix)
    path = Path(name)
    size = 0
    try:
        with os.fdopen(fd, "wb") as out:
            while chunk := upload.file.read(UPLOAD_CHUNK_BYTES):
                size += len(chunk)
                if size > max_bytes:
                    raise HTTPException(
                        HTTP_413_TOO_LARGE,
                        f"{what.capitalize()} is larger than {max_bytes // 2**20} MB.",
                    )
                out.write(chunk)
    except BaseException:
        path.unlink(missing_ok=True)
        raise
    if size == 0:
        path.unlink(missing_ok=True)
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"The {what} is empty.")
    return path


def _run_measurement(job_id: str, video_path: Path) -> None:
    result, error = None, None
    try:
        result = measure_room_video(video_path).to_dict()
    except (RoomGeometryError, RoomReconstructionError) as exc:
        error = str(exc)
    except Exception:
        logger.exception("Room measurement %s failed", job_id)
        error = "The room could not be measured. Please try again."
    finally:
        video_path.unlink(missing_ok=True)
    with _jobs_lock:
        job = _jobs.get(job_id)
        if job is not None:
            job.status = "failed" if error else "completed"
            job.result, job.error = result, error
            job.finished_at = time.monotonic()


def _forget_old_jobs() -> None:
    cutoff = time.monotonic() - JOB_TTL_S
    for job_id in [
        job_id
        for job_id, job in _jobs.items()
        if job.finished_at is not None and job.finished_at < cutoff
    ]:
        del _jobs[job_id]


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", "8000")))
