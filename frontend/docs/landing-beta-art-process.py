# -*- coding: utf-8 -*-
"""베타 첫 화면(말씀길) 배경 — 원본 네 장을 WebP 로 굽는다.

    python3 docs/landing-beta-art-process.py PC라이트 PC다크 휴대폰라이트 휴대폰다크

원본이 1672px 이라 고해상도 PC 화면에선 브라우저가 늘려 흐려진다. 미리 부드럽게 키우고 윤곽만 살짝 세운다
(없는 디테일이 생기지는 않는다). 더 큰 원본(2400px 이상)을 받으면 그대로 다시 돌리면 된다.
"""
import os, subprocess, sys, tempfile
from PIL import Image, ImageFilter

out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'assets', 'landing-beta')
os.makedirs(out_dir, exist_ok=True)
tmp = tempfile.mkdtemp()
for name, src, width in zip(('pc-light', 'pc-dark', 'm-light', 'm-dark'), sys.argv[1:5], (2400, 2400, 1080, 1080)):
    im = Image.open(os.path.expanduser(src)).convert('RGB')
    w, h = im.size
    grew = width > w
    im = im.resize((width, round(h * width / w)), Image.LANCZOS)
    if grew:
        im = im.filter(ImageFilter.UnsharpMask(radius=1.4, percent=70, threshold=2))
    png = os.path.join(tmp, name + '.png')
    im.save(png)
    out = os.path.join(out_dir, f'path-{name}.webp')
    subprocess.run(['cwebp', '-quiet', '-q', '76', '-m', '6', '-sharp_yuv', png, '-o', out], check=True)
    print(name, im.size, os.path.getsize(out) // 1024, 'KB')
