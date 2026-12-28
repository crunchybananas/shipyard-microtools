"""Losslessly pack a baked triangle list for the browser with standard gzip."""
import struct
import zlib

def pack_mesh(data):
    if not data or len(data) % 36:
        raise ValueError("Incomplete triangle list")
    # Adjacent vertices often share normals, colour or a coordinate. Store
    # each byte position together so runs and small changes compress well.
    planes = b''.join(data[lane::12] for lane in range(12))
    delta = bytes((b - a) & 255 for a, b in zip(b'\0' + planes, planes))
    gzip = zlib.compressobj(6, zlib.DEFLATED, 31)
    return b'OAK1' + struct.pack('<I',len(data)) + gzip.compress(delta) + gzip.flush()
