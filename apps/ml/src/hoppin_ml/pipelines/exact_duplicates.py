import hashlib
from time import monotonic
from typing import BinaryIO


def fingerprint(stream: BinaryIO, size: int, *, deadline: float | None = None) -> str:
    """Read a bounded amount per iteration, rejecting changed uploads."""
    digest = hashlib.sha256()
    remaining = size
    while block := stream.read(1024 * 1024):
        if deadline is not None and monotonic() >= deadline:
            raise TimeoutError("Fingerprint processing exceeded its deadline")
        remaining -= len(block)
        if remaining < 0:
            raise ValueError("Object larger than declared")
        digest.update(block)
    if remaining:
        raise ValueError("Incomplete object")
    return digest.hexdigest()
