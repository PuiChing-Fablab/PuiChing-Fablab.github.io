"""Build the two Code Kick runtime assets from the verified CPython WASI release."""
from pathlib import Path
import gzip
import hashlib
import io
import sys
import zipfile

target = Path(__file__).resolve().parents[1] / "assets/vendor/python"
archive = Path(sys.argv[1]).read_bytes()
if hashlib.sha256(archive).hexdigest() != "b14b2a33a64ab8b48cc21ab0fcc87d6164de8b60edb174d75a031ccea5112a81":
    sys.exit("Expected python-3.14.11-wasi_sdk-24.zip")

def pack(name, data):
    (target / name).write_bytes(gzip.compress(data, compresslevel=9, mtime=0))

with zipfile.ZipFile(io.BytesIO(archive)) as source:
    (target / "LICENSE.txt").write_bytes(source.read("LICENSE"))
    # Keep all standard WebAssembly sections, excluding custom debug metadata.
    raw = source.read("python.wasm")
    wasm = bytearray(raw[:8])
    pos = 8
    while pos < len(raw):
        start = pos
        tag = raw[pos]
        pos += 1
        length = shift = 0
        while True:
            byte = raw[pos]
            length |= (byte & 127) << shift
            shift += 7
            pos += 1
            if byte < 128:
                break
        section = raw[start:pos + length]
        pos += length
        if tag == 5:
            # Limit memory to 96 MiB (1536 pages). Keep the original 640-page minimum.
            assert section == bytes.fromhex("05 04 01 00 80 05")
            section = bytes.fromhex("05 06 01 01 80 05 80 0c")
        if tag:
            wasm.extend(section)
    pack("cpython.bin", wasm)
    lib = io.BytesIO()
    with zipfile.ZipFile(lib, "w") as dest:
        for name in sorted(source.namelist()):
            if not name.startswith("lib/python3.14/") or not name.endswith(".py"):
                continue
            path = name[len("lib/python3.14/"):]
            if "/" in path and path.split("/")[0] not in {"json", "re", "collections", "importlib", "encodings", "string", "urllib"}:
                continue
            if path.startswith("encodings/") and path.split("/")[1] not in {"__init__.py","aliases.py","ascii.py","utf_8.py","latin_1.py","unicode_escape.py"}:
                continue
            dest.writestr(zipfile.ZipInfo(path), source.read(name))
    pack("stdlib.bin", lib.getvalue())
