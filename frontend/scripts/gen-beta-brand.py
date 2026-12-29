# -*- coding: utf-8 -*-
"""베타(src/config/site.mjs) 동안 쓰는 아이콘·공유 그림·매니페스트 → public-beta/

public/ 의 교회 것은 건드리지 않는다. 같은 이름으로 public-beta/ 에 두면 vite.config.ts 가
베타일 때만 덮어쓴다. 이름은 site.mjs 의 BETA 에서 읽으므로, 이름을 바꾸면 이 파일만 다시 돌리면 된다.

표시: 펼친 책 두 쪽 사이로 길이 나 있고, 그 끝에 해가 떠 있다.
실행: python3 scripts/gen-beta-brand.py
"""
import importlib.util
import json
import re
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public-beta"
SITE = (ROOT / "src/config/site.mjs").read_text(encoding="utf-8")


def beta(key: str) -> str:
    return re.search(rf"^  {key}:\s*'([^']*)'", SITE, re.M).group(1)


NAME, TAGLINE = beta("name"), beta("tagline")
DESCRIPTION = re.search(r"description:\s*'([^']*)'", SITE).group(1)

S = 1024
TOP, BOTTOM = (91, 164, 255), (38, 110, 232)
PAGE, SHADE, SUN, ROAD = (255, 255, 255), (220, 233, 252), (255, 205, 92), (255, 205, 92)


def curve(p0, p1, p2, n=40):
    return [tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c for a, b, c in zip(p0, p1, p2)) for t in (i / n for i in range(n + 1))]


def mirror(points):
    return [(S - x, y) for x, y in points]


def glyph(d: ImageDraw.ImageDraw, page, shade, sun, road) -> None:
    d.ellipse((S / 2 - 104, 208, S / 2 + 104, 416), fill=sun)
    # 책 — 바깥으로 갈수록 살짝 들린 두 쪽. 안쪽 선이 곧 길의 가장자리다
    inner_top, inner_bottom = (482, 470), (408, 800)
    left = curve((168, 452), (330, 400), inner_top) + [inner_bottom] + curve(inner_bottom, (270, 730), (168, 768))
    for pts in (left, mirror(left)):
        d.polygon(pts, fill=page)
    for y in (540, 616, 692):
        line = curve((222, y), (330, y - 30), (446 - (y - 540) * 0.22, y + 18))
        for pts in (line, mirror(line)):
            d.line(pts, fill=shade, width=20, joint="curve")
    d.polygon([(498, 474), (526, 474), (590, 806), (434, 806)], fill=road)


def icon() -> Image.Image:
    img = Image.new("RGB", (S, S))
    d = ImageDraw.Draw(img)
    for y in range(S):
        t = y / S
        d.line([(0, y), (S, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip(TOP, BOTTOM)))
    glyph(d, PAGE, SHADE, SUN, ROAD)
    return img


def rounded(img: Image.Image) -> Image.Image:
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, S - 1, S - 1), radius=230, fill=255)
    out = img.convert("RGBA")
    out.putalpha(mask)
    return out


def size(img: Image.Image, n: int) -> Image.Image:
    return img.resize((n, n), Image.LANCZOS)


def og() -> None:
    # 바탕(언덕 위 예수님과 양)은 교회 공유 그림과 같은 방법으로 굽는다
    spec = importlib.util.spec_from_file_location("church_og", ROOT / "scripts/gen-og-image.py")
    church = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(church)
    canvas = church.background()
    d = ImageDraw.Draw(canvas)
    d.text((86, 108), TAGLINE, font=church.font("Bold", 44), fill=church.BRAND)
    d.text((80, 166), NAME, font=church.font("ExtraBold", 132), fill=church.NAVY)
    d.text((86, 330), "이야기로, 소리로, 지도로 만나요", font=church.font("Medium", 38), fill=church.SOFT)
    canvas.save(OUT / "og-image.jpg", "JPEG", quality=88, optimize=True, progressive=True)


# src/config/site.mjs 의 ICON_VERSION 과 같은 값 — 옛 아이콘이 기기에 저장돼 있어도 새로 받게 한다
ICON_VERSION = "?v=beta1"


def manifest() -> None:
    data = json.loads((ROOT / "public/manifest.webmanifest").read_text(encoding="utf-8"))
    data.update(name=f"{NAME} — {TAGLINE}", short_name=NAME, description=DESCRIPTION)
    for item in data["icons"]:
        item["src"] += ICON_VERSION
    data.pop("screenshots", None)  # 교회 로고가 찍힌 화면이다

    def shortcut(name, description, path):
        return {"name": name, "short_name": name, "description": description, "url": f"./#{path}",
                "icons": [{"src": f"pwa-192x192.png{ICON_VERSION}", "sizes": "192x192", "type": "image/png"}]}

    data["shortcuts"] = [
        shortcut("성경 읽기", "읽던 자리에서 이어 읽기", "/bible"),
        shortcut("성경 이야기", "3분씩 이야기로 읽는 성경", "/bible/story"),
        shortcut("성경 라디오", "켜 두면 들려오는 성경", "/bible/radio"),
        shortcut("상황별 말씀", "지금 마음에 맞는 구절", "/bible/situation"),
    ]
    (OUT / "manifest.webmanifest").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    OUT.mkdir(exist_ok=True)
    full, tab = icon(), rounded(icon())
    size(full, 512).save(OUT / "pwa-512x512.png", optimize=True)
    size(full, 192).save(OUT / "pwa-192x192.png", optimize=True)
    size(tab, 192).save(OUT / "notification-icon-192.png", optimize=True)
    for n in (16, 32, 48):
        size(tab, n).save(OUT / f"favicon-{n}.png", optimize=True)
    size(tab, 48).save(OUT / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    # 안드로이드 상태바 배지는 투명 바탕의 흰 그림이어야 한다
    badge = Image.new("RGBA", (S, S), (255, 255, 255, 0))
    white, clear = (255, 255, 255, 255), (255, 255, 255, 0)
    glyph(ImageDraw.Draw(badge), white, clear, white, clear)
    size(badge.crop((130, 130, S - 130, S - 130)), 96).save(OUT / "notification-badge-96.png", optimize=True)
    og()
    manifest()
    print("wrote", ", ".join(sorted(p.name for p in OUT.iterdir())))


if __name__ == "__main__":
    main()
