import hashlib
from typing import BinaryIO


def fingerprint(stream: BinaryIO, size: int) -> str:
    """Read a bounded amount per iteration, rejecting changed uploads."""
    digest = hashlib.sha256()
    remaining = size
    while block := stream.read(1024 * 1024):
        remaining -= len(block)
        if remaining < 0:
            raise ValueError("Object larger than declared")
        digest.update(block)
    if remaining:
        raise ValueError("Incomplete object")
    return digest.hexdigest()
