"""Keep only rendering chunks in release images, without recompressing pixels."""
import base64
import re


def clean_image(raw):
    if raw.startswith(b'\xff\xd8'):
        # JPEG scan data may contain stuffed FF bytes, restart markers and
        # multiple scans. Drop APP0–APP15 and COM even between scans.
        out = bytearray(raw[:2])
        pos = 2
        while pos < len(raw):
            marker = re.search(rb'\xff+([^\xff\x00])', raw[pos:])
            if not marker:
                break
            out.extend(raw[pos:pos + marker.start()])
            pos += marker.end()
            tag = marker[1][0]
            if tag == 0xd9:
                return bytes(out) + b'\xff\xd9'
            if 0xd0 <= tag <= 0xd7:
                out.extend((255, tag))
                continue
            size = int.from_bytes(raw[pos:pos + 2], 'big')
            if size < 2 or pos + size > len(raw):
                break
            if not 0xe0 <= tag <= 0xef and tag != 0xfe:
                out.extend((255, tag))
                out.extend(raw[pos:pos + size])
            pos += size
    elif raw.startswith(b'\x89PNG\r\n\x1a\n'):
        out = bytearray(raw[:8])
        pos = 8
        while pos + 12 <= len(raw):
            end = pos + 12 + int.from_bytes(raw[pos:pos + 4], 'big')
            kind = raw[pos + 4:pos + 8]
            if kind in (b'IHDR', b'PLTE', b'tRNS', b'IDAT', b'IEND', b'acTL', b'fcTL', b'fdAT'):
                out.extend(raw[pos:end])
            if kind == b'IEND' and end <= len(raw):
                return bytes(out)
            pos = end
    elif raw[:4] == b'RIFF' and raw[8:12] == b'WEBP':
        out = bytearray(b'WEBP')
        pos = 12
        while pos + 8 <= len(raw):
            size = int.from_bytes(raw[pos + 4:pos + 8], 'little')
            end = pos + 8 + size
            kind = raw[pos:pos + 4]
            if end > len(raw):
                raise ValueError('Incomplete WebP chunk')
            if kind in (b'VP8 ', b'VP8L', b'VP8X', b'ALPH', b'ANIM', b'ANMF'):
                chunk = bytearray(raw[pos:end])
                if kind == b'VP8X' and size:
                    chunk[8] &= 0x12  # alpha and animation only
                out.extend(chunk)
                if size % 2:
                    out.append(0)
            pos = end + size % 2
        return b'RIFF' + len(out).to_bytes(4, 'little') + out
    raise ValueError('Unsupported or incomplete release image')


def clean_embedded(value):
    if isinstance(value, dict):
        return {key: clean_embedded(item) for key, item in value.items()}
    if isinstance(value, list):
        return [clean_embedded(item) for item in value]
    if isinstance(value, str) and value.startswith('data:image/'):
        header, _, payload = value.partition(',')
        clean = clean_image(base64.b64decode(payload, validate=True))
        return header + ',' + base64.b64encode(clean).decode('ascii')
    return value
