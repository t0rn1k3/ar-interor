"""OneFormer load and one semantic pass on CUDA.

Geometry tests never import the wall model. This file does, and is skipped
unless a CUDA GPU and the checkpoint are both available.

Run from services/ai-3d-worker:  .venv\\Scripts\\python -m unittest
"""

import unittest

import numpy as np


def _cuda_and_checkpoint_ready() -> bool:
    try:
        import torch
        from huggingface_hub import try_to_load_from_cache
    except ImportError:
        return False
    if not torch.cuda.is_available():
        return False
    from wall_segmentation import MODEL_NAME

    cached = try_to_load_from_cache(MODEL_NAME, "config.json")
    return isinstance(cached, str)


@unittest.skipUnless(
    _cuda_and_checkpoint_ready(),
    "CUDA and the OneFormer checkpoint are required",
)
class OneFormerSmokeTest(unittest.TestCase):
    def test_semantic_wall_mask_matches_requested_size(self):
        from wall_segmentation import predict_wall_mask

        rgb = np.full((480, 640, 3), 180, dtype=np.uint8)
        size = (384, 512)
        mask = predict_wall_mask(rgb, size)
        self.assertEqual(mask.shape, size)
        self.assertEqual(mask.dtype, np.bool_)
