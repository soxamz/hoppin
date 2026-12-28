# Python service

Read the [root guide](../../AGENTS.md), [internal contract](../../docs/api.md) and [ML plan](../../docs/ml-pipelines.md).

- Python 3.12, uv, Ruff and pytest. Work in `src/hoppin_ml`. Keep import of `main:app` independent of secrets and external services so schema export runs offline.
- `main.py` accepts authenticated internal requests. `tasks.py` owns claims, retries, cleanup and SQL writes. Pure algorithms belong in `pipelines/` and take streams or typed values. Keep training code in `training/`.
- Pass job UUIDs to Celery. Resolve room and object from PostgreSQL. Never accept an arbitrary URL, path or SQL expression from a caller. Use parameterized SQL and close connections before processing bytes.
- Operations must tolerate duplicate delivery. Persist results only for the current attempt and a still-active room. Schedule periodic work through one Beat instance. No second migration framework.
- Never log file contents, credentials, embeddings or private media. No real datasets, learned weights or notebook output in Git. Check model provenance and license before loading it.
- Run `bun run ml:check` and regenerate contracts if HTTP models change. New pipelines need synthetic examples, resource limits and tests for malformed files, repeated requests and expired rooms.
