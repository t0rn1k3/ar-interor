"""Shared GPU access for wall finding and room measurement.

The laptop GPU cannot run OneFormer and MapAnything at the same time.
Callers take `gpu_lock` before moving a model or running inference.
"""

from __future__ import annotations

import threading

# Held for the whole of one model's GPU work, including moving the other
# model off the card. Wall requests and measurements wait here, not on
# each other's CPU work.
gpu_lock = threading.Lock()


def cuda_available() -> bool:
    try:
        import torch
    except ImportError:
        return False
    return bool(torch.cuda.is_available())


def free_vram_bytes() -> int:
    """Bytes the driver reports as free, or 0 when there is no CUDA GPU."""
    import torch

    if not torch.cuda.is_available():
        return 0
    free, _total = torch.cuda.mem_get_info()
    return int(free)


def empty_cuda_cache() -> None:
    import torch

    if torch.cuda.is_available():
        torch.cuda.empty_cache()


def model_device_type(model) -> str | None:
    """`"cuda"`, `"cpu"`, or None if `model` has no parameters."""
    try:
        return next(model.parameters()).device.type
    except StopIteration:
        return None
