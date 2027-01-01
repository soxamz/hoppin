"""Adapter boundary for the shared face-processing pipeline."""

from pathlib import Path

from .interfaces import FacePipeline
from .types import FaceEmbedding


class SharedFacePipelineAdapter:
    """Delegate selfie embedding to the pipeline shared with face grouping.

    Feature 5 owns this adapter, not YuNet detection, alignment, or SFace
    inference. A production caller must inject the approved shared pipeline.
    """

    def __init__(self, pipeline: FacePipeline):
        self._pipeline = pipeline

    def embed_selfie(self, image: bytes | Path) -> FaceEmbedding:
        """Create one transient query embedding through the shared pipeline."""
        return self._pipeline.embed_selfie(image)
