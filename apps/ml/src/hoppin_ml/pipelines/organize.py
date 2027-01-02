"""Local-only, bounded review hints. This module never reads identity or credentials."""

import base64
import io
import json
import re
import sys
from hashlib import blake2s


def profile(mime: str, data: bytes):
    if mime.startswith("image/"):
        from PIL import Image, ImageOps

        Image.MAX_IMAGE_PIXELS = 20000000
        with Image.open(io.BytesIO(data), formats=("JPEG", "PNG", "WEBP")) as im:
            if im.width * im.height > 20000000:
                return {}
            im.thumbnail((480, 480))
            image = ImageOps.exif_transpose(im).convert("RGB")
            out = io.BytesIO()
            image.save(out, format="WEBP", quality=77)
            pixels = image.convert("L").resize((9, 8)).tobytes()
            samples = [i for i in range(72) if i % 9 != 8]
            bits = sum((pixels[i] > pixels[i + 1]) << n for n, i in enumerate(samples))
            thumb = base64.b64encode(out.getvalue()).decode()
            return {
                "thumb": thumb,
                "features": {
                    "bits": str(bits),
                    "color": list(image.resize((1, 1)).getpixel((0, 0))),
                },
            }
    if mime == "application/pdf":
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            return {}
        text = " ".join(page.extract_text()[:16000] for page in reader.pages[:6])
    elif mime.startswith("text/"):
        text = data.decode("utf-8")
    else:
        return {}
    words = re.findall(r"\w+", text[:64000].casefold())[:4000]
    if len(words) < 8:
        return {}
    triples = {" ".join(words[i : i + 3]) for i in range(len(words) - 2)}
    keys = sorted(blake2s(s.encode(), digest_size=8).hexdigest() for s in triples)
    return {"features": {"tokens": keys[:512]}}


def similarity(left, right):
    if "bits" in left and "bits" in right:
        distance = (int(left["bits"]) ^ int(right["bits"])).bit_count()
        color = sum(
            abs(a - b) for a, b in zip(left["color"], right["color"], strict=True)
        )
        if distance <= 7 and color < 88:
            return 1 - distance / 64
    elif "tokens" in left and "tokens" in right:
        a, b = set(left["tokens"]), set(right["tokens"])
        overlap = len(a & b) / max(1, len(a | b))
        if overlap >= 0.58:
            return overlap
    return 0


if __name__ == "__main__":
    if sys.platform.startswith("linux"):
        import resource

        resource.setrlimit(resource.RLIMIT_AS, (512 * 1024**2, 512 * 1024**2))
        resource.setrlimit(resource.RLIMIT_CPU, (6, 6))
    print(json.dumps(profile(sys.argv[1], sys.stdin.buffer.read(32 * 1024**2))))
