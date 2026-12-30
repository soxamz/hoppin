"""Small value objects shared by selfie-retrieval adapters."""

from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True, slots=True)
class FaceEmbedding:
    """A normalized face embedding produced by the shared face pipeline."""

    room_id: UUID
    object_id: UUID | None
    model: str
    values: tuple[float, ...]


@dataclass(frozen=True, slots=True)
class FaceMatch:
    """A ranked room-local match returned by a retrieval adapter."""

    object_id: UUID
    similarity: float
