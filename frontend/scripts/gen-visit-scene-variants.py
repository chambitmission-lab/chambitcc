"""/visit 계절 풍경(scene-*.webp) 의 작은 판 — /events 가 같은 사진을 작게 쓸 때 원본(2048px, 150~240KB)을 받지 않게 한다.

  scene-<계절>-<day|night>-m.webp      폭 1280  — 모바일 히어로 엽서(높이 180px 칸)
  scene-<계절>-<day|night>-stamp.webp  높이 180 — 주간 엽서 우표(44×53px 칸, 3배 화면까지)

비율은 원본 그대로라 CSS object-position 값이 그대로 통한다.
원본 사진을 바꾸면 다시 돌릴 것:  python scripts/gen-visit-scene-variants.py
"""
from pathlib import Path
from PIL import Image

SRC = Path(__file__).resolve().parent.parent / "public" / "images" / "visit"

for src in sorted(SRC.glob("scene-*.webp")):
    if src.stem.endswith(("-m", "-stamp")):
        continue
    img = Image.open(src).convert("RGB")
    w, h = img.size
    variants = {
        "m": ((1280, round(h * 1280 / w)), 78),
        "stamp": ((round(w * 180 / h), 180), 72),
    }
    for suffix, (size, quality) in variants.items():
        out = src.with_name(f"{src.stem}-{suffix}.webp")
        img.resize(size, Image.LANCZOS).save(out, "WEBP", quality=quality, method=6)
        print(f"{out.name}: {size[0]}x{size[1]} {out.stat().st_size / 1024:.1f}KB")
