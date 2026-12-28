"""Usage: python3 -I ingest.py Luxury-Mix-18.zip OUT_DIR  (verifies order + sha256, copies original bytes)"""
import re, sys
from pathlib import Path
from zipfile import ZipFile
from hashlib import sha256
expected = """
af9e2f6c51fc0a179a895a8dc320d4d641cb134d2dcd5438d5167ad46d1417b0
52844ebc7ead359cf32c4cff5db5cb8733f5fafdd4c74b563a4c8f05a4b8be7d
1b6b12287e46534c6c9aef3e32ec80bf6130a63d2e8a4b85bd4166d017787713
0e7ae05a93c606f8b99e244949016d2161f836148ee5fa0c4f64e808e056f98d
a77c2d40ba238c1e87a09ec2a5a46f42a269647672f5281d05640b9fdb582a22
691b0ee88e70e2785322dcea0d45315df89d0811f5e2cab6967279a5d1ac5977
a1f090637d25bc48fa5a8fbc84dd94c5ea8c2649f5aff33bb7803a5a735ffb2d
59382625d7859cb73764a12d7cf16d54b8bdf41343426bbd5bb60e8ed6de08a4
0493b18074e7e12c42edc5ac253cb8e5194e5f51b0cffa47b56d03481dc34330
8b1aba6cff486c6fef284d8337caab6d81b332ff39d82b2d28baa09b121a9b1e
f398ebec3d6c5c62cb0bf2b0b35d89e113618dd1442bc268c0b89ac90bd6de9f
42388c4127ab3922c45dd149a5cc56770c0aae54a1546f1292690859c7b646ec
a365e432133bda574da28a245ceee69d1463420c1df450d73b3f7332ed4e3316
92e7bf6aeb39d94dd13104e2f3e43fa23244e078e60f0b565a1201bf78635f13
6dd0b33b978c3886631378007445ab7ccdf2fd0daab064a35aea37db867182ca
135a99bdeaf2983defb61d54b63e4d4428fd941a0c1c3ea3a6054a97842da9ea
7934ff24923c583783dff2ba78089d61cb0a7cae75b53cfdeacd2d36728461d1
9da368941973271ed10708ff3c9d067de6fb0f6076ed016d4040bc358a18f8b1
""".split()
src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
with ZipFile(src) as z:
    entries = sorted((x for x in z.infolist() if not x.is_dir()), key=lambda x: x.filename)
    if len(entries) != len(expected) or len(expected) != 18:
        raise ValueError("Expected exactly 18 files")
    for i, (entry, digest) in enumerate(zip(entries, expected), 1):
        if not re.fullmatch(fr"{i:02}_[^/\\]+\.webp", entry.filename, re.I):
            raise ValueError(entry.filename)
        data = z.read(entry)
        if sha256(data).hexdigest() != digest:
            raise ValueError(f"Reference {i:02} differs")
        dest = out / f"{i:02}.webp"
        if dest.exists() and dest.read_bytes() != data:
            raise FileExistsError(dest)
        dest.write_bytes(data)
        print(i, entry.filename)
