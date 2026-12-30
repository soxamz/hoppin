"""Bounded input loading for transient selfie images."""

from dataclasses import dataclass


class ImageValidationError(ValueError):
    """The selfie is missing, too large, malformed, or outside policy."""


@dataclass(frozen=True, slots=True)
class ImageLimits:
    """Resource limits applied before decoding an uploaded image."""

    max_bytes: int = 10 * 1024 * 1024
    max_width: int = 8_192
    max_height: int = 8_192

    def validate(self) -> None:
        if min(self.max_bytes, self.max_width, self.max_height) <= 0:
            raise ValueError("image limits must be positive")


def load_image(data: bytes, *, limits: ImageLimits | None = None):
    """Decode bounded image bytes with OpenCV and return a BGR image.

    The bytes are caller-owned and are not written to disk. OpenCV remains an
    optional model dependency, so it is imported only when decoding is used.
    """
    policy = limits or ImageLimits()
    policy.validate()
    if not data:
        raise ImageValidationError("image is empty")
    if len(data) > policy.max_bytes:
        raise ImageValidationError("image exceeds the byte limit")

    try:
        import cv2
        import numpy as np
    except ImportError as error:
        raise RuntimeError("OpenCV and NumPy are required to decode images") from error

    image = cv2.imdecode(np.frombuffer(data, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise ImageValidationError("image could not be decoded")
    height, width = image.shape[:2]
    if width > policy.max_width or height > policy.max_height:
        raise ImageValidationError("image dimensions exceed the limit")
    return image
