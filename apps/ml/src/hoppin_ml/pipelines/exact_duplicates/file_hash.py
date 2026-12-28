import hashlib
from time import monotonic
from typing import BinaryIO

from .constants import CHUNK_SIZE_BYTES


def compute_sha256(
    file_stream: BinaryIO, expected_size_bytes: int, *, deadline: float | None = None
) -> str:
    """Read a bounded amount per iteration, rejecting changed uploads."""
    hasher = hashlib.sha256()
    bytes_remaining = expected_size_bytes
    while chunk := file_stream.read(CHUNK_SIZE_BYTES):
        if deadline is not None and monotonic() >= deadline:
            raise TimeoutError("Fingerprint processing exceeded its deadline")
        bytes_remaining -= len(chunk)
        if bytes_remaining < 0:
            raise ValueError("Object larger than declared")
        hasher.update(chunk)
    if bytes_remaining:
        raise ValueError("Incomplete object")
    return hasher.hexdigest()
