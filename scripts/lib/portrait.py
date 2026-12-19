#!/usr/bin/env python3
"""Reduz JPEG para retrato 96×134 (norte/centro). Uso: portrait.py [recorte WxH+X+Y] < in.jpg > out.jpg"""
import sys
from io import BytesIO
from PIL import Image

recorte = None
args = sys.argv[1:]
if args:
    # ImageMagick crop: WIDTHxHEIGHT+X+Y
    import re
    m = re.fullmatch(r'(\d+)x(\d+)\+(\d+)\+(\d+)', args[0])
    if not m:
        print(f'recorte inválido: {args[0]}', file=sys.stderr)
        sys.exit(2)
    recorte = tuple(map(int, m.groups()))

raw = sys.stdin.buffer.read()
im = Image.open(BytesIO(raw)).convert('RGB')
if recorte:
    w, h, x, y = recorte
    im = im.crop((x, y, x + w, y + h))

tw, th = 96, 134
scale = max(tw / im.width, th / im.height)
nw, nh = int(im.width * scale + 0.5), int(im.height * scale + 0.5)
im = im.resize((nw, nh), Image.Resampling.LANCZOS)
left = max(0, (nw - tw) // 2)
top = 0
im = im.crop((left, top, left + tw, top + th))
out = BytesIO()
im.save(out, 'JPEG', quality=60, optimize=True, progressive=True)
sys.stdout.buffer.write(out.getvalue())
