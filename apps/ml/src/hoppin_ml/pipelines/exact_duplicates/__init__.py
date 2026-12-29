"""Plug-and-play exact duplicate file detection pipeline."""

from .constants import (
    CHUNK_SIZE_BYTES,
    DISCARD_JOB_KIND,
    HASH_DEADLINE_SECONDS,
    JOB_KIND,
    MAX_JOB_ATTEMPTS,
)
from .file_hash import compute_sha256

__all__ = [
    "CHUNK_SIZE_BYTES",
    "DISCARD_JOB_KIND",
    "HASH_DEADLINE_SECONDS",
    "JOB_KIND",
    "MAX_JOB_ATTEMPTS",
    "compute_sha256",
]
