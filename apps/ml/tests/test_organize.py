from io import BytesIO

from PIL import Image

from hoppin_ml.pipelines.organize import profile, similarity


def test_image_review_and_thumbnail():
    def photo(color):
        output = BytesIO()
        Image.new("RGB", (640, 350), color).save(output, format="PNG")
        result = profile("image/png", output.getvalue())
        assert result["thumb"]
        return result["features"]

    a = photo((66, 100, 145))
    assert similarity(a, photo((67, 103, 147))) > 0.8
    assert similarity(a, photo((245, 45, 2))) == 0


def test_document_suggestions():
    text = b"Pack sunscreen and sandals for our family camping trip along the coast next month"
    a = profile("text/plain", text)["features"]
    b = profile("text/plain", text.upper() + b"! Revised.")["features"]
    assert similarity(a, b) > 0.58
    assert not similarity(
        a,
        profile(
            "text/plain",
            b"Please submit your receipts and invoices for annual expense review tomorrow",
        )["features"],
    )
    assert not profile("text/plain", b"")
    assert not profile("video/mp4", b"video")


def test_invalid_files():
    import pytest
    from PIL import UnidentifiedImageError
    from pypdf.errors import PdfReadError

    with pytest.raises(UnidentifiedImageError):
        profile("image/jpeg", b"broken")
    with pytest.raises(PdfReadError):
        profile("application/pdf", b"%PDF-")
    with pytest.raises(UnicodeDecodeError):
        profile("text/plain", bytes([255]))


def test_review_baseline_on_synthetic_pairs():
    # Two exact copies, two edits and two unrelated controls.
    def frame(color):
        output = BytesIO()
        Image.new("RGB", (75, 64), color).save(output, format="PNG")
        return output.getvalue()

    base = frame((12, 65, 225))
    text = b"Start at the bay and meet at our hillside cabin before dusk"
    fixtures = [
        ("image/png", base, base, True),
        ("image/png", base, frame((20, 63, 221)), True),
        ("image/png", base, frame((220, 25, 23)), False),
        ("text/plain", text, text, True),
        ("text/plain", text, text.upper() + b" today", True),
        (
            "text/plain",
            text,
            b"This is an unrelated report containing a quarterly financial summary",
            False,
        ),
    ]
    exact = hints = 0
    for mime, left, right, expected in fixtures:
        match = similarity(
            profile(mime, left)["features"], profile(mime, right)["features"]
        )
        hints += bool(match) == expected
        exact += (left == right) == expected
    assert (exact, hints) == (4, 6)
