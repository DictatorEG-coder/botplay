"""Validate the generated starter asset without external dependencies."""
import json
import struct
import sys
from pathlib import Path

data = Path(sys.argv[1]).read_bytes()
if len(data) < 20:
    raise ValueError("Truncated GLB")
magic, version, length = struct.unpack_from("<4sII", data)
if magic != b"glTF" or version != 2 or length != len(data):
    raise ValueError("Invalid GLB header")
size, kind = struct.unpack_from("<II", data, 12)
if kind != 0x4E4F534A or size > len(data) - 20:
    raise ValueError("Missing JSON chunk")
doc = json.loads(data[20:20 + size].decode("utf-8").rstrip(" \x00"))
names = {a.get("name") for a in doc.get("animations", [])}
required = {"MW_Idle", "MW_Walk", "MW_Attack", "MW_Hatch"}
if not required.issubset(names):
    raise ValueError("Missing animation clips: " + str(required - names))
if not doc.get("skins") or not doc.get("meshes"):
    raise ValueError("Missing skinned geometry")
print("GLB structure OK:", len(data), "bytes; clips:", sorted(names))
