# -*- coding: utf-8 -*-
"""성경 라디오 장면 보내기(/r/<토막 열쇠>)의 카톡 카드 그림 → public/images/radio-share/*.jpg

예고편 그림(src/pages/Bible/Radio/posters.ts 의 ROWS)을 JPEG 로 옮긴다 — 카톡이 webp 를 늘 읽어 준다고 믿을 수 없다.
글자는 얹지 않는다. 궁금한 한 줄은 카드 제목으로 간다.

실행: python scripts/gen-radio-share.py   (posters.ts 에 새 그림을 쓰면 다시 굽고 커밋. 빠지면 radioShare.test.ts 가 알려 준다)
"""
import re
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public/images/radio-share"
WIDTH = 800
SOURCES = {
    "s": "src/pages/Bible/Story/img/{}.webp",
    "p": "src/assets/parables/{}-light.webp",
    "m": "src/assets/situation-moods/{}.webp",
    "h": "src/assets/search-moods/{}.webp",
    "z": "public/images/puzzle/puzzle-{}-v1.webp",
}

rows = (ROOT / "src/pages/Bible/Radio/posters.ts").read_text(encoding="utf-8")
ids = sorted(set(re.findall(r"\['([spmhz]/[a-z0-9-]+)'", rows)))
OUT.mkdir(parents=True, exist_ok=True)
keep = set()
for art in ids:
    kind, name = art.split("/")
    im = Image.open(ROOT / SOURCES[kind].format(name)).convert("RGB")
    if im.width > WIDTH:
        im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
    target = OUT / f"{kind}-{name}.jpg"
    im.save(target, quality=80, optimize=True, progressive=True)
    keep.add(target.name)
for old in OUT.glob("*.jpg"):
    if old.name not in keep:
        old.unlink()
print(len(ids), "장", sum(f.stat().st_size for f in OUT.glob("*.jpg")) // 1024, "KB")
