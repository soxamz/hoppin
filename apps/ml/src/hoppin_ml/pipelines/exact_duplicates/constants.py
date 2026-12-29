"""Configuration constants for the exact duplicate detection pipeline."""

JOB_KIND = "sha256"
DISCARD_JOB_KIND = "discard_duplicate"
CHUNK_SIZE_BYTES = 1024 * 1024  # 1 MiB
HASH_DEADLINE_SECONDS = 240
MAX_JOB_ATTEMPTS = 3
