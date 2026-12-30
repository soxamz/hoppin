"""Protocols separating Feature 5 from shared processing and persistence."""

from collections.abc import Sequence
from pathlib import Path
from typing import Protocol
from uuid import UUID

from .types import FaceEmbedding, FaceMatch


class FacePipeline(Protocol):
    """Shared face detection/alignment/embedding pipeline contract.

    The implementation is intentionally owned outside Feature 5. Tests may
    provide an isolated mock until Feature 4 exposes its production adapter.
    """

    def embed_selfie(self, image: bytes | Path) -> FaceEmbedding:
        """Create exactly one query embedding from a selfie."""


class FaceRepository(Protocol):
    """Room-scoped embedding access used by the retrieval service."""

    def find_matches(
        self,
        room_id: UUID,
        query: FaceEmbedding,
        *,
        threshold: float,
    ) -> Sequence[FaceMatch]:
        """Return matching assets from the authorized room only."""
