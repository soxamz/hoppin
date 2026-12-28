import json
from pathlib import Path

from hoppin_ml.main import app

target = (
    Path(__file__).resolve().parents[3] / "packages/contracts/generated/openapi.json"
)
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(
    json.dumps(app.openapi(), sort_keys=True, indent=2) + "\n",
    encoding="utf8",
    newline="\n",
)
