from uuid import uuid4

from mocks_selfie_face_pipeline import MockFacePipeline

from hoppin_ml.pipelines.selfie_retrieval import SharedFacePipelineAdapter


def test_adapter_delegates_to_test_pipeline() -> None:
    room_id = uuid4()
    pipeline = MockFacePipeline(room_id=room_id, values=(1.0, 0.0))

    embedding = SharedFacePipelineAdapter(pipeline).embed_selfie(b"synthetic selfie")

    assert embedding.room_id == room_id
    assert embedding.object_id is None
    assert embedding.model == "mock-yunet-sface"
    assert embedding.values == (1.0, 0.0)
