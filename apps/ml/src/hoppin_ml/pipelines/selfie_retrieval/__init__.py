"""Public interfaces for room-scoped selfie photo retrieval.

Face detection and embedding generation are deliberately supplied by an
adapter. This keeps the feature compatible with the shared face pipeline
planned for face grouping without taking ownership of that pipeline.
"""

from .adapter import SharedFacePipelineAdapter
from .config import FaceModelConfig, FaceModelPaths
from .interfaces import FacePipeline, FaceRepository
from .types import FaceEmbedding, FaceMatch
from .validation import (
    ImageLimits,
    ImageValidationError,
    SingleFaceValidationError,
    load_image,
    validate_single_face,
)

__all__ = [
    "FaceEmbedding",
    "FaceModelConfig",
    "FaceModelPaths",
    "FaceMatch",
    "FacePipeline",
    "FaceRepository",
    "SharedFacePipelineAdapter",
    "ImageLimits",
    "ImageValidationError",
    "SingleFaceValidationError",
    "load_image",
    "validate_single_face",
]
