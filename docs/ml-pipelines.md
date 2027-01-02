# Media processing plan

The [original ML brief](https://docs.google.com/document/d/1u7mktx8-0XoKqb48FLRzFpSGtoLbH1s2TC3hvXfA2ZY/edit?tab=t.0#heading=h.p7xh5v3b78dn) proposes five features. Exact duplicate processing and lightweight similarity hints are enabled. The following plan is self-contained for contributors without access to the brief.

| Feature | Inputs and approach | Output and evaluation |
| --- | --- | --- |
| Exact duplicates | Stream original bytes, validate byte count and compute SHA-256 in Python. | Reuse a verified object in the same room. Test renamed files, concurrent uploads and retries. |
| Similar photos | Decode with Pillow, use ImageHash aHash and dHash distances. Benchmark pHash and a simple threshold before training a scikit-learn Decision Tree. | Flag candidates for review. Track precision, recall and false positives on visually similar originals. Never auto-delete near matches. |
| Document groups | Extract PDF, DOCX and plain text with pypdf and python-docx. Normalize text, fit one TF-IDF vocabulary per comparison set and score cosine similarity. | Group overlapping documents within a room. Check empty scans, formatting edits, boilerplate and invalid files. Keep OCR separate. |
| Face groups | With permission, detect and align faces using OpenCV YuNet and encode each face once with pretrained SFace. Group room-specific embeddings using DBSCAN with calibrated cosine distance. | Anonymous clusters plus ungrouped faces. Measure false merges and splits. Do not infer names or match across rooms. |
| Find my photos | Validate one face in a transient selfie. Use the same model version, compare with permitted face embeddings and discard the query. | Return authorized asset IDs above a calibrated threshold. Evaluate false matches and missed matches. Clustering is optional. |

### Development

Use `uv sync --project apps/ml --locked --extra models` to install optional libraries. Use the same extra when running experiments. The default container excludes model dependencies and weights. Extend the worker build only when a tested pipeline needs them.

Separate model training from inference. Only the proposed image classifier needs custom supervised training. Start with synthetic variations of licensed originals. Split by original image before generating pairs to prevent leakage. Include hard negatives and report the data split, thresholds, seed, library versions and metrics. See [training guidance](../apps/ml/training/README.md).

### Adding a pipeline

1. Define the job kind, input policy, CPU, memory and time limits, result format and deletion behavior. Decide how retries identify the same input and model version.
2. Implement a pure function in pipelines and synthetic tests. Add a reviewed Drizzle migration for durable output if necessary.
3. Add a worker path with room scope, state checks and explicit consent where required. Batch room-wide recomputations. Keep unrelated work out of the SHA-256 task.
4. Add authenticated operations in FastAPI only if callers need them, regenerate contracts and test end to end. Cover withdrawal of consent during execution.

Exclude video and audio from image or text inference until their own pipelines and duration limits are defined. All file types can use exact hashing.

## Current review baseline

After a successful room-local hash, an organize job inspects eligible images and documents. Exact copies share a physical object. A suggestion never removes a logical entry. The worker compares against up to 200 previously processed objects in the same room and stores one candidate. Only the current job attempt in an active room can publish results.

- Pillow limits images to 20 megapixels. A 480-pixel WebP thumbnail, 64-bit horizontal difference hash and mean RGB are derived locally. At most seven changed bits and a summed channel difference under 88 produce a suggestion.
- Text and PDF extraction considers up to 64,000 characters and 4,000 words. The PDF reader skips encrypted files and PDFs above 6 MiB and reads at most six pages. At least eight words are needed. A Jaccard overlap of 0.58 on up to 512 hashed word triples qualifies. Scans without text, DOCX and video similarity are outside this baseline.
- Parsing runs in a child without service credentials in its environment, with a ten-second timeout and Linux limits of 512 MiB address space and six CPU seconds. A failed analysis leaves the original available.
- The small regression fixture includes two exact copies, two edits and two unrelated controls. Byte equality classifies four of six as expected and the hints classify six. This only validates the fixtures. Measure precision and recall on representative data before choosing production thresholds.
