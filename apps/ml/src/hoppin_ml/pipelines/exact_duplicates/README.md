# Exact Duplicate Detection Pipeline

Self-contained, room-scoped exact duplicate detection using streaming SHA-256 hashing.

## Files

- `constants.py`: Job kinds (`sha256`, `discard_duplicate`), chunk size (1 MiB), hashing deadline (240s), and retry limit (3).
- `file_hash.py`: Pure `compute_sha256(file_stream, expected_size_bytes, *, deadline=None)` function that hashes a byte stream in bounded chunks and rejects size mismatches or timeouts.
- `__init__.py`: Public entrypoint exporting `compute_sha256` and pipeline constants.

## How It Plugs Into the Worker

1. `tasks.claim_next()` atomically claims a `queued` job with `kind = JOB_KIND` (`sha256`) for an active room.
2. `tasks.process_exact_duplicate_job()` streams `rooms/{room_id}/objects/{object_id}/original` from Neon Object Storage through `compute_sha256()`.
3. Under a short room row lock (`FOR UPDATE`), `tasks.process_exact_duplicate_job()` checks `asset_objects` for an existing `(room_id, sha256)`:
   - **Duplicate found:** Repoints `assets.object_id` to the canonical object and marks the job `kind = DISCARD_JOB_KIND` (`discard_duplicate`) so `tasks.maintain()` deletes the redundant S3 object and `asset_objects` row.
   - **Unique file:** Stores `sha256` on `asset_objects`.

## Verification

```sh
bun run ml:check
```
