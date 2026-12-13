"""홈 말씀 카드 계절 장면(verse-scene-<계절>-<light|dark>.webp, 1600px) 의 작은 판.

  verse-scene-<계절>-<light|dark>-m.webp   폭 1200

칸이 좁아(휴대폰·PC 368px 칼럼) 그림 크기는 칸 높이가 정한다 — 그려지는 폭 = 칸 높이(172~260px) × 3 × 화면 배율.
배율 3 휴대폰은 1600px 원본이 꼭 맞지만, 배율이 낮은 화면(PC 모니터 1~1.5배·2배 휴대폰)은 1200px 이면 넉넉하다.
어느 화면이 작은 판을 받는지는 themeAssets.ts 의 VERSE_SCENE_SMALL_MEDIA 와 meditation-content.css 의 같은 @media 가 정한다.

비율은 원본 그대로라 CSS(right center / cover)·모닥불 좌표가 그대로 통한다.
원본 그림을 바꾸면 다시 돌릴 것:  python scripts/gen-verse-scene-variants.py
"""
from pathlib import Path
from PIL import Image

SRC = Path(__file__).resolve().parent.parent / "public" / "images" / "home"
WIDTH = 1200
QUALITY = 76

for season in ("spring", "summer", "autumn", "winter"):
    for theme in ("light", "dark"):
        src = SRC / f"verse-scene-{season}-{theme}.webp"
        img = Image.open(src).convert("RGB")
        w, h = img.size
        size = (WIDTH, round(h * WIDTH / w))
        out = src.with_name(f"{src.stem}-m.webp")
        img.resize(size, Image.LANCZOS).save(out, "WEBP", quality=QUALITY, method=6)
        print(f"{out.name}: {size[0]}x{size[1]} {out.stat().st_size / 1024:.1f}KB (원본 {src.stat().st_size / 1024:.1f}KB)")
