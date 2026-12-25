"""Build the optional Traditional Chinese reading font from a local variable TTF.

Run after adding new Traditional Chinese text. Existing site fonts continue to
work for characters outside this subset via the system serif fallback.
"""
import hashlib
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
SOURCE_SHA = '0077e18f57c6908f4a000969880940bdb0dad057c0e8d98b49dc364c3d1b09c6'


def main(source):
    if hashlib.sha256(source.read_bytes()).hexdigest() != SOURCE_SHA:
        raise SystemExit("Expected Noto Serif TC 2.003-H1. Verify the source and licence before updating.")
    inputs = [ROOT / "assets/i18n/zh-Hant.js", *ROOT.glob("pages/*.html")]
    chars = {ord(c) for path in inputs for c in path.read_text(encoding="utf-8") if ord(c) >= 0x3000}
    font = TTFont(source, recalcTimestamp=False)
    missing = chars - set(font.getBestCmap())
    if missing:
        print("System fallback:", "".join(chr(k) for k in sorted(missing)))
    options = subset.Options()
    options.name_IDs += [13, 14]
    builder = subset.Subsetter(options=options)
    builder.populate(unicodes=chars)
    builder.subset(font)
    font.flavor = "woff2"
    font.save(ROOT / "assets/fonts/noto-serif-tc.woff2")
    print("Traditional Chinese glyph coverage:", len(chars - missing), "/", len(chars))


if __name__ == "__main__":
    main(Path(sys.argv[1]))
