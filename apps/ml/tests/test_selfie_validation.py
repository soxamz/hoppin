import pytest

from hoppin_ml.pipelines.selfie_retrieval import (
    SingleFaceValidationError,
    validate_single_face,
)


def test_single_face_is_accepted() -> None:
    validate_single_face(1)


@pytest.mark.parametrize("face_count", [0, 2, 3])
def test_zero_or_multiple_faces_are_rejected(face_count: int) -> None:
    with pytest.raises(SingleFaceValidationError):
        validate_single_face(face_count)


def test_negative_face_count_is_invalid() -> None:
    with pytest.raises(ValueError, match="negative"):
        validate_single_face(-1)
