"""Test-only face pipeline double; never import this from production code."""

from uuid import UUID

from hoppin_ml.pipelines.selfie_retrieval import FaceEmbedding


class MockFacePipeline:
    """Return a deterministic embedding without model files or image IO."""

    def __init__(self, *, room_id: UUID, values: tuple[float, ...]):
        self.room_id = room_id
        self.values = values

    def embed_selfie(self, image: bytes) -> FaceEmbedding:
        if not image:
            raise ValueError("mock selfie input is empty")
        return FaceEmbedding(
            room_id=self.room_id,
            object_id=None,
            model="mock-yunet-sface",
            values=self.values,
        )
