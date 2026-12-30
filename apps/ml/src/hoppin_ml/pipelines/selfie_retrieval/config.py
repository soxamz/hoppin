"""Configuration contracts for the shared face models.

This module describes required inputs but does not download models, read
environment variables, or change application configuration. Model files are
deployment-owned artifacts and must remain outside Git.
"""

from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True, slots=True)
class FaceModelPaths:
    """Filesystem locations for the YuNet and SFace model artifacts."""

    yunet: Path
    sface: Path


@dataclass(frozen=True, slots=True)
class FaceModelConfig:
    """Versioned model settings shared by face grouping and retrieval."""

    paths: FaceModelPaths
    model_id: str
    embedding_dimensions: int = 128

    def validate(self) -> None:
        """Reject incomplete model contracts before a pipeline is started."""
        if not self.model_id.strip():
            raise ValueError("model_id must not be empty")
        if self.embedding_dimensions <= 0:
            raise ValueError("embedding_dimensions must be positive")


EXTERNAL_MODEL_REQUIREMENTS = (
    "YuNet and SFace model files must be supplied by deployment, kept outside "
    "Git, and documented with provenance, license, version, and checksum."
)
