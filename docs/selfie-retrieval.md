# Selfie-based photo retrieval

Feature 5 accepts a transient selfie, obtains one face embedding from the
shared YuNet → alignment → SFace pipeline, and later compares it only with
embeddings authorized for the same room. It does not implement face grouping.

## Status

Implemented:

- Public `FacePipeline` and `FaceRepository` contracts.
- Model path/version contracts and bounded image loading.
- A delegating adapter for the shared face-processing pipeline.
- An isolated test-only mock for adapter development without model weights.
- A detector-agnostic policy requiring exactly one selfie face.

Planned:

- The production YuNet/SFace implementation supplied by the shared pipeline
  owner.
- PostgreSQL/pgvector retrieval and authorization integration.
- Consent, revocation, and deletion enforcement at the application boundary.

## Integration contract

`SharedFacePipelineAdapter` receives an implementation of `FacePipeline` and
delegates `embed_selfie(image)`. The result is a normalized `FaceEmbedding`
with a room ID, model identifier, and 128-dimensional values. Feature 5 must
inject the production shared implementation; test doubles belong only in test
code and are never selected by runtime configuration.

The mock in `apps/ml/tests/mocks_selfie_face_pipeline.py` is deliberately kept
outside the production package and returns synthetic values only.

`validate_single_face` rejects zero or multiple detector results and accepts
exactly one. It consumes the shared detector’s count; it does not perform face
detection itself.

## Configuration and privacy

YuNet and SFace model paths, versions, licenses, and checksums are deployment
requirements. Model files stay outside Git. Query selfies and query embeddings
are transient and must not be persisted. All repository lookups must be
scoped to an authorized, active room and the selected model version.

## Testing and limitations

Run `bun run ml:check` from the repository root. Current tests can use an
isolated mock because model weights are not part of the repository. Production
accuracy, threshold calibration, consent workflows, and room authorization
remain integration dependencies.
